# Handoff Report: Survey Explorer 1 (Backend Alert Pipeline & Validation Script)

## 1. Observation

### Observation 1.1: `validate_portscan.py` Execution Model & Isolation
- **File**: `scripts/validate_portscan.py`
- **Lines 102–110**:
  ```python
  def _make_engine(scan_detection):
      """Construct a DetectionEngine (loads model.pkl). Exits cleanly if absent."""
      from backend.detection_engine import DetectionEngine
      try:
          return DetectionEngine(scan_detection=scan_detection)
      except FileNotFoundError as e:
          print(f"\n[!] Cannot run: {e}")
          print("    Train the model first (models/compare_models.py), then re-run.")
          sys.exit(2)
  ```
- **Lines 178–193 (`run_hybrid_detection`)**:
  ```python
  engine = _make_engine(scan_detection=True)
  alerts = []
  engine.register_alert_listener(lambda r: alerts.append(r))

  base_ts = time.time()
  ports = range(20, 20 + n_ports)

  # Feed the scan into the flow table exactly as the capture thread would.
  for p in ports:
      engine.process_packet(syn_probe_packet(p, target_ip, scanner_ip, base_ts))

  # Run one sampler cycle (probes routed to aggregator, never to XGBoost).
  t0 = time.perf_counter()
  engine._sample_and_predict_flows()
  cycle_ms = (time.perf_counter() - t0) * 1000.0
  ```
- **Lines 282–293 (`run_live`)**:
  ```python
  engine = _make_engine(scan_detection=True)
  scan_alerts, ml_alerts = [], []

  def on_alert(r):
      (scan_alerts if r.get("detector") == "heuristic-scan" else ml_alerts).append(
          (time.time(), r)
      )

  engine.register_alert_listener(on_alert)

  try:
      engine.start(mode="LIVE", interface=iface)
  ```
- **Finding**:
  `scripts/validate_portscan.py` constructs a new, standalone, in-process instance of `DetectionEngine`. It registers only local closures (`lambda r: alerts.append(r)` or `on_alert`) into `engine.alert_listeners`. It does NOT make HTTP calls, does NOT establish Socket.IO connections, does NOT import or instantiate `AIAnalysisManager`, and does NOT communicate with `backend/app.py`. In offline synthetic mode (the default), packets created by `syn_probe_packet` (lines 68–80) are Python dictionaries passed directly into `engine.process_packet()`; they never traverse any network interface.

### Observation 1.2: `ScanDetector` Logic & Detection Triggering
- **File**: `feature_extraction/scan_detector.py`
- **Lines 68–93 (`is_probe`)**:
  ```python
  def is_probe(self, flow: Any) -> bool:
      if getattr(flow, "protocol", None) != "TCP":
          return False
      flags = getattr(flow, "flag_counts", {})
      if flags.get("SYN", 0) < 1:
          return False
      total_pkts = flow.fwd_pkts + flow.bwd_pkts
      if total_pkts > self.max_probe_packets:
          return False
      if flags.get("PSH", 0) > 0 or flags.get("FIN", 0) > 0:
          return False
      return True
  ```
- **Lines 96–159 (`evaluate`)**:
  ```python
  def evaluate(self, flows: Iterable[Any], now: float) -> List[Dict[str, Any]]:
      groups: Dict[str, Dict[str, Any]] = {}
      for flow in flows:
          if not self.is_probe(flow):
              continue
          g = groups.get(flow.src_ip)
          if g is None:
              g = {"ports": set(), "hosts": set(), "host_hits": {}, "count": 0}
              groups[flow.src_ip] = g
          g["ports"].add(flow.dst_port)
          g["hosts"].add(flow.dst_ip)
          g["host_hits"][flow.dst_ip] = g["host_hits"].get(flow.dst_ip, 0) + 1
          g["count"] += 1

      detections: List[Dict[str, Any]] = []
      for src_ip, g in groups.items():
          distinct_ports = len(g["ports"])
          distinct_hosts = len(g["hosts"])
          vertical = distinct_ports >= self.port_fanout_threshold
          horizontal = distinct_hosts >= self.host_fanout_threshold
          if not (vertical or horizontal):
              continue

          if now - self._last_alerted.get(src_ip, 0.0) < self.cooldown_seconds:
              continue
          self._last_alerted[src_ip] = now
          ...
          detections.append({
              "src_ip": src_ip,
              "dst_ip": rep_host,
              "dst_port": next(iter(g["ports"])) if distinct_ports == 1 else 0,
              "distinct_ports": distinct_ports,
              "distinct_hosts": distinct_hosts,
              "probe_count": g["count"],
              "confidence": confidence,
              "attack_type": attack_type,
              "scan_type": scan_type,
          })
  ```
- **Finding**:
  In `ScanDetector`, probe flows are identified by TCP SYN flags with packet counts `<= 2` and no PSH/FIN flags. During `evaluate()`, probe flows are grouped by `src_ip`. If `distinct_ports >= 15` (vertical) or `distinct_hosts >= 15` (horizontal sweep), and the cooldown (`cooldown_seconds=30.0`) has passed, a detection dict is generated.

### Observation 1.3: `DetectionEngine` Alert Generation & Listener Invocation
- **File**: `backend/detection_engine.py`
- **Lines 298–302 (`_sample_and_predict_flows`)**:
  ```python
  if scan_on:
      all_flows = [f for f, _ in expired_flows] + [f for _, f in active_snapshot]
      for detection in self.scan_detector.evaluate(all_flows, now):
          self._emit_scan_detection(detection, now)
  ```
- **Lines 386–437 (`_emit_scan_detection`)**:
  ```python
  def _emit_scan_detection(self, detection: Dict[str, Any], now: float) -> None:
      ports = detection["distinct_ports"]
      hosts = detection["distinct_hosts"]
      confidence = float(detection["confidence"])

      result = {
          "id": f"scan-{int(now * 1000)}-{np.random.randint(100, 999)}",
          "timestamp": now,
          "timestamp_str": datetime.fromtimestamp(now).strftime("%H:%M:%S.%f")[:-3],
          "src_ip": detection["src_ip"],
          "dst_ip": detection["dst_ip"],
          "src_port": 0,
          "dst_port": detection.get("dst_port", 0),
          "protocol": "TCP",
          "length": 0,
          "prediction": "ATTACK",
          "is_attack": True,
          "confidence": confidence,
          "confidence_pct": round(confidence * 100.0, 2),
          "attack_type": detection["attack_type"],
          "detector": "heuristic-scan",
          "scan_type": detection.get("scan_type"),
          "distinct_ports": ports,
          "distinct_hosts": hosts,
          "is_simulated": False,
          "flow_packets": detection["probe_count"],
          "flow_expired": False,
      }
      ...
      with self._lock:
          self.stats["attack_packets"] += 1
          self.recent_alerts.append(result)
          self.recent_packets.append(result)
          self._update_threat_level()

      for listener in self.alert_listeners:
          try:
              listener(result)
          except Exception as e:
              logger.error(f"Error in scan alert listener: {e}")
  ```
- **Finding**:
  `_emit_scan_detection()` generates a standardized alert dictionary with `is_attack=True`, `detector="heuristic-scan"`, and `attack_type="PortScan (vertical)"` or `"PortScan (host sweep)"`. It notifies all listeners registered in `self.alert_listeners`. `DetectionEngine` has no direct dependency on `AIAnalysisManager`.

### Observation 1.4: Connection to `AIAnalysisManager.enqueue()` in the Live Backend
- **File**: `backend/app.py`
- **Lines 128–156 (`create_app`)**:
  ```python
  # --- DetectionEngine ----------------------------------------------------
  engine = DetectionEngine()

  from backend.ai.queue import get_ai_manager
  ai_manager = get_ai_manager()
  ai_manager.set_emit_callback(lambda event, payload: socketio.emit(event, payload) if socketio else None)
  ai_manager.start()

  _last_packet_emit = 0.0

  # Register listener: broadcast sampled packets and all threat alerts
  def _broadcast_packet(result: Dict[str, Any]) -> None:
      """Push packet/alert events to all connected Socket.IO clients without flooding."""
      nonlocal _last_packet_emit
      if socketio and not app.config.get("TESTING"):
          try:
              now = time.time()
              # Security alerts are ALWAYS broadcasted immediately
              if result.get("is_attack"):
                  socketio.emit("alert", result)
                  ai_manager.enqueue(result)

              # Packet stream is throttled to max ~10 pkts/s (every 100ms) to prevent UI/Socket queue lag
              if now - _last_packet_emit >= 0.10:
                  socketio.emit("packet", result)
                  _last_packet_emit = now
          except Exception as err:
              log.debug("SocketIO emit exception: %s", err)

  engine.register_alert_listener(_broadcast_packet)
  ```
- **File**: `backend/ai/queue.py`
- **Lines 137–160 (`enqueue`)**:
  ```python
  def enqueue(self, raw_alert: Dict[str, Any]):
      if not self._config.ai_enabled or not self._config.ai_auto_analyze_alerts:
          alert_id = str(raw_alert.get("id"))
          if alert_id:
              self._alert_states[alert_id] = {
                  "alert_id": alert_id,
                  "state": AIAnalysisState.DISABLED,
                  "timestamp": time.time(),
              }
          return

      if not raw_alert.get("is_attack"):
          return

      try:
          alert_ctx = self.normalize_alert(raw_alert)
      except Exception as e:
          log.error(f"Failed to normalize alert for AI queue: {e}")
          return
      ...
  ```
- **Finding**:
  In the backend application (`backend/app.py`), the handoff from the detection alert to `AIAnalysisManager.enqueue()` occurs exclusively via the closure function `_broadcast_packet(result)`. This closure is registered as an alert listener on `app.py`'s singleton `engine` (`engine.register_alert_listener(_broadcast_packet)`).
  `ai_manager.enqueue()` is designed to process `raw_alert` objects where `detector == "heuristic-scan"` (supported in `normalize_alert` lines 70–76).

---

## 2. Logic Chain

1. **Step 1 (Execution Scope)**:
   Per Observation 1.1, `scripts/validate_portscan.py` is invoked as a standalone CLI script (`python scripts/validate_portscan.py`). It instantiates its own private `DetectionEngine` via `_make_engine(scan_detection=True)` at lines 178 and 282.

2. **Step 2 (Listener Scope)**:
   Per Observation 1.1, inside `validate_portscan.py`, the only registered alert listener on this private `DetectionEngine` is `lambda r: alerts.append(r)` (line 180) or `on_alert` (line 290).

3. **Step 3 (Detection and Internal Alert Generation)**:
   Per Observation 1.2 and 1.3, feeding 25 synthetic SYN probes to `engine.process_packet()` and running `engine._sample_and_predict_flows()` causes `ScanDetector.evaluate()` to identify a vertical port scan (`distinct_ports=25 >= 15`). `DetectionEngine._emit_scan_detection()` creates a valid alert dictionary `result` (`is_attack=True`, `detector="heuristic-scan"`) and calls all registered listeners in `self.alert_listeners`.

4. **Step 4 (Absence of Backend Bridge)**:
   Per Observation 1.3 and 1.4, `DetectionEngine` has no built-in knowledge of `AIAnalysisManager`. The bridging mechanism to `AIAnalysisManager.enqueue()` exists solely within `backend/app.py:138-156` inside `_broadcast_packet`.
   Because `validate_portscan.py` runs in a separate process and creates its own engine instance without `_broadcast_packet`:
   - The alert `result` is appended only to `validate_portscan.py`'s local Python list `alerts`.
   - `AIAnalysisManager.enqueue()` is NEVER called.
   - `socketio.emit("alert", ...)` is NEVER called.
   - `socketio.emit("ai_analysis_started", ...)` and `socketio.emit("ai_analysis_completed", ...)` are NEVER emitted.

5. **Step 5 (Frontend Starvation)**:
   Because the running backend (`backend/app.py`) never receives the packets or the alert from `validate_portscan.py`, connected Socket.IO clients (including `frontend/src/context/MonitoringContext.jsx`) receive zero events. Consequently, the React `alerts` state and `aiAnalysis` state receive no updates during `validate_portscan.py` execution.

---

## 3. Caveats

1. **Backend Server Independence**:
   `validate_portscan.py` was originally authored as an offline algorithmic test verifying the hybrid PortScan heuristic against ML false-negatives (CICIDS2017 single-packet drop rule), rather than an end-to-end integration test of the web/frontend stack.
2. **Live Mode Localhost Loopback**:
   In live mode (`validate_portscan.py --live`), if an nmap scan is run against the physical Wi-Fi IP of the local host on Windows, Npcap on physical adapters does not capture self-directed packets (as documented in `scripts/diag_livepath.py`). However, this is distinct from the primary issue that `validate_portscan.py` itself has no connection to the backend alert pipeline.
3. **Frontend Analysis Rendering**:
   We did not modify or dive deeply into React rendering mechanics in `AiAnalysisPanel.jsx` as that is delegated to Survey Explorer 3.

---

## 4. Conclusion

1. **Exact Breakpoint**:
   The alert pipeline is broken at the process boundary between `scripts/validate_portscan.py` and `backend/app.py`.
   - `validate_portscan.py` runs an **isolated** `DetectionEngine` instance.
   - `validate_portscan.py` does not communicate with the live backend server.
   - `AIAnalysisManager.enqueue()` is **never called** during `validate_portscan.py` execution.
   - Alerts generated by `ScanDetector` remain confined to the script's local memory.

2. **Root Cause**:
   `validate_portscan.py` is an isolated CLI test script that creates its own `DetectionEngine` and attaches only a local memory listener (`alerts.append`). The backend's real-time event pipeline (`_broadcast_packet`, `socketio.emit`, `ai_manager.enqueue()`) is only wired inside `backend/app.py:create_app()`. There is no mechanism in `validate_portscan.py` to forward synthetic packets or emitted alerts to the running backend server.

---

## 5. Verification Method

To independently reproduce and verify these findings:

1. **Verify `validate_portscan.py` runs isolated without backend**:
   ```powershell
   # Confirm backend is not running
   curl.exe -s http://localhost:5000/api/v1/status
   # Exits with failure (connection refused)

   # Run validate_portscan.py
   python scripts/validate_portscan.py
   # Passes completely (code 0), proving it requires NO backend and makes NO network calls.
   ```

2. **Inspect Alert Listeners in `validate_portscan.py`**:
   - Inspect `scripts/validate_portscan.py` at line 180:
     `engine.register_alert_listener(lambda r: alerts.append(r))`
   - Search for `enqueue` or `socketio` or `requests` in `scripts/validate_portscan.py`:
     0 occurrences.

3. **Inspect Alert Listener in `backend/app.py`**:
   - Inspect `backend/app.py` at lines 145–156:
     ```python
     if result.get("is_attack"):
         socketio.emit("alert", result)
         ai_manager.enqueue(result)
     engine.register_alert_listener(_broadcast_packet)
     ```
   - Confirms `ai_manager.enqueue()` is ONLY reachable via `engine.register_alert_listener(_broadcast_packet)` inside `create_app()`.
