# Handoff Report: Frontend Event Path & UI Analysis (Survey Explorer 3)

## 1. Observation

Direct code inspections across `frontend` and `backend` reveal the following facts:

### 1.1 Frontend Socket.IO Connection Setup
- **File**: `frontend/src/services/socket.js`
  - **Lines 1-3**:
    ```javascript
    import { io } from 'socket.io-client';

    const SOCKET_URL = 'http://localhost:5000';
    ```
  - **Lines 14-19**:
    ```javascript
    this.socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });
    ```
  - **Connection Parameters**:
    - **Target URL**: `http://localhost:5000` (port `5000`).
    - **Namespace**: Default `/` (no custom namespace or path configured).
    - **Transports**: `['websocket', 'polling']`.
    - **Reconnection**: `autoConnect: true`, `reconnectionAttempts: 5`, `reconnectionDelay: 1000` (ms).
  - **Backend Alignment**:
    - `backend/app.py:119-125` configures Flask-SocketIO:
      ```python
      socketio = SocketIO(
          app,
          cors_allowed_origins="*",
          async_mode="threading",
          logger=False,
          engineio_logger=False,
      )
      ```
    - `backend/app.py:716-723` binds to `host="0.0.0.0"`, `port=5000`.
    - Both backend and frontend default to namespace `'/'`.

### 1.2 MonitoringContext Event Listeners
- **File**: `frontend/src/context/MonitoringContext.jsx`
  - **State declaration (Line 45)**:
    ```javascript
    const [aiAnalysis, setAiAnalysis] = useState({}); // Store AI analysis state per alert_id
    ```
  - **Listener registration (Lines 215-239)**:
    ```javascript
    const handleAiStarted = (data) => {
      setAiAnalysis((prev) => ({
        ...prev,
        [data.alert_id]: { state: 'ANALYZING', timestamp: data.timestamp }
      }));
    };
    
    const handleAiCompleted = (data) => {
      setAiAnalysis((prev) => ({
        ...prev,
        [data.alert_id]: { state: 'COMPLETED', analysis: data.analysis, timestamp: data.timestamp }
      }));
    };
    
    const handleAiFailed = (data) => {
      setAiAnalysis((prev) => ({
        ...prev,
        [data.alert_id]: { state: 'FAILED', error: data.error, timestamp: data.timestamp }
      }));
    };

    socketService.on('ai_analysis_started', handleAiStarted);
    socketService.on('ai_analysis_completed', handleAiCompleted);
    socketService.on('ai_analysis_failed', handleAiFailed);
    ```
  - **Cleanup (Lines 278-281)**:
    ```javascript
    socketService.off('ai_analysis_started', handleAiStarted);
    socketService.off('ai_analysis_completed', handleAiCompleted);
    socketService.off('ai_analysis_failed', handleAiFailed);
    ```

### 1.3 State Management & Alert ID Key/Type Matching
- **Backend Alert Generation (`backend/detection_engine.py`)**:
  - `_predict_flow` (Line 349): `"id": f"flow-{int(now * 1000)}-{np.random.randint(100, 999)}"`
  - `_emit_scan_detection` (Line 397): `"id": f"scan-{int(now * 1000)}-{np.random.randint(100, 999)}"`
  - Both use key `"id"` with a string value.
- **Backend AI Manager Normalization (`backend/ai/queue.py`)**:
  - Line 88: `alert_id=str(raw_alert.get("id", f"alert-{time.time()}"))`
  - Maps `raw_alert["id"]` to `AlertContext.alert_id`.
- **Backend Socket.IO Emission (`backend/ai/queue.py`)**:
  - Line 215-219:
    ```python
    self._emit("ai_analysis_started", {
        "alert_id": alert_id,
        "state": AIAnalysisState.ANALYZING,
        "timestamp": time.time()
    })
    ```
  - Line 228-233:
    ```python
    self._emit("ai_analysis_completed", {
        "alert_id": alert_id,
        "state": AIAnalysisState.COMPLETED,
        "analysis": analysis.model_dump(),
        "timestamp": time.time()
    })
    ```
  - Line 241-246:
    ```python
    self._emit("ai_analysis_failed", {
        "alert_id": alert_id,
        "state": AIAnalysisState.FAILED,
        "error": str(e),
        "timestamp": time.time()
    })
    ```
- **Frontend Storage**:
  - `MonitoringContext.jsx` reads `data.alert_id` (snake_case string) and stores `{ [data.alert_id]: { state, analysis, timestamp } }`.
- **Frontend Threat Consumption**:
  - Alerts received from `socketService.on('alert')` are stored in `alerts` state array (`MonitoringContext.jsx:256-259`). Each item has `.id`.

### 1.4 UI Consumption: ThreatsPage and AiAnalysisPanel
- **File**: `frontend/src/pages/ThreatsPage.jsx`
  - Line 16: `const { alerts, isMonitoring, aiAnalysis } = useMonitoring();`
  - Line 188: `onClick={() => setSelectedThreat(alert)}`
  - Line 303:
    ```jsx
    {/* AI Analysis Panel */}
    <AiAnalysisPanel aiState={aiAnalysis[selectedThreat.id]} />
    ```
  - Line 306:
    ```jsx
    {/* AI Investigation Chat */}
    <InvestigationChat alertId={selectedThreat.id} />
    ```
- **File**: `frontend/src/components/AiAnalysisPanel.jsx`
  - Line 4: `export default function AiAnalysisPanel({ aiState })`
  - Lines 5-14 (Branch 1):
    ```jsx
    if (!aiState) {
      return (
        <div className="...">
          <Bot className="w-5 h-5 mx-auto mb-1 opacity-50" />
          <span className="text-[11px]">AI Analysis not triggered for this alert.</span>
        </div>
      );
    }
    ```
  - Lines 18-28 (Branch 2):
    `if (state === 'ANALYZING' || state === 'PENDING')`: renders spinner with `"Retrieving RAG context and analyzing threat..."`.
  - Lines 30-40 (Branch 3):
    `if (state === 'FAILED' || error)`: renders `"Analysis Unavailable"` with error message.
  - Lines 42-134 (Branch 4):
    `if (state === 'COMPLETED' && analysis)`: renders full structured analysis (Summary, Technical Analysis, Evidence, MITRE ATT&CK, Recommended Actions, RAG Sources).
  - Line 136 (Branch 5):
    `return null;`: Fallback if `aiState` is truthy but `analysis` is missing or state is unrecognized (e.g. `'DISABLED'`).

### 1.5 The PortScan Validation Pipeline Execution
- **File**: `scripts/validate_portscan.py`
  - Lines 178-180:
    ```python
    engine = _make_engine(scan_detection=True)
    alerts = []
    engine.register_alert_listener(lambda r: alerts.append(r))
    ```
  - Lines 187-191:
    ```python
    for p in ports:
        engine.process_packet(syn_probe_packet(p, target_ip, scanner_ip, base_ts))
    engine._sample_and_predict_flows()
    ```
  - The script creates its own isolated `DetectionEngine` instance in an independent process. It does **not** connect to or communicate with the running `backend/app.py` server.
  - It does **not** import or invoke `AIAnalysisManager`.
  - It does **not** emit Socket.IO events (`alert`, `ai_analysis_started`, `ai_analysis_completed`).

---

## 2. Logic Chain

1. **Premise 1 (Backend to Frontend event contract)**:
   - Backend `queue.py:215-233` emits Socket.IO events on the default namespace `/` with payload key `"alert_id"` (string).
   - Frontend `MonitoringContext.jsx:215-239` listens on the default namespace `/` for `ai_analysis_started` and `ai_analysis_completed`, indexing `aiAnalysis` by `data.alert_id`.
   - Frontend `ThreatsPage.jsx:303` looks up `aiAnalysis[selectedThreat.id]`.
   - Backend `detection_engine.py:397` sets `"id"` on the alert, which `queue.py:88` normalizes to `alert_id`.
   - **Conclusion from Premise 1**: The data contract, key naming (`alert_id` vs `id`), and types between the backend Socket.IO emitter and the React UI are fully consistent when alerts pass through `backend/app.py`.

2. **Premise 2 (Why AiAnalysisPanel shows "AI Analysis not triggered for this alert")**:
   - `AiAnalysisPanel.jsx:5-13` renders `"AI Analysis not triggered for this alert"` whenever `aiState` is `undefined` (i.e. `!aiState`).
   - `aiState` is passed from `ThreatsPage.jsx:303` as `aiAnalysis[selectedThreat.id]`.
   - If `ai_analysis_started` and `ai_analysis_completed` are never received over Socket.IO for `selectedThreat.id`, `aiAnalysis[selectedThreat.id]` evaluates to `undefined`.

3. **Premise 3 (Event path breakdown during `validate_portscan.py`)**:
   - `validate_portscan.py` executes in a separate Python process and instantiates an isolated `DetectionEngine` (`validate_portscan.py:178`).
   - The alert listener in `validate_portscan.py:180` is `lambda r: alerts.append(r)`.
   - The alert listener registered in `backend/app.py:156` (`_broadcast_packet`), which normally forwards alerts to `ai_manager.enqueue(result)` and `socketio.emit("alert", result)`, is **never** attached to the `validate_portscan.py` engine instance.
   - Because `ai_manager.enqueue()` is never called:
     - No background worker analyzes the alert.
     - No `ai_analysis_started` Socket.IO event is emitted.
     - No `ai_analysis_completed` Socket.IO event is emitted.
     - No `alert` Socket.IO event is emitted to populate `ThreatsPage`'s alert table.
   - Consequently, during `validate_portscan.py`, the frontend Socket.IO client receives zero events, `aiAnalysis` remains empty (`{}`), and `AiAnalysisPanel` receives `undefined`.

4. **Premise 4 (Secondary Frontend Fragilities)**:
   - **No REST Alert Hydration**: `MonitoringContext.jsx:167-179` polls `/api/v1/status` and `/api/v1/flows`, but never calls `apiService.getAlerts()` (`GET /api/v1/alerts`). If the page is refreshed or loaded after alerts occurred, `alerts` is empty (`[]`).
   - **No REST AI Analysis Recovery**: Backend stores analysis states in memory (`AIAnalysisManager._alert_states`), but exposes no `GET /api/ai/analysis/<alert_id>` endpoint. If the React frontend reloads, `aiAnalysis` state (`useState({})`) is wiped and cannot be rehydrated from the backend.
   - **Defensive Alert ID Lookup**: `ThreatsPage.jsx:303` only checks `selectedThreat.id`. If an alert object is ever passed with `alert_id` instead of `id`, the lookup will evaluate to `undefined`.

---

## 3. Caveats

- **Scope boundary**: This investigation focused on frontend React components, contexts, hooks, services, and their interface with the backend Socket.IO/API layer. We did not modify any source code (strictly read-only investigation).
- **Backend execution modes**: In `validate_portscan.py`, the `--live` flag (line 276) also uses an isolated `DetectionEngine` instance, but captures from a physical NIC. Even in `--live` mode, it does not send alerts to `AIAnalysisManager` or Socket.IO unless hooked into the running app or an API.

---

## 4. Conclusion

1. **Root Cause**:
   The primary break in the event path during `validate_portscan.py` occurs at the origin: `validate_portscan.py` creates an isolated `DetectionEngine` instance and never invokes `AIAnalysisManager.enqueue()` or `socketio.emit()`. The frontend never receives any events because none are ever emitted.

2. **Frontend Assessment**:
   The frontend code in `MonitoringContext.jsx`, `ThreatsPage.jsx`, and `AiAnalysisPanel.jsx` is functionally wired and ready to receive and render AI analysis events. The event names (`ai_analysis_started`, `ai_analysis_completed`), payload fields (`alert_id`, `state`, `analysis`, `timestamp`), and UI lookup keys (`selectedThreat.id` matching `data.alert_id`) correctly align with the backend `AIAnalysisManager` emission contract.

3. **Required Fix Elements**:
   - **Backend / Script Fix**: To make `validate_portscan.py` trigger frontend updates, the generated alert must be passed to `AIAnalysisManager.enqueue()` and emitted via `socketio.emit("alert", result)` (either by providing an option for `validate_portscan.py` to post the alert/probes to the backend or by hooking `ai_manager` and `socketio` in the script/test).
   - **Frontend Hardening**:
     1. In `ThreatsPage.jsx:303`: Use defensive key lookup `aiAnalysis[selectedThreat.id || selectedThreat.alert_id]`.
     2. In `MonitoringContext.jsx`: Hydrate initial alerts on mount using `apiService.getAlerts()`.
     3. In `AiAnalysisPanel.jsx:136`: Provide an informative fallback if `aiState.state === 'COMPLETED'` without payload or if in `'DISABLED'` state.

---

## 5. Verification Method

To independently verify the observations and findings:

1. **Verify Frontend Socket.IO and Context Files**:
   - Inspect `frontend/src/services/socket.js` (lines 3, 14-19): confirms `SOCKET_URL = 'http://localhost:5000'`, default namespace, transports `['websocket', 'polling']`.
   - Inspect `frontend/src/context/MonitoringContext.jsx` (lines 215-239): confirms listeners for `ai_analysis_started`, `ai_analysis_completed`, `ai_analysis_failed` using `data.alert_id`.
   - Inspect `frontend/src/pages/ThreatsPage.jsx` (lines 188, 303, 306): confirms selection of `alert` and lookup via `aiAnalysis[selectedThreat.id]`.
   - Inspect `frontend/src/components/AiAnalysisPanel.jsx` (lines 5-45): confirms rendering conditions (`!aiState`, `ANALYZING`, `FAILED`, `COMPLETED`).

2. **Verify Backend Emission and Validation Script Isolation**:
   - Inspect `scripts/validate_portscan.py` (lines 178-181): confirms isolated `_make_engine(scan_detection=True)` and local lambda listener without `ai_manager` or `socketio`.
   - Inspect `backend/app.py` (lines 130-156): confirms that `ai_manager.enqueue()` and `socketio.emit()` only happen inside the Flask app's `_broadcast_packet` listener.
   - Run backend test suite:
     ```powershell
     pytest tests/test_ai_queue.py
     ```
     Verifies that `ai_analysis_started` and `ai_analysis_completed` are emitted with `alert_id` when `AIAnalysisManager` is actively enqueued.
