# Task Assignment: Implementation Worker (Milestone 2)

## Role
Implementation Worker — Phase 3 IDS Pipeline Minimal Fix

## Working Directory
C:\Projects\network-traffic-analyzer\.agents\teamwork\teamwork_preview_worker_m2

## Objective
Implement the minimal code fix across backend, scripts, tests, and frontend so that executing `validate_portscan.py` renders the AI Analysis on the React Threats UI during Phase 3 IDS pipeline operation.

## Mandatory Reading
1. `C:\Projects\network-traffic-analyzer\.agents\teamwork\ORIGINAL_REQUEST.md`
2. `C:\Projects\network-traffic-analyzer\.agents\teamwork\teamwork_preview_explorer_fix_plan\handoff.md` (Contains exact code changes, rationale, and verification commands)
3. `C:\Projects\network-traffic-analyzer\.agents\skills\verification-before-completion\SKILL.md`

## Mandatory Integrity Warning
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## Detailed Scope & Owned Files
1. `backend/app.py`:
   - Add `POST /api/v1/alerts` route to ingest externally detected alerts (e.g. from `validate_portscan.py`).
   - Ingested alert is saved to `engine.recent_alerts`, broadcasted via `socketio.emit("alert", alert)`, and submitted to `ai_manager.enqueue(alert)`.
2. `scripts/validate_portscan.py`:
   - Add `forward_alert_to_backend(alert, backend_url="http://localhost:5000")` using Python stdlib `urllib.request`.
   - Call this helper in `run_hybrid_detection` and `run_live` so that when backend is reachable, the alert is forwarded to trigger Socket.IO and AI analysis.
   - If backend is offline, script logs that backend broadcast was skipped and passes all CLI assertions normally.
3. `backend/ai/queue.py`:
   - Cache completed analyses by attack signature `f"{src}:{dst}:{type}"`.
   - If a duplicate alert arrives within the window (e.g. Repeated runs of `validate_portscan.py`), look up the cached analysis, update `_alert_states[alert_id]`, and emit `ai_analysis_completed` so the UI gets the analysis instead of stalling.
4. `backend/ai/config.py`:
   - Set `ai_enabled: bool = True` by default.
   - Allow `llm_provider` to accept `"mock"` in addition to `"groq"`.
   - Update `is_configured()` so that if `llm_provider == "mock"`, it returns `True`.
5. `backend/ai/llm_service.py`:
   - Implement `MockProvider(LLMProvider)` for deterministic offline execution/testing when `llm_provider == "mock"`.
   - Wire `MockProvider` into `get_llm_provider()`.
6. `frontend/src/pages/ThreatsPage.jsx`:
   - Use defensive alert ID matching: `selectedThreat ? (selectedThreat.id || selectedThreat.alert_id) : null`.
   - Automatically select the latest alert if none is currently selected so the analysis drawer opens.
7. `frontend/src/context/MonitoringContext.jsx`:
   - Fetch initial alerts on mount via `apiService.getAlerts()`.
8. `frontend/src/components/AiAnalysisPanel.jsx`:
   - Gracefully handle `state === 'DISABLED'`.
9. `tests/test_backend_api.py` & `tests/test_ai_queue.py`:
   - Add test coverage for `POST /api/v1/alerts` and duplicate signature analysis caching.

## Verification Requirements
You MUST run:
1. `pytest tests/test_backend_api.py -v`
2. `pytest tests/test_ai_queue.py -v`
3. `pytest tests/test_ai_layer.py -v`
4. `pytest tests/ -v`
5. `python scripts/validate_portscan.py`
Document all commands and outputs in your `handoff.md`.


## 2026-09-26T21:34:12Z
From: ef55dc23-ff88-47a3-8701-4b04fbb69f31
Task:
Implement the minimal code fix across the 8 files identified in teamwork_preview_explorer_fix_plan/handoff.md:
1. backend/app.py: add POST /api/v1/alerts route
2. scripts/validate_portscan.py: add forward_alert_to_backend() helper and call it in run_hybrid_detection() and run_live()
3. backend/ai/queue.py: add duplicate analysis caching so repeat runs emit ai_analysis_completed
4. backend/ai/config.py: default ai_enabled=True, add "mock" to allowed llm_providers and update is_configured()
5. backend/ai/llm_service.py: add MockProvider and integrate into get_llm_provider()
6. frontend/src/pages/ThreatsPage.jsx: defensive alert ID matching & auto-select latest threat
7. frontend/src/context/MonitoringContext.jsx: fetch alerts on mount
8. frontend/src/components/AiAnalysisPanel.jsx: handle DISABLED state gracefully
9. tests: add test coverage in tests/test_backend_api.py and tests/test_ai_queue.py

Run all verification tests (pytest tests/ and python scripts/validate_portscan.py).
Deliver your full handoff report to C:\Projects\network-traffic-analyzer\.agents\teamwork\teamwork_preview_worker_m2\handoff.md.
Maintain progress.md with your status and liveness heartbeat.
When finished, send a brief message with your key findings, verification results, and handoff path to the orchestrator.
