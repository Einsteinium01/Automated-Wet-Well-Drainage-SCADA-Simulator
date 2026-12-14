import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Droplets,
  Gauge,
  Info,
  Power,
  ShieldAlert,
  Zap,
} from "lucide-react";
import { getPumpStateLabel } from "../simulation/hydraulicEngine";
import type { SimulationState, SubsystemId } from "../simulation/types";
import { ScadaCrossSectionSvg } from "./ScadaCrossSectionSvg";
import { SubsystemInspector } from "./SubsystemInspector";
import { TelemetrySparklineSvg } from "./TelemetrySparklineSvg";

interface ScadaTelemetryPaneProps {
  sim: SimulationState;
  selectedSubsystem: SubsystemId | null;
  onSelectSubsystem: (id: SubsystemId) => void;
}

export function ScadaTelemetryPane({
  sim,
  selectedSubsystem,
  onSelectSubsystem,
}: ScadaTelemetryPaneProps) {
  const valveTone =
    sim.checkValveState === "BACKFLOW_SURGE"
      ? "danger"
      : sim.checkValveState === "OPEN_FORWARD"
        ? "ok"
        : "info";

  const valveLabel =
    sim.checkValveState === "BACKFLOW_SURGE"
      ? `Backflow ${sim.backflowLps.toFixed(0)} L/s`
      : sim.checkValveState === "OPEN_FORWARD"
        ? "Check valve open"
        : "Check valve sealed";

  const powerTone =
    sim.powerSource === "GRID"
      ? "ok"
      : sim.powerSource === "OFFLINE"
        ? "danger"
        : "warn";

  return (
    <div className="scada-stack">
      {/* KPI Telemetry Strip */}
      <section className="panel-section" aria-labelledby="telemetry-heading">
        <div className="section-title-row">
          <h3 id="telemetry-heading">SCADA live telemetry</h3>
          <span
            className={`status-pill tone-${
              sim.trafficStatus === "FLOOD_DIVERT"
                ? "triggered"
                : sim.trafficStatus === "CAUTION"
                  ? "standby"
                  : "mitigated"
            }`}
          >
            {sim.trafficStatus === "FLOOD_DIVERT" ? (
              <AlertTriangle size={13} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={13} aria-hidden="true" />
            )}
            <span>
              {sim.trafficStatus === "FLOOD_DIVERT"
                ? "Road flooded"
                : sim.trafficStatus === "CAUTION"
                  ? "Road wet"
                  : "Road clear"}
            </span>
          </span>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">
              <Droplets size={13} aria-hidden="true" /> Wet well level
            </div>
            <div className="kpi-value tabular">{sim.wetWellLevelM.toFixed(2)} m</div>
            <div className="kpi-sub tabular">{sim.wetWellCapacityPct.toFixed(0)}% of 3.60 m</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              <Gauge size={13} aria-hidden="true" /> Road surface
            </div>
            <div className="kpi-value tabular">{sim.roadWaterDepthCm.toFixed(1)} cm</div>
            <div className="kpi-sub tabular">Inflow {sim.surfaceRunoffLps.toFixed(0)} L/s</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              <Activity size={13} aria-hidden="true" /> Discharge rate
            </div>
            <div className="kpi-value tabular">{sim.totalDischargeLps.toFixed(0)} L/s</div>
            <div className="kpi-sub tabular">Intake {sim.grateIntakeLps.toFixed(0)} L/s</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              <Zap size={13} aria-hidden="true" /> Energy saved
            </div>
            <div className="kpi-value tabular">{sim.energySavedPct.toFixed(0)}%</div>
            <div className="kpi-sub tabular">{sim.energyConsumedKwh.toFixed(3)} kWh used</div>
          </div>
        </div>

        {/* PLC + Power + Check Valve Status Row */}
        <div className="status-badges-row">
          <span className={`status-badge tone-${powerTone}`}>
            <BatteryCharging size={13} aria-hidden="true" />
            <span>
              {sim.powerSource === "ATS_TRANSFERRING"
                ? `ATS (${sim.atsTransferRemainingSec.toFixed(1)}s)`
                : sim.powerSource === "BACKUP_GENERATOR"
                  ? "Backup gen online"
                  : sim.powerSource === "OFFLINE"
                    ? "Power offline"
                    : "Utility grid OK"}
            </span>
          </span>

          <span className={`status-badge tone-${valveTone}`}>
            <ShieldAlert size={13} aria-hidden="true" />
            <span>{valveLabel}</span>
          </span>
        </div>

        {/* Synchronized 2D Wet-Well Schematic */}
        <ScadaCrossSectionSvg
          sim={sim}
          selectedSubsystem={selectedSubsystem}
          onSelectSubsystem={onSelectSubsystem}
        />

        {/* Sequential Pump Array */}
        <div className="pump-cards-grid" aria-label="Submersible pump status">
          {sim.pumps.map((pump) => {
            const tone =
              pump.state === "RUNNING"
                ? "ok"
                : pump.state === "FAULT"
                  ? "danger"
                  : "neutral";
            return (
              <div key={pump.id} className={`pump-card tone-${tone}`}>
                <div className="pump-card-top">
                  <span className="pump-name">P{pump.id} · {pump.role}</span>
                  <Power size={13} aria-hidden="true" />
                </div>
                <div className="pump-state">{getPumpStateLabel(pump.state)}</div>
                <div className="pump-flow tabular">{pump.flowLps} L/s</div>
              </div>
            );
          })}
        </div>

        {/* Sparkline History */}
        <TelemetrySparklineSvg history={sim.history} />
      </section>

      {/* Subsystem Inspector */}
      <SubsystemInspector
        sim={sim}
        selectedSubsystem={selectedSubsystem}
        onSelectSubsystem={onSelectSubsystem}
      />

      {/* Municipal SCADA Event Feed */}
      <section className="panel-section" aria-labelledby="alerts-heading">
        <div className="section-title-row">
          <h3 id="alerts-heading">Municipal SCADA log</h3>
          <span className="mono-badge tabular">{sim.alerts.length} events</span>
        </div>

        <ul className="alert-feed" aria-live="polite" aria-relevant="additions">
          {sim.alerts.slice(0, 6).map((alert) => (
            <li key={alert.id} className={`alert-item sev-${alert.severity}`}>
              <span className="alert-icon" aria-hidden="true">
                {alert.severity === "critical" ? (
                  <AlertTriangle size={14} />
                ) : alert.severity === "warning" ? (
                  <ShieldAlert size={14} />
                ) : alert.severity === "resolved" ? (
                  <CheckCircle2 size={14} />
                ) : (
                  <Info size={14} />
                )}
              </span>
              <div className="alert-body">
                <div className="alert-meta">
                  <span className="alert-source">{alert.source}</span>
                  <span className="alert-time tabular">T+{alert.simTimeSec.toFixed(0)}s</span>
                </div>
                <p className="alert-msg">{alert.message}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
