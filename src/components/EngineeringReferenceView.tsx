import { useState } from "react";
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  CloudRain,
  AlertTriangle,
  Play,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  BENEFICIARIES,
  FISHBONE_CATEGORIES,
  PROBLEM_SOLUTION_ROWS,
} from "../simulation/scenarios";
import type { SimulationState, SubsystemId } from "../simulation/types";

interface EngineeringReferenceViewProps {
  sim: SimulationState;
  onLaunchPresetInTwin: (presetId: string) => void;
  onInspectSubsystemInTwin: (subsystemId: SubsystemId) => void;
}

export function EngineeringReferenceView({
  sim,
  onLaunchPresetInTwin,
  onInspectSubsystemInTwin,
}: EngineeringReferenceViewProps) {
  const [selectedFishboneId, setSelectedFishboneId] = useState<string>(FISHBONE_CATEGORIES[0].id);
  const activeFishbone =
    FISHBONE_CATEGORIES.find((f) => f.id === selectedFishboneId) ?? FISHBONE_CATEGORIES[0];

  return (
    <div className="reference-view">
      {/* Section 1: UAE Relevance & April 2024 Benchmark */}
      <section className="ref-section" aria-labelledby="uae-context-heading">
        <div className="ref-section-header">
          <div>
            <span className="mono-badge">Relevance &amp; importance · UAE context</span>
            <h2 id="uae-context-heading">16 April 2024 unprecedented rainfall benchmark</h2>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onLaunchPresetInTwin("al-ain-april-2024")}
          >
            <Play size={15} aria-hidden="true" />
            <span>Simulate Al Ain 254 mm in 3D Twin</span>
          </button>
        </div>

        <div className="benchmark-grid">
          <div className="benchmark-prose">
            <p>
              Rapid UAE urbanization has expanded high-speed arterial roads, buildings, and
              impermeable paved surfaces that restrict natural soil infiltration and multiply
              surface runoff during intense downpours.
            </p>
            <p>
              On <strong>16 April 2024</strong>, the UAE recorded its heaviest rainfall in 75 years,
              overwhelming passive gravity drains and causing severe road water-logging and transit disruptions.
            </p>
          </div>

          <div className="stat-callouts">
            <div className="stat-card">
              <div className="stat-figure tabular">254 mm</div>
              <div className="stat-caption">Recorded in Al Ain in under 24 hours</div>
              <button
                type="button"
                className="btn-secondary-sm"
                onClick={() => onLaunchPresetInTwin("al-ain-april-2024")}
              >
                Test 254 mm surge
              </button>
            </div>
            <div className="stat-card">
              <div className="stat-figure tabular">144 mm</div>
              <div className="stat-caption">Recorded at Dubai International Airport</div>
              <button
                type="button"
                className="btn-secondary-sm"
                onClick={() => onLaunchPresetInTwin("dubai-april-2024")}
              >
                Test 144 mm surge
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Interactive Fishbone Root-Cause Analysis */}
      <section className="ref-section" aria-labelledby="fishbone-heading">
        <div className="ref-section-header">
          <div>
            <span className="mono-badge">Root-cause analysis</span>
            <h2 id="fishbone-heading">Water-logging fishbone diagnostics</h2>
          </div>
        </div>

        <div className="fishbone-layout">
          <div className="fishbone-svg-wrap">
            <svg
              viewBox="0 0 760 300"
              className="fishbone-svg"
              role="img"
              aria-label="Fishbone diagram of six water-logging cause categories"
            >
              {/* Spine */}
              <line x1="145" y1="150" x2="700" y2="150" stroke="var(--accent-primary)" strokeWidth="4" />
              <polygon points="700,136 742,150 700,164" fill="var(--accent-primary)" />
              {/* Fish Head: Problem */}
              <rect x="14" y="106" width="132" height="88" rx="12" fill="var(--status-danger-bg)" stroke="var(--status-danger-border)" strokeWidth="2" />
              <text x="80" y="145" textAnchor="middle" fill="var(--status-danger-fg)" fontSize="14" fontWeight="700">
                WATER
              </text>
              <text x="80" y="166" textAnchor="middle" fill="var(--status-danger-fg)" fontSize="14" fontWeight="700">
                LOGGING
              </text>

              {FISHBONE_CATEGORIES.map((cat, idx) => {
                const isTop = idx < 3;
                const colIdx = idx % 3;
                const spineX = 250 + colIdx * 185;
                const boxX = spineX - 88;
                const boxY = isTop ? 14 : 210;
                const lineY2 = isTop ? 92 : 210;
                const selected = cat.id === activeFishbone.id;

                return (
                  <g
                    key={cat.id}
                    className="svg-clickable"
                    onClick={() => setSelectedFishboneId(cat.id)}
                  >
                    <line
                      x1={spineX}
                      y1="150"
                      x2={spineX - 24}
                      y2={lineY2}
                      stroke={selected ? "var(--accent-primary)" : "var(--border-strong)"}
                      strokeWidth={selected ? "3" : "2"}
                    />
                    <rect
                      x={boxX}
                      y={boxY}
                      width="170"
                      height="76"
                      rx="8"
                      fill={selected ? "var(--accent-subtle-bg)" : "var(--surface-3)"}
                      stroke={selected ? "var(--accent-primary)" : "var(--border-subtle)"}
                      strokeWidth={selected ? "2" : "1.5"}
                    />
                    <text
                      x={boxX + 12}
                      y={boxY + 24}
                      fill={selected ? "var(--accent-primary)" : "var(--text-primary)"}
                      fontSize="11.5"
                      fontWeight="700"
                    >
                      {cat.number}. {cat.title}
                    </text>
                    {cat.causes.slice(0, 2).map((c, ci) => (
                      <text
                        key={c}
                        x={boxX + 12}
                        y={boxY + 44 + ci * 16}
                        fill="var(--text-secondary)"
                        fontSize="10"
                      >
                        • {c}
                      </text>
                    ))}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="fishbone-detail-card">
            <div className="fishbone-tabs" role="tablist" aria-label="Fishbone cause categories">
              {FISHBONE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={cat.id === activeFishbone.id}
                  className={`subsystem-chip ${cat.id === activeFishbone.id ? "is-active" : ""}`}
                  onClick={() => setSelectedFishboneId(cat.id)}
                >
                  {cat.number}. {cat.title}
                </button>
              ))}
            </div>

            <h3>
              {activeFishbone.number}. {activeFishbone.title}
            </h3>
            <ul className="cause-list">
              {activeFishbone.causes.map((cause) => (
                <li key={cause}>{cause}</li>
              ))}
            </ul>
            <div className="mitigation-box">
              <strong>Automated mitigation:</strong> {activeFishbone.automatedMitigation}
            </div>
            {activeFishbone.testPresetId ? (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onLaunchPresetInTwin(activeFishbone.testPresetId!)}
              >
                <CloudRain size={15} aria-hidden="true" />
                <span>Load scenario in 3D Twin</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Section 3: SCADA System Architecture SVG Diagram */}
      <section className="ref-section" aria-labelledby="arch-heading">
        <div className="ref-section-header">
          <div>
            <span className="mono-badge">Automation &amp; IoT architecture</span>
            <h2 id="arch-heading">Field-to-SCADA control loop</h2>
          </div>
        </div>

        <div className="arch-diagram-card">
          <svg
            viewBox="0 0 980 340"
            className="arch-svg"
            role="img"
            aria-label="System architecture showing field sensors, PLC controller, ATS backup power, pump station, non-return valve, and municipal SCADA server"
          >
            <defs>
              <pattern id="arch-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M 32 0 L 0 0 0 32" fill="none" stroke="var(--border-subtle)" strokeWidth="0.6" opacity="0.55" />
              </pattern>
              <marker id="arch-arrow" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto">
                <polygon points="0 0, 9 3, 0 6" fill="var(--text-secondary)" />
              </marker>
            </defs>

            <rect width="980" height="340" fill="var(--surface-1)" />
            <rect width="980" height="340" fill="url(#arch-grid)" />

            {/* Region boundaries */}
            <rect x="20" y="20" width="230" height="236" rx="10" fill="none" stroke="var(--accent-primary)" strokeDasharray="6 4" strokeWidth="1.2" opacity="0.6" />
            <text x="34" y="40" fill="var(--accent-primary)" fontSize="10" fontFamily="var(--font-mono)">FIELD &amp; WET WELL LAYER</text>

            <rect x="290" y="20" width="380" height="236" rx="10" fill="none" stroke="var(--status-warn-fg)" strokeDasharray="6 4" strokeWidth="1.2" opacity="0.6" />
            <text x="304" y="40" fill="var(--status-warn-fg)" fontSize="10" fontFamily="var(--font-mono)">ROADSIDE CONTROL &amp; ACTUATION</text>

            <rect x="710" y="20" width="250" height="236" rx="10" fill="none" stroke="var(--status-ok-fg)" strokeDasharray="6 4" strokeWidth="1.2" opacity="0.6" />
            <text x="724" y="40" fill="var(--status-ok-fg)" fontSize="10" fontFamily="var(--font-mono)">MUNICIPAL SCADA &amp; DISCHARGE</text>

            {/* Connection arrows (drawn before node boxes) */}
            <line x1="230" y1="95" x2="310" y2="95" stroke="var(--text-secondary)" strokeWidth="1.8" markerEnd="url(#arch-arrow)" />
            <line x1="230" y1="190" x2="310" y2="190" stroke="var(--text-secondary)" strokeWidth="1.8" markerEnd="url(#arch-arrow)" />
            <line x1="405" y1="126" x2="405" y2="158" stroke="var(--text-secondary)" strokeWidth="1.8" markerEnd="url(#arch-arrow)" />
            <line x1="560" y1="190" x2="560" y2="126" stroke="var(--text-secondary)" strokeWidth="1.8" markerEnd="url(#arch-arrow)" />
            <line x1="495" y1="95" x2="725" y2="95" stroke="var(--text-secondary)" strokeWidth="1.8" markerEnd="url(#arch-arrow)" />
            <line x1="650" y1="190" x2="725" y2="190" stroke="var(--text-secondary)" strokeWidth="1.8" markerEnd="url(#arch-arrow)" />

            {/* Nodes with opaque backing rects */}
            {[
              { id: "level-sensor" as SubsystemId, x: 40, y: 62, w: 190, h: 64, title: "Level Sensor Array", sub: "Ultrasonic + Radar + Pressure", stroke: "var(--accent-primary)", bg: "var(--accent-subtle-bg)" },
              { id: "drain-inlet" as SubsystemId, x: 40, y: 158, w: 190, h: 64, title: "Drain Grates & Well", sub: "Runoff capture + clog probe", stroke: "var(--accent-primary)", bg: "var(--accent-subtle-bg)" },
              { id: "plc-controller" as SubsystemId, x: 310, y: 62, w: 185, h: 64, title: "PLC Controller", sub: "2oo3 vote + threshold staging", stroke: "var(--status-warn-fg)", bg: "var(--status-warn-bg)" },
              { id: "pump-station" as SubsystemId, x: 310, y: 158, w: 185, h: 64, title: "Pumps P1 / P2 / P3", sub: "Sequential 95+95+110 L/s", stroke: "var(--status-ok-fg)", bg: "var(--status-ok-bg)" },
              { id: "backup-power" as SubsystemId, x: 515, y: 62, w: 138, h: 64, title: "ATS + UPS", sub: "2.5s storm backup", stroke: "var(--status-warn-fg)", bg: "var(--status-warn-bg)" },
              { id: "non-return-valve" as SubsystemId, x: 515, y: 158, w: 138, h: 64, title: "Check Valve", sub: "Blocks reverse surge", stroke: "var(--status-info-fg)", bg: "var(--status-info-bg)" },
              { id: "plc-controller" as SubsystemId, x: 728, y: 62, w: 214, h: 64, title: "Municipal SCADA", sub: "24/7 alarms, VMS & crew alerts", stroke: "var(--status-ok-fg)", bg: "var(--status-ok-bg)" },
              { id: "discharge-network" as SubsystemId, x: 728, y: 158, w: 214, h: 64, title: "Retention & Network", sub: "Safe discharge outlet", stroke: "var(--accent-primary)", bg: "var(--accent-subtle-bg)" },
            ].map((n, idx) => (
              <g
                key={`${n.id}-${idx}`}
                className="svg-clickable"
                onClick={() => onInspectSubsystemInTwin(n.id)}
              >
                <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="6" fill="var(--surface-1)" />
                <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="6" fill={n.bg} stroke={n.stroke} strokeWidth="1.5" />
                <text x={n.x + n.w / 2} y={n.y + 27} textAnchor="middle" fill="var(--text-primary)" fontSize="12" fontWeight="700">
                  {n.title}
                </text>
                <text x={n.x + n.w / 2} y={n.y + 46} textAnchor="middle" fill="var(--text-secondary)" fontSize="9.5" fontFamily="var(--font-mono)">
                  {n.sub}
                </text>
              </g>
            ))}

            {/* Legend strictly outside boundary boxes (y >= 280) */}
            <g transform="translate(24, 286)">
              <rect x="0" y="0" width="932" height="36" rx="6" fill="var(--surface-2)" stroke="var(--border-subtle)" />
              <circle cx="24" cy="18" r="5" fill="var(--accent-primary)" />
              <text x="36" y="22" fill="var(--text-secondary)" fontSize="11">Hydrology &amp; Sensing</text>
              <circle cx="205" cy="18" r="5" fill="var(--status-warn-fg)" />
              <text x="217" y="22" fill="var(--text-secondary)" fontSize="11">PLC &amp; ATS Continuity</text>
              <circle cx="385" cy="18" r="5" fill="var(--status-ok-fg)" />
              <text x="397" y="22" fill="var(--text-secondary)" fontSize="11">Active Pumping &amp; SCADA</text>
              <text x="914" y="22" textAnchor="end" fill="var(--text-muted)" fontSize="10.5" fontFamily="var(--font-mono)">
                Click any component to inspect in 3D Twin
              </text>
            </g>
          </svg>
        </div>
      </section>

      {/* Section 4: Problem -> Proposed Solution Live Matrix */}
      <section className="ref-section" aria-labelledby="matrix-heading">
        <div className="ref-section-header">
          <div>
            <span className="mono-badge">Comparative engineering matrix</span>
            <h2 id="matrix-heading">Existing problem vs. proposed solution</h2>
          </div>
        </div>

        <div className="matrix-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Existing problem</th>
                <th>Proposed solution</th>
                <th>Live Twin state</th>
                <th className="col-action">Inspect</th>
              </tr>
            </thead>
            <tbody>
              {PROBLEM_SOLUTION_ROWS.map((row) => {
                const live = row.activeWhen(sim);
                return (
                  <tr key={row.id}>
                    <td>{row.existingProblem}</td>
                    <td className="solution-cell">{row.proposedSolution}</td>
                    <td>
                      <span className={`status-pill tone-${live.status}`}>
                        {live.status === "triggered" ? (
                          <AlertTriangle size={13} aria-hidden="true" />
                        ) : live.status === "mitigated" ? (
                          <CheckCircle2 size={13} aria-hidden="true" />
                        ) : (
                          <Activity size={13} aria-hidden="true" />
                        )}
                        <span>{live.label}</span>
                      </span>
                    </td>
                    <td className="col-action">
                      <button
                        type="button"
                        className="btn-ghost-sm"
                        onClick={() => onInspectSubsystemInTwin(row.subsystemId)}
                      >
                        <span>3D view</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 5: Beneficiaries */}
      <section className="ref-section" aria-labelledby="beneficiaries-heading">
        <div className="ref-section-header">
          <div>
            <span className="mono-badge">Stakeholder impact</span>
            <h2 id="beneficiaries-heading">Who benefits across the UAE</h2>
          </div>
        </div>

        <div className="beneficiaries-grid">
          {BENEFICIARIES.map((b) => (
            <article key={b.id} className="beneficiary-card">
              <div className="ben-head">
                {b.id === "ben-municipal" || b.id === "ben-airports" ? (
                  <Building2 size={16} aria-hidden="true" />
                ) : b.id === "ben-emergency" ? (
                  <ShieldCheck size={16} aria-hidden="true" />
                ) : (
                  <Users size={16} aria-hidden="true" />
                )}
                <h3>{b.group}</h3>
              </div>
              <p>{b.benefit}</p>
              <div className="ben-metric">{b.metricTie}</div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
