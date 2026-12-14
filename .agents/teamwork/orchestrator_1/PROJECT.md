# Project: AI Analysis Frontend Updates for PortScan Validation

## Architecture
- **Detection Pipeline**: `scripts/validate_portscan.py` generates SYN probe packets, processed by `ScanDetector` / `DetectionEngine`.
- **Backend Alert & AI Queue**: `backend/app.py` wires `engine.register_alert_listener(_broadcast_packet)`, which invokes `socketio.emit("alert", result)` and `AIAnalysisManager.enqueue(result)`. Background worker thread `AIAnalysisWorker` runs `AlertAnalyzer.analyze()`, emitting `ai_analysis_started` and `ai_analysis_completed` (or `ai_analysis_failed`).
- **Transport**: Flask-SocketIO in threading mode with broadcast on default namespace `/` to connected clients at `http://localhost:5000`.
- **Frontend State & UI**: `MonitoringContext.jsx` listens for `alert`, `ai_analysis_started`, `ai_analysis_completed`, storing `alerts` and `aiAnalysis[alert_id]`. `ThreatsPage.jsx` renders alerts table and passes `aiAnalysis[selectedThreat.id]` to `AiAnalysisPanel.jsx`.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | R1: Complete Event Path Traced | Map end-to-end event flow and find where data is lost | M1 | Survey Reports |
| 2 | R2: Component Interaction Verification | Verify backend isolation, AI queue, Socket.IO emissions, frontend listeners, and UI matching | M1 | Survey Reports |
| 3 | R3: Diagnostic Report | Synthesize root cause and exact pipeline drop point | M1 | ORIGINAL_REQUEST.md |
| 4 | R3: Minimal Code Fix Design | Determine minimal non-architectural code fix to bridge validation script with backend & UI | M1 | ORIGINAL_REQUEST.md |
| 5 | R3: Minimal Code Fix Implementation | Implement minimal code changes across identified files | M2 | ORIGINAL_REQUEST.md |
| 6 | Acceptance: Verification & Tests | Verify with automated unit/integration tests and validate_portscan execution | M3 | ORIGINAL_REQUEST.md |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | Diagnostic Report & Fix Design | Synthesize survey results into formal diagnostic report; investigate minimal fix strategies | none | DONE |
| 2 | Minimal Code Fix Implementation | Worker implements minimal code fix bridging validation portscan execution to backend/Socket.IO/UI | M1 | PLANNED |
| 3 | Independent Verification & Audit | 2 Reviewers, 2 Challengers, and Forensic Auditor verify fix correctness and integrity | M2 | PLANNED |
| 4 | Sentinel Reporting | Compile final structured report for Sentinel and user | M3 | PLANNED |

## Code Layout
- `scripts/validate_portscan.py`: Standalone validation script for port scan detection
- `backend/app.py`: Flask application, Socket.IO setup, and alert broadcast listener
- `backend/ai/queue.py`: AIAnalysisManager queue, deduplication, and worker thread
- `backend/api/`: REST API endpoints
- `frontend/src/context/MonitoringContext.jsx`: Socket.IO listeners and React state
- `frontend/src/pages/ThreatsPage.jsx`: Threat alerts list and panel host
- `frontend/src/components/AiAnalysisPanel.jsx`: AI analysis presentation panel
