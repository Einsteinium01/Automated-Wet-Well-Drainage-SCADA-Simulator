# Investigation Report: AIAnalysisManager, Socket.IO Emission, and Payload Schemas

## 1. Observation

### 1.1 AIAnalysisManager Implementation & Alert Processing
- **File**: `backend/ai/queue.py`
  - **Lines 22–45**: `AIAnalysisManager` initialized with configuration from `get_ai_config()`. Uses `self._queue = Queue(maxsize=self._config.ai_queue_max_size)` (default 1000). In-memory state tracking:
    - `self._alert_states: Dict[str, Dict[str, Any]] = {}` (keyed by `alert_id`).
    - `self._recent_alerts: Dict[str, float] = {}` (deduplication cache: signature `f"{src}:{dst}:{type}"` -> timestamp).
    - `self._emit_callback: Optional[Callable[[str, Dict[str, Any]], None]] = None`.
  - **Lines 137–187 (`enqueue`)**:
    - **Lines 139–148**: If `not self._config.ai_enabled` or `not self._config.ai_auto_analyze_alerts`: marks alert as `AIAnalysisState.DISABLED` in `_alert_states` and returns immediately. **Does not enqueue and does not emit any Socket.IO event**.
    - **Lines 150–151**: If `not raw_alert.get("is_attack")`: returns immediately without action.
    - **Lines 154–157**: Converts `raw_alert` using `normalize_alert(raw_alert)` into `AlertContext`.
    - **Lines 159–163**: Deduplication check:
      ```python
      if self.is_duplicate(alert_ctx):
          log.debug(f"Skipping duplicate alert analysis for {alert_ctx.alert_id}")
          return
      ```
      If a duplicate alert occurs within `ai_duplicate_window` (default 300.0s), it **returns silently without updating `_alert_states` or emitting any event**.
    - **Lines 165–171**: Sets `self._alert_states[alert_ctx.alert_id] = {"alert_id": alert_ctx.alert_id, "state": AIAnalysisState.PENDING, "timestamp": time.time(), "alert": alert_ctx, "raw_alert": raw_alert}`.
    - **Lines 173–178**: Puts `alert_ctx` into `self._queue.put_nowait(alert_ctx)`. Note: lines 175–177 state:
      `# Standard is when popped, but the frontend needs to know it's PENDING. We'll emit 'ai_analysis_started' when it's popped to 'ANALYZING'.`
      Thus, **no event is emitted upon enqueue**; emission begins only when popped by worker.
    - **Lines 178–187**: If `self._queue` is full, sets state to `FAILED` and emits `"ai_analysis_failed"`.

  - **Lines 189–199 (`start` / `stop`)**: Starts a background daemon thread `threading.Thread(target=self._worker_loop, daemon=True, name="AIAnalysisWorker")`.
  - **Lines 200–251 (`_worker_loop`)**:
    - Calls `analyzer = get_alert_analyzer()`.
    - Pops `alert_ctx: AlertContext = self._queue.get(timeout=1.0)`.
    - Sets `_alert_states[alert_id]["state"] = AIAnalysisState.ANALYZING`.
    - Emits `"ai_analysis_started"`.
    - Calls `analysis = analyzer.analyze(alert_ctx)`.
    - On success: sets `_alert_states[alert_id]["state"] = AIAnalysisState.COMPLETED`, sets `analysis = analysis.model_dump()`, and emits `"ai_analysis_completed"`.
    - On exception: sets `_alert_states[alert_id]["state"] = AIAnalysisState.FAILED`, sets `error = str(e)`, and emits `"ai_analysis_failed"`.

### 1.2 Interaction with LLM / Mock Analyzer
- **File**: `backend/ai/alert_analyzer.py`
  - **Lines 113–123**: `AlertAnalyzer.analyze()` validates `self._config.ai_enabled` and `self._config.is_configured()` (requires `GROQ_API_KEY`).
  - **Lines 124–135**: Retrieves `provider = self._get_provider()`, runs RAG retrieval `_retrieve_knowledge(alert)`, constructs prompts `system_prompt, user_prompt = self._builder.build(alert, knowledge)`, and calls `provider.analyze(system_prompt, user_prompt)`.
- **File**: `backend/ai/llm_service.py`
  - **Lines 435–442**:
    ```python
    cfg = config or get_ai_config()
    if cfg.llm_provider == "groq":
        _provider_instance = GroqProvider(cfg)
    else:
        raise LLMProviderError(f"Unknown LLM_PROVIDER: '{cfg.llm_provider}'")
    ```
    Only `GroqProvider` is implemented in production code; there is no mock or Ollama provider in `llm_service.py`.
  - In unit tests (`tests/test_ai_queue.py:116–127`), tests supply a mock analyzer via `unittest.mock.patch("backend.ai.queue.get_alert_analyzer", return_value=mock_analyzer)`.

### 1.3 Socket.IO Emission Mechanism, Namespaces, Rooms & Broadcast
- **File**: `backend/app.py`
  - **Lines 119–125**: SocketIO server initialized:
    ```python
    socketio = SocketIO(
        app,
        cors_allowed_origins="*",
        async_mode="threading",
        logger=False,
        engineio_logger=False,
    )
    ```
  - **Lines 130–133**: Queue manager wired to SocketIO:
    ```python
    from backend.ai.queue import get_ai_manager
    ai_manager = get_ai_manager()
    ai_manager.set_emit_callback(lambda event, payload: socketio.emit(event, payload) if socketio else None)
    ai_manager.start()
    ```
  - **Lines 138–156 (`_broadcast_packet`)**: Registered on `DetectionEngine.alert_listeners`:
    ```python
    if result.get("is_attack"):
        socketio.emit("alert", result)
        ai_manager.enqueue(result)
    ```
- **Socket.IO Emission Behavior**:
  - `socketio.emit(event, payload)` is called without `namespace` (defaults to `'/'`), without `room` (defaults to `None`), and from a background worker thread (`AIAnalysisWorker`). In Flask-SocketIO outside a request context, `broadcast=True` is the default behavior, broadcasting to all clients on namespace `'/'`.
  - **Frontend Connection (`frontend/src/services/socket.js:14–19`)**: Connects to `http://localhost:5000` with default namespace `'/'`.
  - **Events Emitted**:
    1. `"ai_analysis_started"` (`backend/ai/queue.py:215`)
    2. `"ai_analysis_completed"` (`backend/ai/queue.py:228`)
    3. `"ai_analysis_failed"` (`backend/ai/queue.py:182`, `241`)

### 1.4 Payloads & Schemas Verification
- **Emitted Payloads**:
  1. `ai_analysis_started` (`backend/ai/queue.py:215–219`):
     ```python
     {
         "alert_id": alert_id,          # str
         "state": "ANALYZING",          # str
         "timestamp": time.time()       # float
     }
     ```
  2. `ai_analysis_completed` (`backend/ai/queue.py:228–233`):
     ```python
     {
         "alert_id": alert_id,          # str
         "state": "COMPLETED",          # str
         "analysis": analysis.model_dump(),  # dict conforming to AlertAnalysis schema
         "timestamp": time.time()       # float
     }
     ```
  3. `ai_analysis_failed` (`backend/ai/queue.py:241–246`):
     ```python
     {
         "alert_id": alert_id,          # str
         "state": "FAILED",             # str
         "error": str(e),               # str
         "timestamp": time.time()       # float
     }
     ```
- **Frontend Listeners (`frontend/src/context/MonitoringContext.jsx:215–238`)**:
  - `handleAiStarted`: `setAiAnalysis(prev => ({ ...prev, [data.alert_id]: { state: 'ANALYZING', timestamp: data.timestamp } }))`
  - `handleAiCompleted`: `setAiAnalysis(prev => ({ ...prev, [data.alert_id]: { state: 'COMPLETED', analysis: data.analysis, timestamp: data.timestamp } }))`
  - `handleAiFailed`: `setAiAnalysis(prev => ({ ...prev, [data.alert_id]: { state: 'FAILED', error: data.error, timestamp: data.timestamp } }))`
- **Key Matching (`alert_id` vs `id` vs `alertId`)**:
  - Backend alert generation (`backend/detection_engine.py:349, 397`): Alert dict contains `"id": f"scan-{...}"` or `"id": f"flow-{...}"`.
  - Backend alert emission (`backend/app.py:146`): Emits `"alert"` event with the `result` dict (containing key `"id"`).
  - In `AIAnalysisManager.normalize_alert` (`backend/ai/queue.py:88`): Reads `raw_alert.get("id")` and sets `alert_ctx.alert_id`.
  - In `MonitoringContext.jsx:215–227`: `aiAnalysis` dictionary is keyed by `data.alert_id`.
  - In `ThreatsPage.jsx:303`: Looks up `aiAnalysis[selectedThreat.id]`.
  - Since `selectedThreat` originates from the `"alert"` event payload, `selectedThreat.id == data.alert_id`. The keys match.
  - In `InvestigationChat.jsx`: Component prop is `alertId={selectedThreat.id}`, and query body sends `{ alert_id: alertId, question }` to `POST /api/ai/investigate`.
- **Payload Schema Content (`backend/ai/schemas.py:95–150` vs `frontend/src/components/AiAnalysisPanel.jsx`)**:
  - `analysis.summary`: `str` -> rendered at `AiAnalysisPanel.jsx:64`
  - `analysis.technical_analysis`: `str` -> rendered at `AiAnalysisPanel.jsx:70`
  - `analysis.severity`: `LOW|MEDIUM|HIGH|CRITICAL` -> rendered at `AiAnalysisPanel.jsx:56`
  - `analysis.evidence`: `List[str]` -> rendered at `AiAnalysisPanel.jsx:79`
  - `analysis.mitre_attack`: `List[{technique_id, technique_name, rationale}]` -> rendered at `AiAnalysisPanel.jsx:93`
  - `analysis.recommended_actions`: `List[str]` -> rendered at `AiAnalysisPanel.jsx:107`
  - `analysis.sources`: `List[{source_id, title, relevance}]` -> rendered at `AiAnalysisPanel.jsx:124`
  - Schema alignment between backend Pydantic model and frontend UI is 100% consistent.

### 1.5 The Disconnect with `scripts/validate_portscan.py`
- **File**: `scripts/validate_portscan.py`
  - **Lines 102–110 (`_make_engine`)**: Instantiates an isolated `DetectionEngine(scan_detection=scan_detection)` directly.
  - **Lines 178–181 (`run_hybrid_detection`)**:
    ```python
    engine = _make_engine(scan_detection=True)
    alerts = []
    engine.register_alert_listener(lambda r: alerts.append(r))
    ```
  - **Lines 282–291 (`run_live`)**:
    ```python
    engine = _make_engine(scan_detection=True)
    scan_alerts, ml_alerts = [], []
    def on_alert(r):
        (scan_alerts if r.get("detector") == "heuristic-scan" else ml_alerts).append((time.time(), r))
    engine.register_alert_listener(on_alert)
    ```
  - **Direct Evidence**:
    1. `scripts/validate_portscan.py` never imports `AIAnalysisManager` or `get_ai_manager`.
    2. `scripts/validate_portscan.py` never calls `ai_manager.enqueue()`.
    3. `scripts/validate_portscan.py` never connects to Socket.IO or the running Flask server at `http://localhost:5000`.
    4. In offline mode (`python scripts/validate_portscan.py`), probe packets are synthetic dictionary objects fed directly into in-memory `engine.process_packet()`. No packets traverse any physical network adapter or loopback. The running backend process never receives any packet or alert.
    5. The detected `PortScan` alert is stored solely in the local Python list `alerts = []` inside `validate_portscan.py` and discarded when the script terminates.

---

## 2. Logic Chain

1. **Observation**: `scripts/validate_portscan.py:178` creates its own standalone `DetectionEngine` instance and registers only `lambda r: alerts.append(r)` as an alert listener.
2. **Observation**: `backend/app.py:130–156` creates a separate singleton `engine = DetectionEngine()` and registers `_broadcast_packet`, which is the only place in the entire codebase where `ai_manager.enqueue(result)` and `socketio.emit("alert", result)` are invoked.
3. **Logic Step**: Because `validate_portscan.py` creates an isolated engine and does not attach `AIAnalysisManager` or `SocketIO`, any alert generated during `validate_portscan.py` remains in the local process memory of `validate_portscan.py`.
4. **Observation**: `backend/ai/queue.py:137` is the entry point for `AIAnalysisManager.enqueue()`.
5. **Logic Step**: Since `enqueue()` is never called during `validate_portscan.py`, no alert enters `self._queue`.
6. **Observation**: `backend/ai/queue.py:215` and `228` emit `ai_analysis_started` and `ai_analysis_completed` exclusively from `_worker_loop()` after an alert is dequeued from `self._queue`.
7. **Logic Step**: Because `self._queue` receives no items, `_worker_loop()` never pops an alert, and neither `ai_analysis_started` nor `ai_analysis_completed` is ever emitted via Socket.IO.
8. **Observation**: `frontend/src/context/MonitoringContext.jsx:215–238` populates `aiAnalysis` state exclusively in response to `ai_analysis_started`, `ai_analysis_completed`, and `ai_analysis_failed` events.
9. **Observation**: `frontend/src/pages/ThreatsPage.jsx:303` passes `aiAnalysis[selectedThreat.id]` to `AiAnalysisPanel`.
10. **Observation**: `frontend/src/components/AiAnalysisPanel.jsx:5–14` renders `"AI Analysis not triggered for this alert."` whenever `aiState` is falsy (`undefined`).
11. **Conclusion**: The missing AI analysis updates on the React Threats UI during `validate_portscan.py` occur because `validate_portscan.py` executes in an isolated environment that completely bypasses `AIAnalysisManager.enqueue()` and Socket.IO emission.

---

## 3. Caveats

1. **Duplicate Window Suppression**: Even if `validate_portscan.py` were connected to `ai_manager.enqueue()`, `backend/ai/queue.py:159–163` contains a duplicate suppression check with a 300-second window based on `f"{src}:{dst}:{attack_type}"`. If `validate_portscan.py` is executed twice in succession (using identical default IPs `10.0.0.99` and `10.0.0.5`), the second execution will be dropped silently as a duplicate without setting state or emitting any Socket.IO events unless `ai_duplicate_window` has elapsed or the cache is cleared.
2. **AI Feature Flag**: If `AI_ENABLED=false` or `AI_AUTO_ANALYZE_ALERTS=false` in the backend runtime config, `queue.py:139–148` sets state to `DISABLED` and returns without emitting any Socket.IO event.
3. **No Replay or Polling Endpoint**: The backend currently stores `_alert_states` in memory but exposes no REST endpoint (e.g. `GET /api/ai/analysis/:id`) to retrieve analysis state. If a frontend client connects after events have been emitted or if a Socket.IO message is dropped, the frontend cannot recover the analysis.
4. **Offline vs Live Mode**: In offline mode, `validate_portscan.py` cannot trigger the running backend via packet capture because no packets hit any interface. In live mode, if `backend/app.py` is simultaneously capturing on the same interface as an active scan, `backend/app.py` would capture the packets independently, but `validate_portscan.py` itself still does not communicate with the backend.

---

## 4. Conclusion

1. **AIAnalysisManager Queue & Processing**:
   - Accurately queues alerts via `enqueue(raw_alert)` when `is_attack=True`, `ai_enabled=True`, and not duplicated within 300 seconds.
   - Populates `AlertContext` with `alert_id` derived directly from `raw_alert["id"]`.
   - Worker thread pops from queue, emits `ai_analysis_started`, calls `AlertAnalyzer.analyze()`, and emits `ai_analysis_completed` with the serialized `AlertAnalysis` model.
   - Only `GroqProvider` is currently implemented for LLM analysis.
2. **Socket.IO Emission**:
   - Initialized in `backend/app.py:119` with `cors_allowed_origins="*"`.
   - `ai_manager.set_emit_callback` invokes `socketio.emit(event, payload)`.
   - Emits on default namespace `'/'` with broadcast behavior to all connected clients.
   - Rooms and custom namespaces are not used; backend and frontend are mutually compatible on namespace `'/'`.
3. **Payloads & Schemas**:
   - `alert_id` vs `id` vs `alertId`: Emitted payload key is `alert_id`. Frontend `MonitoringContext` keys its state map `aiAnalysis` by `data.alert_id`. `ThreatsPage` looks up `aiAnalysis[selectedThreat.id]`. Since `selectedThreat.id` originates from the backend `alert["id"]` which is identical to `alert_id`, ID matching is fully consistent.
   - Payload schema fields (`summary`, `technical_analysis`, `severity`, `mitre_attack`, `evidence`, etc.) directly match what `AiAnalysisPanel.jsx` renders.
4. **Root Cause of Missing Frontend Updates**:
   - Data is lost at the transition between `validate_portscan.py` and `AIAnalysisManager.enqueue()`.
   - `validate_portscan.py` instantiates an isolated `DetectionEngine` instance that never registers `ai_manager.enqueue()` or broadcasts through Socket.IO.

---

## 5. Verification Method

To independently verify the observations and conclusions:

1. **Verify AI Queue and Socket.IO Events in Unit Tests**:
   Run:
   ```powershell
   pytest tests/test_ai_queue.py -v
   ```
   *Expected output*: 7 passed tests verifying queue overflow, normalization, duplicate suppression, and emission of `ai_analysis_started`, `ai_analysis_completed`, and `ai_analysis_failed`.

2. **Verify Code Isolation in `scripts/validate_portscan.py`**:
   Inspect `scripts/validate_portscan.py:102–110, 178–194`:
   Confirm that `AIAnalysisManager`, `get_ai_manager`, `socketio`, and `_broadcast_packet` are neither imported nor invoked.

3. **Verify Alert ID and Schema Consistency**:
   Inspect:
   - `backend/detection_engine.py:397` (`result["id"]`)
   - `backend/ai/queue.py:88` (`alert_id=str(raw_alert.get("id"))`)
   - `backend/ai/queue.py:216, 229` (`"alert_id": alert_id`)
   - `frontend/src/context/MonitoringContext.jsx:218, 225` (`[data.alert_id]`)
   - `frontend/src/pages/ThreatsPage.jsx:303` (`aiAnalysis[selectedThreat.id]`)
   - `frontend/src/components/AiAnalysisPanel.jsx:42–134` (field access)
   Confirm exact string/key match across all boundary layers.

4. **Invalidation Conditions**:
   This assessment would be invalidated if:
   - `scripts/validate_portscan.py` had an active IPC/HTTP/Socket.IO client pushing alerts to `backend/app.py`.
   - An alert listener on `validate_portscan.py`'s engine called `ai_manager.enqueue()`.
