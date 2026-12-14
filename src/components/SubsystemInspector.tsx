import { Cpu, Gauge, ShieldAlert, Wrench } from "lucide-react";
import { SUBSYSTEM_SPECS } from "../simulation/scenarios";
import type { SimulationState, SubsystemId } from "../simulation/types";

interface SubsystemInspectorProps {
  sim: SimulationState;
  selectedSubsystem: SubsystemId | null;
  onSelectSubsystem: (id: SubsystemId) => void;
}

const SUBSYSTEM_ORDER: SubsystemId[] = [
  "drain-inlet",
  "level-sensor",
  "plc-controller",
  "pump-station",
  "non-return-valve",
  "discharge-network",
  "backup-power",
];

function formatLiveReading(id: SubsystemId, sim: SimulationState): string {
  switch (id) {
    case "drain-inlet":
      return `Intake ${sim.grateIntakeLps.toFixed(0)} L/s · Clog ${Math.round(sim.controls.grateClogPct)}%`;
    case "level-sensor":
      return sim.controls.mode === "legacy"
        ? "Offline (Legacy passive drain)"
        : `Voted ${sim.sensors.votedLevelM.toFixed(2)} m (${sim.sensors.confidencePct}% confidence)`;
    case "plc-controller":
      return sim.plcStateLabel;
    case "pump-station": {
      const running = sim.pumps.filter((p) => p.state === "RUNNING").length;
      return `${running}/3 active · ${sim.totalDischargeLps.toFixed(0)} L/s`;
    }
    case "non-return-valve":
      return sim.checkValveState === "BACKFLOW_SURGE"
        ? `Backflow ${sim.backflowLps.toFixed(0)} L/s`
        : sim.checkValveState === "OPEN_FORWARD"
          ? "Open forward flow"
          : "Sealed against reverse head";
    case "discharge-network":
      return `Basin fill ${sim.retentionPondPct.toFixed(0)}% · Outflow ${sim.totalDischargeLps.toFixed(0)} L/s`;
    case "backup-power":
      return sim.powerSource === "ATS_TRANSFERRING"
        ? `ATS transfer (${sim.atsTransferRemainingSec.toFixed(1)}s)`
        : sim.powerSource;
  }
}

export function SubsystemInspector({
  sim,
  selectedSubsystem,
  onSelectSubsystem,
}: SubsystemInspectorProps) {
  const activeId: SubsystemId = selectedSubsystem ?? "plc-controller";
  const spec = SUBSYSTEM_SPECS[activeId];

  return (
    <section className="inspector-card" aria-labelledby="subsystem-inspector-heading">
      <div className="inspector-header">
        <div className="inspector-title-row">
          <Cpu size={16} aria-hidden="true" />
          <h3 id="subsystem-inspector-heading">Subsystem inspector</h3>
        </div>
        <span className="mono-badge">{spec.shortLabel}</span>
      </div>

      <div className="subsystem-chip-list" role="group" aria-label="Select drainage subsystem to inspect">
        {SUBSYSTEM_ORDER.map((id) => {
          const item = SUBSYSTEM_SPECS[id];
          const active = id === activeId;
          return (
            <button
              key={id}
              type="button"
              className={`subsystem-chip ${active ? "is-active" : ""}`}
              onClick={() => onSelectSubsystem(id)}
              aria-pressed={active}
            >
              {item.shortLabel}
            </button>
          );
        })}
      </div>

      <div className="inspector-detail">
        <div className="inspector-name">{spec.name}</div>
        <div className="inspector-live-pill">
          <Gauge size={14} aria-hidden="true" />
          <span className="tabular">{formatLiveReading(activeId, sim)}</span>
        </div>

        <dl className="inspector-dl">
          <div>
            <dt>Role</dt>
            <dd>{spec.role}</dd>
          </div>
          <div>
            <dt>Hardware</dt>
            <dd>{spec.hardwareSpec}</dd>
          </div>
          <div>
            <dt>
              <Wrench size={13} aria-hidden="true" /> Working principle
            </dt>
            <dd>{spec.workingPrinciple}</dd>
          </div>
          <div>
            <dt>
              <ShieldAlert size={13} aria-hidden="true" /> Fault mitigation
            </dt>
            <dd>{spec.failureMitigation}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
