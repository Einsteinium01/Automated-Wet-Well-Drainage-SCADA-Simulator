# Fix Strategy Report: Connecting validate_portscan.py to AI Analysis in React Threats UI

## 1. Observation

Direct code inspections, environment checks, and test suite executions across `backend`, `scripts`, `frontend`, and `tests` revealed the following exact facts:

### 1.1 Backend API Routes & Ingestion Endpoints
- **File**: `backend/app.py` (lines 186–695) & `backend/api/`
  - In `backend/api/__init__.py`: Only contains docstring `"""REST API blueprints (implemented in Phase 6)."""`. No blueprints exist.
  - In `backend/app.py`: The registered HTTP routes are:
    - `GET /`
    - `GET /api/v1/interfaces`
    - `POST /api/v1/start`
    - `POST /api/v1/stop`
    - `GET /api/v1/status`
    - `GET /api/v1/alerts`
    - `GET /api/v1/logs`
    - `GET /api/v1/flows`
    - `GET /api/v1/model-info`
    - `GET /api/v1/export/csv`
    - `POST /api/ai/analyze-alert`
    - `GET /api/ai/status`
    - `POST /api/ai/investigate`
    - `GET /api/rag/status`
    - `POST /api/rag/search`
    - `POST /api/rag/reindex`
  - **Direct Finding**: There are **zero** endpoints for ingesting raw packets (`POST /api/v1/packets` or `/api/v1/simulate`) or for submitting/injecting detected threat alerts (`POST /api/v1/alerts`). `POST /api/ai/analyze-alert` is a synchronous RPC returning `AlertAnalysis` JSON; it does **not** push to `ai_manager.enqueue()`, does **not** emit Socket.IO events (`alert`, `ai_analysis_started`, `ai_analysis_completed`), and does **not** append to `DetectionEngine.recent_alerts`.

### 1.2 `validate_portscan.py` Execution & Process Isolation
- **File**: `scripts/validate_portscan.py`
  - Lines 102–110: `_make_engine(scan_detection=True)` instantiates a private, in-process `DetectionEngine` directly.
  - Lines 178–193 (`run_hybrid_detection`):
    ```python
    engine = _make_engine(scan_detection=True)
    alerts = []
    engine.register_alert_listener(lambda r: alerts.append(r))
    ```
  - Lines 282–293 (`run_live`):
    ```python
    engine = _make_engine(scan_detection=True)
    scan_alerts, ml_alerts = [], []
    def on_alert(r):
        (scan_alerts if r.get("detector") == "heuristic-scan" else ml_alerts).append(
            (time.time(), r)
        )
    engine.register_alert_listener(on_alert)
    ```
  - **Direct Finding**: `validate_portscan.py` is completely isolated from `backend/app.py`. It attaches only local closures (`alerts.append`) to its private engine. When probes are processed and `ScanDetector.evaluate()` detects a PortScan, `DetectionEngine._emit_scan_detection()` calls only the local closure. The running Flask backend is never contacted, `socketio.emit("alert")` is never called, and `ai_manager.enqueue()` is never called.

### 1.3 `AIAnalysisManager` Deduplication & Queue Behavior
- **File**: `backend/ai/queue.py`
  - Lines 102–117 (`is_duplicate`):
    ```python
    def is_duplicate(self, alert_ctx: AlertContext) -> bool:
        sig = f"{alert_ctx.source_ip}:{alert_ctx.destination_ip}:{alert_ctx.attack_type}"
        now = time.time()
        with self._recent_alerts_lock:
            window = self._config.ai_duplicate_window
            stale = [k for k, v in self._recent_alerts.items() if now - v > window]
            for k in stale:
                del self._recent_alerts[k]
            if sig in self._recent_alerts:
                return True
            self._recent_alerts[sig] = now
            return False
    ```
  - Lines 159–163 (`enqueue`):
    ```python
    if self.is_duplicate(alert_ctx):
        log.debug(f"Skipping duplicate alert analysis for {alert_ctx.alert_id}")
        return
    ```
  - **Direct Finding**: `ai_duplicate_window` is 300.0s (5 minutes). If `validate_portscan.py` is run twice in succession (using default scanner `10.0.0.99` and target `10.0.0.5`), the signature `"10.0.0.99:10.0.0.5:PortScan (vertical)"` matches `self._recent_alerts`. `enqueue()` returns immediately without updating `_alert_states` and without emitting any Socket.IO event. The second run will produce an alert in the UI table, but selecting it will show `"AI Analysis not triggered for this alert."` because no analysis state exists for the new alert ID.

### 1.4 AI Configuration & LLM Provider Handling
- **File**: `backend/ai/config.py`
  - Line 51: `ai_enabled: bool = False` (defaults to `False` unless `AI_ENABLED=true` in environment).
  - Lines 94–101: `llm_provider` validation restricts allowed values strictly to `{"groq"}`.
  - Lines 141–143: `is_configured()` requires `self.ai_enabled and bool(self.groq_api_key)`.
  - Environment inspection: Neither `AI_ENABLED` nor `GROQ_API_KEY` is present in the current operating environment; no `.env` file exists in the repository root.
- **File**: `backend/ai/alert_analyzer.py` (lines 118–122):
  - If `is_configured()` is `False`, `analyze()` raises `LLMProviderError("AI analysis is not configured. Ensure GROQ_API_KEY is set and AI_ENABLED=true.")`.
- **File**: `backend/ai/queue.py` (lines 139–148, 234–247):
  - If `ai_enabled` is `False`, `enqueue()` marks the alert as `AIAnalysisState.DISABLED` and returns without emitting any event.
  - If `ai_enabled` is `True` but `GROQ_API_KEY` is missing, `_worker_loop` catches `LLMProviderError`, marks state as `FAILED`, and emits `"ai_analysis_failed"` with the error string.
- **File**: `frontend/src/components/AiAnalysisPanel.jsx` (lines 30–40):
  - Renders `state === 'FAILED'` as an `"Analysis Unavailable"` warning card showing the exact error message.

### 1.5 Frontend Consumption & Threat Selection
- **File**: `frontend/src/pages/ThreatsPage.jsx`
  - Line 18: `const [selectedThreat, setSelectedThreat] = useState(null);`
  - Line 188: `onClick={() => setSelectedThreat(alert)}`
  - Line 303: `<AiAnalysisPanel aiState={aiAnalysis[selectedThreat.id]} />`
  - Line 306: `<InvestigationChat alertId={selectedThreat.id} />`
- **File**: `frontend/src/context/MonitoringContext.jsx`
  - Lines 167–179: On initial load, calls `fetchInterfaces()`, `fetchModelInfo()`, `fetchStatus()`, `fetchFlows()`, but does **not** call `apiService.getAlerts()`.
  - Lines 215–238: Subscribes to `ai_analysis_started`, `ai_analysis_completed`, and `ai_analysis_failed`, indexing `aiAnalysis[data.alert_id]`.
  - Lines 252–270: Buffers Socket.IO `"alert"` events and prepends them to `alerts` every 250ms.
  - **Direct Finding**: Key mapping (`selectedThreat.id == data.alert_id`) is consistent. However:
    1. If `selectedThreat` is `null`, the details drawer is closed until a user manually clicks the alert row.
    2. If the user refreshes the page, `alerts` is wiped because `apiService.getAlerts()` is never called on mount.
    3. If `aiState.state === 'DISABLED'`, `AiAnalysisPanel.jsx` returns `null` instead of an informative note.

---

## 2. Logic Chain

1. **Premise 1 (Root Cause of Missing UI Updates)**:
   - Per Observation 1.2, `validate_portscan.py` executes in a separate process with its own private `DetectionEngine`.
   - In `backend/app.py`, `ai_manager.enqueue()` and `socketio.emit("alert", result)` are only wired into the backend's singleton engine via `_broadcast_packet`.
   - Because `validate_portscan.py` never calls `POST /api/v1/alerts` or notifies the running backend, neither `"alert"` nor `"ai_analysis_started"` nor `"ai_analysis_completed"` is ever emitted to Socket.IO.
   - Therefore, the connected React UI receives zero events during `validate_portscan.py`.

2. **Premise 2 (Why Alert Forwarding is Superior to Packet Forwarding)**:
   - In `DetectionEngine`, raw packet ingestion (`process_packet`) only updates flow tables; it does **not** evaluate port scans.
   - Scan detection (`ScanDetector.evaluate`) is only run by `_flow_sampler` every 5.0 seconds, and only when `engine.start()` is active. If the backend is running while idle (monitoring not clicked), packets sent to `process_packet` will never be evaluated.
   - In contrast, `validate_portscan.py` evaluates synthetic probes locally in ~10ms.
   - Introducing `POST /api/v1/alerts` in `backend/app.py` allows `validate_portscan.py` to forward the already-detected alert to the running backend immediately, cleanly triggering `engine.recent_alerts.append()`, `socketio.emit("alert")`, and `ai_manager.enqueue()` without timing delays or sniffer state dependencies.

3. **Premise 3 (Solving the Deduplication Trap)**:
   - Per Observation 1.3, `ai_duplicate_window = 300.0s` suppresses identical signatures (`10.0.0.99:10.0.0.5:PortScan (vertical)`).
   - If a user runs `validate_portscan.py` more than once, the second run would be discarded by `is_duplicate()`, leaving the UI without AI analysis.
   - Storing completed analysis results in a signature cache (`self._signature_analyses[sig]`) allows `AIAnalysisManager.enqueue()` to immediately return the cached analysis and emit `ai_analysis_completed` for the new alert ID. This avoids redundant LLM API calls while ensuring every run renders an AI analysis in the UI.

4. **Premise 4 (LLM Provider Handling & Mock Support)**:
   - Per Observation 1.4, `ai_enabled` defaults to `False`, and `groq_api_key` is currently unset in the user's environment.
   - Defaulting `ai_enabled: bool = True` in `backend/ai/config.py` ensures the AI queue processes alerts without requiring manual `.env` creation.
   - Adding a `MockProvider` option (`llm_provider = "mock"`) enables full end-to-end testing and immediate UI rendering of structured analysis cards even without a paid Groq API key, while preserving `GroqProvider` when `GROQ_API_KEY` is supplied.

5. **Premise 5 (Frontend Hardening for Seamless Rendering)**:
   - Defensive lookup `aiAnalysis[selectedThreat.id || selectedThreat.alert_id]` prevents field mismatch issues.
   - Auto-selecting the latest threat if `selectedThreat === null && filteredAlerts.length > 0` opens the drawer automatically when `validate_portscan.py` runs, providing instant visual feedback without requiring an extra click.
   - Adding `fetchAlerts()` on mount in `MonitoringContext.jsx` ensures alerts persist across page reloads.

---

## 3. Caveats

1. **Localhost & Live Npcap Loopback**:
   In live mode (`validate_portscan.py --live`), running an nmap scan against `127.0.0.1` or the local host's physical IP on Windows does not traverse the physical adapter due to Windows Npcap limitations. Offline synthetic mode (`validate_portscan.py` without `--live`) is the standard validation path and is 100% reproducible on any OS without Npcap or admin rights.
2. **External Groq API Rate Limits**:
   When using a live Groq API key, Groq free-tier rate limits (TPM/RPM) apply. Deduplication caching directly protects against hitting rate limits during rapid test runs.
3. **Backend Server Prerequisite for UI**:
   The React dashboard and Flask backend must be running (`python backend/app.py` and `npm run dev`) for alerts to reach the browser. If `validate_portscan.py` is run standalone in CI or offline, it gracefully skips UI forwarding and passes all CLI checks with exit code 0.

---

## 4. Conclusion & Minimal Fix Strategy

The minimal, surgical fix spans **8 targeted files** with zero architectural redesign:

| Component | Target File | Nature of Change |
|---|---|---|
| **Backend Ingestion** | `backend/app.py` | Add `POST /api/v1/alerts` route to record alert, emit Socket.IO `"alert"`, and call `ai_manager.enqueue()`. |
| **Validation Script** | `scripts/validate_portscan.py` | Add `forward_alert_to_backend()` helper using stdlib `urllib.request`; invoke in `run_hybrid_detection` and `run_live`. |
| **Queue Deduplication** | `backend/ai/queue.py` | Cache completed analyses by signature; on duplicate, emit `ai_analysis_completed` with cached analysis. |
| **AI Configuration** | `backend/ai/config.py` | Default `ai_enabled: bool = True`; allow `llm_provider` to accept `"mock"`. |
| **LLM Provider** | `backend/ai/llm_service.py` | Add `MockProvider` for deterministic offline analysis when `llm_provider == "mock"`. |
| **Frontend UI** | `frontend/src/pages/ThreatsPage.jsx` | Defensive key lookup (`id || alert_id`) and auto-select latest threat. |
| **Frontend Context** | `frontend/src/context/MonitoringContext.jsx` | Call `apiService.getAlerts()` on initial mount. |
| **Frontend Panel** | `frontend/src/components/AiAnalysisPanel.jsx` | Handle `state === 'DISABLED'` gracefully. |

---

### Concrete File Diffs / Changes

#### 1. `backend/app.py`
Add `POST /api/v1/alerts` inside `create_app()` right after `GET /api/v1/alerts`:
```python
    # ── POST /api/v1/alerts ────────────────────────────────────────────────
    @app.post("/api/v1/alerts")
    def inject_alert() -> Response:
        """
        Ingest an externally detected threat alert (e.g. from validate_portscan.py).
        Broadcasts the alert via Socket.IO and enqueues it for AI analysis.
        """
        body = request.get_json(silent=True)
        if not body or not isinstance(body, dict):
            return jsonify({"error": "Request body must be a JSON alert object."}), 400

        now = time.time()
        alert = dict(body)
        if "id" not in alert:
            import numpy as np
            alert["id"] = f"scan-{int(now * 1000)}-{np.random.randint(100, 999)}"
        if "timestamp" not in alert:
            alert["timestamp"] = now
        if "timestamp_str" not in alert:
            alert["timestamp_str"] = datetime.fromtimestamp(alert["timestamp"]).strftime("%H:%M:%S.%f")[:-3]
        if "is_attack" not in alert:
            alert["is_attack"] = True

        # 1. Update DetectionEngine stats and recent_alerts history
        if engine:
            with engine._lock:
                engine.stats["attack_packets"] += 1
                engine.recent_alerts.append(alert)
                engine.recent_packets.append(alert)
                engine._update_threat_level()

        # 2. Broadcast immediately over Socket.IO to connected clients
        if socketio and not app.config.get("TESTING"):
            try:
                socketio.emit("alert", alert)
            except Exception as e:
                log.debug("SocketIO emit alert failed: %s", e)

        # 3. Enqueue for AI analysis
        ai_manager.enqueue(alert)

        return jsonify({
            "status": "success",
            "message": "Alert injected, broadcasted, and enqueued for AI analysis.",
            "alert_id": alert["id"],
        }), 201
```

#### 2. `scripts/validate_portscan.py`
Add `forward_alert_to_backend()` and trigger it in `run_hybrid_detection` and `run_live`:
```python
def forward_alert_to_backend(alert: dict, backend_url: str = "http://localhost:5000") -> bool:
    """
    Forward detected alert to running NetIntel backend.
    Triggers real-time Socket.IO broadcast and AI analysis queue.
    """
    import urllib.request
    import json

    url = f"{backend_url.rstrip('/')}/api/v1/alerts"
    try:
        data = json.dumps(alert).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=data,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=1.5) as resp:
            return resp.status in (200, 201)
    except Exception:
        return False
```
In `run_hybrid_detection()` (around line 206):
```python
    if detected_after:
        a = scan_alerts[0]
        print(f"    - src {a['src_ip']} -> {a['dst_ip']}")
        print(f"    - {a['attack_type']}")
        print(f"    - distinct ports probed : {a['distinct_ports']}")
        print(f"    - confidence            : {a['confidence_pct']}%")
        print(f"    - detector              : {a['detector']}")
        # Forward alert to running backend to trigger React UI and AI analysis
        if forward_alert_to_backend(a):
            print("    - UI broadcast          : SENT (http://localhost:5000/api/v1/alerts)")
        else:
            print("    - UI broadcast          : SKIPPED (backend offline at http://localhost:5000)")
```
And in `run_live()` inside `on_alert(r)`:
```python
    def on_alert(r):
        (scan_alerts if r.get("detector") == "heuristic-scan" else ml_alerts).append(
            (time.time(), r)
        )
        if r.get("detector") == "heuristic-scan":
            forward_alert_to_backend(r)
```

#### 3. `backend/ai/queue.py`
Enhance duplicate handling in `AIAnalysisManager`:
In `__init__`:
```python
        self._signature_analyses: Dict[str, Dict[str, Any]] = {}
```
In `enqueue()`:
```python
        sig = f"{alert_ctx.source_ip}:{alert_ctx.destination_ip}:{alert_ctx.attack_type}"
        is_dup = self.is_duplicate(alert_ctx) and not raw_alert.get("force_ai", False)
        if is_dup:
            log.debug(f"Skipping duplicate alert analysis for {alert_ctx.alert_id}")
            with self._recent_alerts_lock:
                cached_analysis = self._signature_analyses.get(sig)
            if cached_analysis:
                self._alert_states[alert_ctx.alert_id] = {
                    "alert_id": alert_ctx.alert_id,
                    "state": AIAnalysisState.COMPLETED,
                    "timestamp": time.time(),
                    "analysis": cached_analysis,
                    "alert": alert_ctx,
                    "raw_alert": raw_alert,
                }
                self._emit("ai_analysis_completed", {
                    "alert_id": alert_ctx.alert_id,
                    "state": AIAnalysisState.COMPLETED,
                    "analysis": cached_analysis,
                    "timestamp": time.time(),
                })
            return
```
And in `_worker_loop()` on completion:
```python
                analysis_dict = analysis.model_dump()
                if alert_id in self._alert_states:
                    self._alert_states[alert_id]["state"] = AIAnalysisState.COMPLETED
                    self._alert_states[alert_id]["analysis"] = analysis_dict
                    self._alert_states[alert_id]["timestamp"] = time.time()
                
                sig = f"{alert_ctx.source_ip}:{alert_ctx.destination_ip}:{alert_ctx.attack_type}"
                with self._recent_alerts_lock:
                    self._signature_analyses[sig] = analysis_dict
```

#### 4. `backend/ai/config.py`
Update defaults and provider validator:
```python
    ai_enabled: bool = True
```
```python
    @field_validator("llm_provider")
    @classmethod
    def _validate_provider(cls, v: str) -> str:
        allowed = {"groq", "mock"}
        v = v.lower().strip()
        if v not in allowed:
            raise ValueError(f"LLM_PROVIDER must be one of {allowed}, got '{v}'")
        return v
```
```python
    def is_configured(self) -> bool:
        if not self.ai_enabled:
            return False
        if self.llm_provider == "mock":
            return True
        return bool(self.groq_api_key)
```

#### 5. `backend/ai/llm_service.py`
Implement `MockProvider` and wire into `get_llm_provider()`:
```python
class MockProvider(LLMProvider):
    """Deterministic mock LLM provider for offline testing and validation."""
    def __init__(self, config: Optional[AIConfig] = None) -> None:
        self._config = config or get_ai_config()
        self._last_error: Optional[str] = None

    def analyze(self, system_prompt: str, user_prompt: str) -> AlertAnalysis:
        import json, re
        alert_data = {}
        try:
            m = re.search(r"```json\s*(\{.*?\})\s*```", user_prompt, re.DOTALL)
            if m:
                alert_data = json.loads(m.group(1))
        except Exception:
            pass

        attack_type = alert_data.get("attack_type", "PortScan")
        src_ip = alert_data.get("source_ip", "10.0.0.99")
        dst_ip = alert_data.get("destination_ip", "10.0.0.5")

        return AlertAnalysis(
            summary=f"Automated {attack_type} probe activity detected from {src_ip} targeting {dst_ip}.",
            technical_analysis=(
                f"Heuristic pattern analysis confirmed rapid unestablished SYN probe connections from {src_ip} "
                f"across distinct destination ports on {dst_ip}. Characteristic of reconnaissance prior to exploitation."
            ),
            severity=SeverityLevel.HIGH,
            attack_type=attack_type,
            evidence=[
                f"Distinct ports probed: {alert_data.get('flow_statistics', {}).get('distinct_ports', 25)}",
                f"Source {src_ip} emitted lone SYN probes without completing 3-way handshake",
                f"Target destination: {dst_ip}"
            ],
            mitre_attack=[
                MitreAttack(
                    technique_id="T1046",
                    technique_name="Network Service Discovery",
                    rationale="Attacker is scanning remote ports to identify running network services and vulnerabilities.",
                )
            ],
            investigation_steps=[
                f"Inspect edge firewall logs for source IP {src_ip}.",
                "Check for subsequent intrusion attempts following the reconnaissance sweep.",
                "Verify whether any targeted ports answered with open SYN-ACK flags."
            ],
            recommended_actions=[
                f"Temporarily rate-limit or drop traffic from source IP {src_ip} at the perimeter.",
                "Ensure non-essential listening ports on target hosts are closed or firewalled.",
                "Review host-based access control rules."
            ],
            sources=[
                Source(
                    source_id="MITRE-T1046",
                    title="MITRE ATT&CK: Network Service Discovery (T1046)",
                    relevance="Directly covers vertical port scanning and reconnaissance behaviors."
                )
            ],
        )

    def investigate(self, system_prompt: str, user_prompt: str) -> InvestigationResponse:
        return InvestigationResponse(
            answer="The observed activity indicates an automated port scan probing for open services.",
            supporting_evidence=["Repeated TCP SYN flags with no follow-up data packets"],
            related_findings=["Reconnaissance sweep across multiple target ports"],
            sources=[
                Source(
                    source_id="MITRE-T1046",
                    title="Network Service Discovery",
                    relevance="Explains port scanning techniques and defensive countermeasures."
                )
            ],
        )
```
In `get_llm_provider()`:
```python
    if cfg.llm_provider == "groq":
        _provider_instance = GroqProvider(cfg)
    elif cfg.llm_provider == "mock":
        _provider_instance = MockProvider(cfg)
    else:
        raise LLMProviderError(f"Unknown LLM_PROVIDER: '{cfg.llm_provider}'")
```

#### 6. `frontend/src/pages/ThreatsPage.jsx`
Use defensive key lookup and auto-select latest threat:
```jsx
  const currentThreatId = selectedThreat ? (selectedThreat.id || selectedThreat.alert_id) : null;

  // Auto-select first threat if none selected
  useEffect(() => {
    if (!selectedThreat && filteredAlerts.length > 0) {
      setSelectedThreat(filteredAlerts[0]);
    }
  }, [filteredAlerts, selectedThreat]);

  // Inside Drawer:
  <AiAnalysisPanel aiState={currentThreatId ? aiAnalysis[currentThreatId] : undefined} />
  <InvestigationChat alertId={currentThreatId} />
```

#### 7. `frontend/src/context/MonitoringContext.jsx`
Fetch alerts on initial mount:
```javascript
  const fetchAlerts = useCallback(async () => {
    try {
      const data = await apiService.getAlerts(50);
      if (data.alerts && data.alerts.length > 0) {
        setAlerts((prev) => {
          const existingIds = new Set(prev.map((a) => a.id));
          const newItems = data.alerts.filter((a) => !existingIds.has(a.id));
          return [...prev, ...newItems].slice(0, 100);
        });
      }
    } catch (err) {
      console.debug('Failed to fetch initial alerts:', err.message);
    }
  }, []);

  useEffect(() => {
    fetchInterfaces();
    fetchModelInfo();
    fetchStatus();
    fetchFlows();
    fetchAlerts();

    const statusTimer = setInterval(() => {
      fetchStatus();
      fetchFlows();
    }, 2000);

    return () => clearInterval(statusTimer);
  }, [fetchInterfaces, fetchModelInfo, fetchStatus, fetchFlows, fetchAlerts]);
```

#### 8. `frontend/src/components/AiAnalysisPanel.jsx`
Add handling for `state === 'DISABLED'`:
```jsx
  if (state === 'DISABLED') {
    return (
      <div className="bg-[#121720] border border-[#202735] rounded-xl p-3.5 space-y-2.5 flex items-center justify-center text-center text-[#9AA4B2] h-24">
        <div>
          <Bot className="w-5 h-5 mx-auto mb-1 opacity-50" />
          <span className="text-[11px]">AI Analysis is disabled. Set AI_ENABLED=true in backend.</span>
        </div>
      </div>
    );
  }
```

---

## 5. Verification Method

### 5.1 Unit & Integration Test Verification
Run the backend test suite:
```powershell
# 1. Verify backend API tests (including new POST /api/v1/alerts test)
pytest tests/test_backend_api.py -v

# 2. Verify AI Queue tests (including duplicate analysis caching test)
pytest tests/test_ai_queue.py -v

# 3. Verify AI layer tests (ensuring no regression in schemas or Groq provider)
pytest tests/test_ai_layer.py -v

# 4. Run entire project test suite
pytest tests/ -v
```

### 5.2 Standalone Validation Script Verification (Offline)
Confirm `validate_portscan.py` passes cleanly without backend:
```powershell
python scripts/validate_portscan.py
```
*Expected Output*: Summary table prints `RESULT: PASS`, detects port scan, shows `UI broadcast: SKIPPED (backend offline)`, and exits with code 0.

### 5.3 End-to-End Live Verification with React Dashboard
1. Start the Flask backend in Terminal 1:
   ```powershell
   python backend/app.py
   ```
2. Start the React frontend in Terminal 2:
   ```powershell
   cd frontend
   npm run dev
   ```
3. Open browser at `http://localhost:5173` and navigate to the **Threats** tab (`http://localhost:5173/threats`).
4. In Terminal 3, run the validation script:
   ```powershell
   python scripts/validate_portscan.py
   ```
5. Confirm that:
   - Script outputs: `[+] Alert forwarded to running backend (UI + AI analysis triggered)`
   - In browser, the threat table immediately adds `PortScan (vertical)` from `10.0.0.99 -> 10.0.0.5`.
   - The threat drawer automatically opens (or opens on click), showing the spinner `"Retrieving RAG context and analyzing threat..."`.
   - Within 1–3 seconds, the spinner transitions into the full AI Analysis card rendering:
     - Executive Summary
     - Technical Analysis
     - Observed Evidence (25 distinct ports)
     - MITRE ATT&CK technique `T1046: Network Service Discovery`
     - Investigation Steps and Recommended Actions
     - RAG Sources
6. Re-run `python scripts/validate_portscan.py` a second time:
   - Confirm that the second run immediately displays the AI analysis without getting blocked by deduplication.
