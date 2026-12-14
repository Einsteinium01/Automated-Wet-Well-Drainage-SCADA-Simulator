# UAE SmartDrain Twin — Automated Stormwater & SCADA Simulation

Interactive 3D Digital Twin, Hydraulic Physics Engine, and SCADA Telemetry Simulator modeling an automated wet-well stormwater drainage system for UAE urban corridors.

## Domain Grounding

Built directly from the project problem/solution artifacts in `reference/`:
- **Problem & Root Causes (`reference/problem.jpeg`):** Six root-cause categories driving urban water-logging—insufficient drainage capacity, blocked drains, intense rainfall/sudden downpours, rapid urbanization/impermeable concrete surfaces, low-lying road design, delayed maintenance, and emergency response delays.
- **UAE Relevance (`reference/solutions (4).jpeg`):** Models the **16 April 2024** cloudburst benchmark (**254 mm** in Al Ain in under 24 hours; **144 mm** at Dubai International Airport) on high-runoff impermeable urban arteries.
- **Automated Working Mechanism (`reference/working.txt`, `reference/solution.jpeg`, `reference/solutions (1).jpeg`, `reference/solutions (3).jpeg`):**
  1. Rainwater collection via grated underpass inlets into underground wet wells.
  2. Continuous ultrasonic, radar, and pressure water-level detection with 2-out-of-3 redundant voting.
  3. PLC threshold comparison (`0.55 m` stop, `1.25 m` Lead Pump 1, `2.05 m` Lag Pump 2, `2.70 m` Peak Pump 3, `3.15 m` Critical Alarm).
  4. Sequential multi-pump activation + automatic failover on pump trip.
  5. Pressurized discharge to retention reservoirs protected by non-return (check) valves and ATS standby backup power.
  6. Automatic low-level shutdown to conserve energy and prevent dry-running damage.
  7. Municipal SCADA monitoring, maintenance alerts, and traffic VMS coordination.
- **Stakeholder Impact (`reference/solutions (2).jpeg`):** Residents, motorists, municipal authorities, commercial districts, emergency services, and airports/transit hubs.

## Workspaces

1. **3D Twin & SCADA:** Real-time Three.js cutaway of a UAE highway underpass + underground wet well, synchronized 2D SCADA schematic, pump staging cards, telemetry trend graph, subsystem inspector, and storm/fault contingency controls (including instant comparison against a **Legacy Passive Drain**).
2. **Guided 7-Stage Demo:** Interactive narrated walkthrough with automatic 3D camera choreography covering the April 2024 problem and all 7 automated mechanism stages.
3. **Problem, Solution & Architecture:** Interactive Fishbone root-cause explorer, field-to-SCADA architecture diagram, live Problem-vs-Solution status matrix, and UAE stakeholder impact cards.

## Commands

```bash
npm install
npm run dev      # Start local Vite dev server
npm test         # Run Vitest unit & React integration tests
npm run lint     # Run ESLint + React Compiler / Rules of React checks
npm run build    # TypeScript check + production Vite bundle
```
