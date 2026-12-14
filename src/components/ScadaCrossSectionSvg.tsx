import { PLC_THRESHOLDS, WET_WELL_HEIGHT_M } from "../simulation/hydraulicEngine";
import type { SimulationState, SubsystemId } from "../simulation/types";

interface ScadaCrossSectionSvgProps {
  sim: SimulationState;
  selectedSubsystem: SubsystemId | null;
  onSelectSubsystem: (id: SubsystemId) => void;
}

export function ScadaCrossSectionSvg({
  sim,
  selectedSubsystem,
  onSelectSubsystem,
}: ScadaCrossSectionSvgProps) {
  const chamberTopY = 58;
  const chamberBottomY = 208;
  const chamberHeightPx = chamberBottomY - chamberTopY;

  const levelToY = (m: number) =>
    chamberBottomY - (Math.max(0, Math.min(WET_WELL_HEIGHT_M, m)) / WET_WELL_HEIGHT_M) * chamberHeightPx;

  const waterY = levelToY(sim.wetWellLevelM);
  const roadWaterPx = Math.min(18, (sim.roadWaterDepthCm / 35) * 18);

  const thresholds = [
    { label: "CRIT 3.15m", m: PLC_THRESHOLDS.CRITICAL_ALARM_M, tone: "var(--status-danger-fg)" },
    { label: "P3 2.70m", m: PLC_THRESHOLDS.PUMP3_START_M, tone: "var(--status-warn-fg)" },
    { label: "P2 2.05m", m: PLC_THRESHOLDS.PUMP2_START_M, tone: "var(--status-warn-fg)" },
    { label: "P1 1.25m", m: PLC_THRESHOLDS.PUMP1_START_M, tone: "var(--accent-primary)" },
    { label: "STOP 0.55m", m: PLC_THRESHOLDS.STOP_SAFE_M, tone: "var(--status-ok-fg)" },
  ];

  const valveColor =
    sim.checkValveState === "BACKFLOW_SURGE"
      ? "var(--status-danger-fg)"
      : sim.checkValveState === "OPEN_FORWARD"
        ? "var(--status-ok-fg)"
        : "var(--text-muted)";

  return (
    <div className="scada-schematic-wrap">
      <svg
        viewBox="0 0 360 232"
        className="scada-schematic-svg"
        role="img"
        aria-label={`Wet well cross section at ${sim.wetWellLevelM.toFixed(2)} meters, road surface water ${sim.roadWaterDepthCm.toFixed(1)} centimeters`}
      >
        {/* Sky / Surface Band */}
        <rect x="0" y="0" width="360" height="44" fill="var(--surface-1)" />
        {/* Road Asphalt Deck */}
        <rect x="0" y="42" width="360" height="10" fill="var(--border-strong)" />
        {/* Dynamic Road Flood Water */}
        {sim.roadWaterDepthCm > 0.2 ? (
          <rect
            x="24"
            y={42 - roadWaterPx}
            width="210"
            height={roadWaterPx}
            fill="var(--accent-primary)"
            opacity="0.55"
          />
        ) : null}

        {/* Underground Soil Background */}
        <rect x="0" y="52" width="360" height="180" fill="var(--surface-2)" />

        {/* Drain Inlet Grate & Chute */}
        <g
          className="svg-clickable"
          onClick={() => onSelectSubsystem("drain-inlet")}
          aria-label="Drain inlet"
        >
          <rect
            x="64"
            y="40"
            width="44"
            height="18"
            rx="2"
            fill="var(--surface-3)"
            stroke={selectedSubsystem === "drain-inlet" ? "var(--accent-primary)" : "var(--border-strong)"}
            strokeWidth="1.5"
          />
          {sim.controls.grateClogPct > 10 ? (
            <rect
              x="66"
              y="38"
              width={(40 * Math.min(100, sim.controls.grateClogPct)) / 100}
              height="5"
              fill="var(--status-warn-fg)"
            />
          ) : null}
          {sim.grateIntakeLps > 3 ? (
            <rect x="78" y="58" width="16" height={Math.max(8, waterY - 58)} fill="var(--accent-primary)" opacity="0.45" />
          ) : null}
        </g>

        {/* Wet Well Chamber Box */}
        <rect
          x="44"
          y={chamberTopY}
          width="168"
          height={chamberHeightPx}
          rx="4"
          fill="var(--surface-1)"
          stroke="var(--border-strong)"
          strokeWidth="2"
        />

        {/* Water Column Inside Chamber */}
        <rect
          x="46"
          y={waterY}
          width="164"
          height={Math.max(2, chamberBottomY - waterY)}
          fill="var(--accent-primary)"
          opacity="0.32"
        />
        <line
          x1="46"
          y1={waterY}
          x2="210"
          y2={waterY}
          stroke="var(--accent-primary)"
          strokeWidth="2"
        />

        {/* Threshold Markers */}
        {thresholds.map((t) => {
          const y = levelToY(t.m);
          return (
            <g key={t.label}>
              <line
                x1="46"
                y1={y}
                x2="210"
                y2={y}
                stroke={t.tone}
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.75"
              />
              <text
                x="10"
                y={y + 3}
                fill={t.tone}
                fontSize="7.5"
                fontFamily="var(--font-mono)"
              >
                {t.label.split(" ")[1]}
              </text>
            </g>
          );
        })}

        {/* Ultrasonic/Radar Level Sensor */}
        <g className="svg-clickable" onClick={() => onSelectSubsystem("level-sensor")}>
          <rect
            x="114"
            y={chamberTopY + 3}
            width="28"
            height="10"
            rx="2"
            fill={sim.sensors.sensorFaulted ? "var(--status-warn-fg)" : "var(--accent-primary)"}
          />
          {sim.controls.mode === "automated" ? (
            <polygon
              points={`128,${chamberTopY + 13} 102,${waterY} 154,${waterY}`}
              fill={sim.sensors.sensorFaulted ? "var(--status-warn-fg)" : "var(--accent-primary)"}
              opacity="0.16"
            />
          ) : null}
        </g>

        {/* Submersible Pumps P1, P2, P3 */}
        <g className="svg-clickable" onClick={() => onSelectSubsystem("pump-station")}>
          {sim.pumps.map((pump, i) => {
            const px = 64 + i * 50;
            const py = chamberBottomY - 24;
            const fill =
              pump.state === "RUNNING"
                ? "var(--status-ok-fg)"
                : pump.state === "FAULT"
                  ? "var(--status-danger-fg)"
                  : "var(--text-muted)";
            return (
              <g key={pump.id}>
                <line x1={px + 11} y1={py} x2={px + 11} y2="122" stroke="var(--border-strong)" strokeWidth="3" />
                <rect x={px} y={py} width="22" height="18" rx="3" fill="var(--surface-3)" stroke={fill} strokeWidth="1.5" />
                <text
                  x={px + 11}
                  y={py + 12}
                  textAnchor="middle"
                  fill={fill}
                  fontSize="8"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  P{pump.id}
                </text>
              </g>
            );
          })}
          {/* Manifold Collector */}
          <line x1="75" y1="122" x2="245" y2="122" stroke="var(--border-strong)" strokeWidth="5" />
        </g>

        {/* Non-Return Check Valve */}
        <g className="svg-clickable" onClick={() => onSelectSubsystem("non-return-valve")}>
          <rect
            x="238"
            y="112"
            width="28"
            height="20"
            rx="3"
            fill="var(--surface-3)"
            stroke={valveColor}
            strokeWidth="1.8"
          />
          <polygon
            points={
              sim.checkValveState === "BACKFLOW_SURGE"
                ? "258,116 246,122 258,128"
                : "246,116 258,122 246,128"
            }
            fill={valveColor}
          />
          <text x="252" y="143" textAnchor="middle" fill={valveColor} fontSize="8" fontFamily="var(--font-mono)">
            NRV
          </text>
        </g>

        {/* Discharge Main & Retention Basin */}
        <g className="svg-clickable" onClick={() => onSelectSubsystem("discharge-network")}>
          <polyline
            points="266,122 296,122 296,95 316,95"
            fill="none"
            stroke={
              sim.backflowLps > 0
                ? "var(--status-danger-fg)"
                : sim.totalDischargeLps > 0
                  ? "var(--accent-primary)"
                  : "var(--border-strong)"
            }
            strokeWidth="4"
          />
          <rect
            x="308"
            y="95"
            width="42"
            height="42"
            rx="3"
            fill="var(--surface-1)"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
          />
          <rect
            x="310"
            y={135 - (sim.retentionPondPct / 100) * 34}
            width="38"
            height={(sim.retentionPondPct / 100) * 34}
            fill="var(--accent-primary)"
            opacity="0.45"
          />
          <text x="329" y="150" textAnchor="middle" fill="var(--text-secondary)" fontSize="8" fontFamily="var(--font-mono)">
            BASIN
          </text>
        </g>

        {/* PLC Cabinet Above Ground */}
        <g className="svg-clickable" onClick={() => onSelectSubsystem("plc-controller")}>
          <rect
            x="248"
            y="14"
            width="44"
            height="28"
            rx="3"
            fill="var(--surface-3)"
            stroke={selectedSubsystem === "plc-controller" ? "var(--accent-primary)" : "var(--border-strong)"}
            strokeWidth="1.5"
          />
          <text x="270" y="31" textAnchor="middle" fill="var(--text-primary)" fontSize="8.5" fontWeight="700" fontFamily="var(--font-mono)">
            PLC
          </text>
          <line x1="248" y1="28" x2="128" y2="28" stroke="var(--status-warn-fg)" strokeWidth="1" strokeDasharray="3 2" />
          <line x1="128" y1="28" x2="128" y2={chamberTopY + 3} stroke="var(--status-warn-fg)" strokeWidth="1" strokeDasharray="3 2" />
        </g>

        {/* Backup Power */}
        <g className="svg-clickable" onClick={() => onSelectSubsystem("backup-power")}>
          <rect
            x="300"
            y="16"
            width="48"
            height="26"
            rx="3"
            fill="var(--surface-3)"
            stroke={sim.powerSource === "BACKUP_GENERATOR" ? "var(--status-ok-fg)" : "var(--border-strong)"}
            strokeWidth="1.5"
          />
          <text x="324" y="32" textAnchor="middle" fill="var(--text-secondary)" fontSize="8" fontFamily="var(--font-mono)">
            ATS
          </text>
        </g>
      </svg>
    </div>
  );
}
