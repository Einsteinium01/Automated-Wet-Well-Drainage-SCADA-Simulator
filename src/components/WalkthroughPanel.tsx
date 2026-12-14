import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { WALKTHROUGH_STAGES } from "../simulation/scenarios";

interface WalkthroughPanelProps {
  stageIndex: number;
  elapsedSec: number;
  playing: boolean;
  onTogglePlay: () => void;
  onSelectStage: (index: number) => void;
  onExitWalkthrough: () => void;
}

export function WalkthroughPanel({
  stageIndex,
  elapsedSec,
  playing,
  onTogglePlay,
  onSelectStage,
  onExitWalkthrough,
}: WalkthroughPanelProps) {
  const stage = WALKTHROUGH_STAGES[stageIndex] ?? WALKTHROUGH_STAGES[0];
  const progressPct = Math.min(100, Math.max(0, (elapsedSec / stage.durationSec) * 100));

  return (
    <section className="walkthrough-card" aria-labelledby="walkthrough-heading">
      <div className="walkthrough-top">
        <div className="walkthrough-title-group">
          <span className="mono-badge">{stage.mechanismTag}</span>
          <h2 id="walkthrough-heading">
            Stage {stage.stepNumber} of {WALKTHROUGH_STAGES.length}: {stage.title}
          </h2>
        </div>

        <div className="walkthrough-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onSelectStage((stageIndex - 1 + WALKTHROUGH_STAGES.length) % WALKTHROUGH_STAGES.length)}
            aria-label="Previous walkthrough stage"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span>Previous</span>
          </button>

          <button
            type="button"
            className="btn-primary"
            onClick={onTogglePlay}
          >
            {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            <span>{playing ? "Pause demo" : "Play demo"}</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => onSelectStage((stageIndex + 1) % WALKTHROUGH_STAGES.length)}
            aria-label="Next walkthrough stage"
          >
            <span>Next</span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="btn-ghost-sm"
            onClick={() => onSelectStage(0)}
            title="Restart guided walkthrough from Stage 1"
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Restart</span>
          </button>

          <button
            type="button"
            className="btn-ghost-sm"
            onClick={onExitWalkthrough}
          >
            <span>Exit guided mode</span>
          </button>
        </div>
      </div>

      <p className="walkthrough-summary">{stage.summary}</p>
      <p className="walkthrough-benefit">
        <strong>System outcome:</strong> {stage.engineeringBenefit}
      </p>

      {/* Progress Track & Stage Pills */}
      <div className="walkthrough-progress-track" aria-hidden="true">
        <div className="walkthrough-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <nav className="stage-stepper" aria-label="Walkthrough stages">
        {WALKTHROUGH_STAGES.map((s, idx) => {
          const isCurrent = idx === stageIndex;
          return (
            <button
              key={s.id}
              type="button"
              className={`stage-pill ${isCurrent ? "is-current" : ""}`}
              aria-current={isCurrent ? "step" : undefined}
              onClick={() => onSelectStage(idx)}
            >
              <span className="stage-num tabular">{s.stepNumber}</span>
              <span className="stage-name">{s.title.replace(/^\d+(?:\s*&\s*\d+)?\.\s*/, "")}</span>
            </button>
          );
        })}
      </nav>
    </section>
  );
}
