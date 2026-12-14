import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  CloudRain,
  Power,
  RotateCcw,
  ShieldCheck,
  Waves,
  Wrench,
} from "lucide-react";
import { WEATHER_PRESETS } from "../simulation/scenarios";
import type { SimulationControls, SimulationState } from "../simulation/types";

interface ControlsSidebarProps {
  sim: SimulationState;
  onUpdateControls: (patch: Partial<SimulationControls>) => void;
  onApplyPreset: (presetId: string) => void;
  onReset: () => void;
}

export function ControlsSidebar({
  sim,
  onUpdateControls,
  onApplyPreset,
  onReset,
}: ControlsSidebarProps) {
  const { controls } = sim;

  return (
    <div className="controls-stack">
      {/* Architecture Mode Comparison */}
      <section className="panel-section" aria-labelledby="mode-switch-heading">
        <div className="section-title-row">
          <h3 id="mode-switch-heading">Drainage control mode</h3>
          <button
            type="button"
            className="btn-ghost-sm"
            onClick={onReset}
            title="Reset wet well, telemetry, and fault toggles"
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reset station</span>
          </button>
        </div>

        <div className="segmented-control" role="group" aria-label="Select drainage system architecture">
          <button
            type="button"
            className={`segment-btn ${controls.mode === "automated" ? "is-selected" : ""}`}
            aria-pressed={controls.mode === "automated"}
            onClick={() => onUpdateControls({ mode: "automated", checkValveStuckOpen: false })}
          >
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Automated PLC</span>
          </button>
          <button
            type="button"
            className={`segment-btn is-danger-opt ${controls.mode === "legacy" ? "is-selected" : ""}`}
            aria-pressed={controls.mode === "legacy"}
            onClick={() => onUpdateControls({ mode: "legacy" })}
          >
            <AlertTriangle size={15} aria-hidden="true" />
            <span>Legacy Passive</span>
          </button>
        </div>
      </section>

      {/* UAE Storm & Fault Presets */}
      <section className="panel-section" aria-labelledby="presets-heading">
        <h3 id="presets-heading">UAE storm &amp; failure presets</h3>
        <div className="preset-grid">
          {WEATHER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="preset-btn"
              onClick={() => onApplyPreset(preset.id)}
            >
              <div className="preset-top">
                <span className="preset-label">{preset.label}</span>
                <span className="preset-badge">{preset.badge}</span>
              </div>
              <span className="preset-sub">{preset.subtitle}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Live Hydraulic Sliders */}
      <section className="panel-section" aria-labelledby="hydraulics-heading">
        <h3 id="hydraulics-heading">Storm &amp; catchment inputs</h3>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="rainfall-slider">
              <CloudRain size={14} aria-hidden="true" /> Rainfall intensity
            </label>
            <span className="slider-val tabular">{Math.round(controls.rainfallMmHr)} mm/hr</span>
          </div>
          <input
            id="rainfall-slider"
            type="range"
            min={0}
            max={130}
            step={1}
            value={controls.rainfallMmHr}
            aria-valuetext={`${Math.round(controls.rainfallMmHr)} millimeters per hour`}
            onChange={(e) => onUpdateControls({ rainfallMmHr: Number(e.target.value) })}
          />
          <div className="slider-scale-hints">
            <span>Dry (0)</span>
            <span>Dubai Peak (78)</span>
            <span>Al Ain (118)</span>
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="clog-slider">
              <Wrench size={14} aria-hidden="true" /> Grate debris blockage
            </label>
            <span className="slider-val tabular">{Math.round(controls.grateClogPct)}%</span>
          </div>
          <input
            id="clog-slider"
            type="range"
            min={0}
            max={90}
            step={1}
            value={controls.grateClogPct}
            aria-valuetext={`${Math.round(controls.grateClogPct)} percent blocked`}
            onChange={(e) => onUpdateControls({ grateClogPct: Number(e.target.value) })}
          />
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="impervious-slider">
              <Waves size={14} aria-hidden="true" /> Paved surface runoff
            </label>
            <span className="slider-val tabular">{Math.round(controls.imperviousnessPct)}%</span>
          </div>
          <input
            id="impervious-slider"
            type="range"
            min={35}
            max={100}
            step={1}
            value={controls.imperviousnessPct}
            aria-valuetext={`${Math.round(controls.imperviousnessPct)} percent impermeable asphalt`}
            onChange={(e) => onUpdateControls({ imperviousnessPct: Number(e.target.value) })}
          />
        </div>
      </section>

      {/* Resilience & Fault Injection Switches */}
      <section className="panel-section" aria-labelledby="faults-heading">
        <h3 id="faults-heading">Equipment &amp; power contingencies</h3>

        <div className="switch-list">
          <button
            type="button"
            role="switch"
            aria-checked={!controls.gridPowerOnline}
            className={`switch-row ${!controls.gridPowerOnline ? "is-fault" : ""}`}
            onClick={() => onUpdateControls({ gridPowerOnline: !controls.gridPowerOnline })}
          >
            <span className="switch-meta">
              <BatteryCharging size={15} aria-hidden="true" />
              <span>Storm grid blackout (test ATS)</span>
            </span>
            <span className="switch-pill">
              {!controls.gridPowerOnline ? "Outage" : "Grid OK"}
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={controls.pump1Fault}
            className={`switch-row ${controls.pump1Fault ? "is-fault" : ""}`}
            onClick={() => onUpdateControls({ pump1Fault: !controls.pump1Fault })}
          >
            <span className="switch-meta">
              <Power size={15} aria-hidden="true" />
              <span>Trip Lead Pump P1 (test failover)</span>
            </span>
            <span className="switch-pill">{controls.pump1Fault ? "Tripped" : "Nominal"}</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={controls.checkValveStuckOpen}
            className={`switch-row ${controls.checkValveStuckOpen ? "is-fault" : ""}`}
            onClick={() =>
              onUpdateControls({
                checkValveStuckOpen: !controls.checkValveStuckOpen,
                downstreamHeadHigh: !controls.checkValveStuckOpen ? true : controls.downstreamHeadHigh,
              })
            }
          >
            <span className="switch-meta">
              <AlertTriangle size={15} aria-hidden="true" />
              <span>Disable non-return valve seal</span>
            </span>
            <span className="switch-pill">
              {controls.checkValveStuckOpen ? "Bypassed" : "Sealed"}
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={controls.downstreamHeadHigh}
            className={`switch-row ${controls.downstreamHeadHigh ? "is-warn" : ""}`}
            onClick={() => onUpdateControls({ downstreamHeadHigh: !controls.downstreamHeadHigh })}
          >
            <span className="switch-meta">
              <Waves size={15} aria-hidden="true" />
              <span>High downstream trunk pressure</span>
            </span>
            <span className="switch-pill">
              {controls.downstreamHeadHigh ? "Surging" : "Normal"}
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={controls.sensorDriftFault}
            className={`switch-row ${controls.sensorDriftFault ? "is-warn" : ""}`}
            onClick={() => onUpdateControls({ sensorDriftFault: !controls.sensorDriftFault })}
          >
            <span className="switch-meta">
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>Ultrasonic probe drift (test 2oo3)</span>
            </span>
            <span className="switch-pill">
              {controls.sensorDriftFault ? "Drifting" : "Calibrated"}
            </span>
          </button>
        </div>
      </section>

      {/* Simulation Speed */}
      <section className="panel-section" aria-labelledby="speed-heading">
        <div className="section-title-row">
          <h3 id="speed-heading">Simulation speed</h3>
          <div className="speed-group" role="group" aria-label="Simulation playback speed">
            {([1, 2, 4] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                className={`speed-btn ${controls.timeScale === rate ? "is-selected" : ""}`}
                aria-pressed={controls.timeScale === rate}
                onClick={() => onUpdateControls({ timeScale: rate })}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
