import { WET_WELL_HEIGHT_M } from "../simulation/hydraulicEngine";
import type { SimulationState } from "../simulation/types";

interface TelemetrySparklineSvgProps {
  history: SimulationState["history"];
}

export function TelemetrySparklineSvg({ history }: TelemetrySparklineSvgProps) {
  const width = 320;
  const height = 84;
  const padX = 8;
  const padY = 8;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const samples = history.length > 1 ? history : [...history, ...(history[0] ? [history[0]] : [])];
  const count = Math.max(2, samples.length);

  const levelPoints = samples
    .map((s, i) => {
      const x = padX + (i / (count - 1)) * innerW;
      const y = padY + (1 - Math.min(1, s.levelM / WET_WELL_HEIGHT_M)) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const roadPoints = samples
    .map((s, i) => {
      const x = padX + (i / (count - 1)) * innerW;
      const y = padY + (1 - Math.min(1, s.roadCm / 30)) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const latest = samples[samples.length - 1];

  return (
    <div className="telemetry-trend-card">
      <div className="trend-header">
        <span className="trend-title">Hydro-level trend</span>
        <div className="trend-legend">
          <span className="legend-item">
            <span className="legend-swatch swatch-well" aria-hidden="true" />
            <span>Well {latest ? `${latest.levelM.toFixed(2)}m` : "—"}</span>
          </span>
          <span className="legend-item">
            <span className="legend-swatch swatch-road" aria-hidden="true" />
            <span>Road {latest ? `${latest.roadCm.toFixed(1)}cm` : "—"}</span>
          </span>
        </div>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="trend-svg"
        role="img"
        aria-label="Time series of wet well level and surface road water depth"
      >
        <line x1={padX} y1={padY + innerH * 0.25} x2={width - padX} y2={padY + innerH * 0.25} stroke="var(--border-subtle)" strokeDasharray="2 3" />
        <line x1={padX} y1={padY + innerH * 0.5} x2={width - padX} y2={padY + innerH * 0.5} stroke="var(--border-subtle)" strokeDasharray="2 3" />
        <line x1={padX} y1={padY + innerH * 0.75} x2={width - padX} y2={padY + innerH * 0.75} stroke="var(--border-subtle)" strokeDasharray="2 3" />
        <polyline
          fill="none"
          stroke="var(--accent-primary)"
          strokeWidth="2"
          strokeLinejoin="round"
          points={levelPoints}
        />
        <polyline
          fill="none"
          stroke="var(--status-danger-fg)"
          strokeWidth="1.75"
          strokeLinejoin="round"
          strokeDasharray="4 2"
          points={roadPoints}
        />
      </svg>
    </div>
  );
}
