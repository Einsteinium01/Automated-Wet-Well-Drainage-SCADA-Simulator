# UAE SmartDrain Twin — Automated Stormwater & SCADA Simulation

Interactive 3D Digital Twin, Hydraulic Physics Engine, and SCADA Telemetry Simulator modeling an automated wet-well stormwater drainage system for UAE urban corridors.

---

## Overview

Urbanization across the UAE has expanded arterial roads and impermeable paved surfaces that limit natural infiltration and amplify surface runoff during intense cloudbursts. **UAE SmartDrain Twin** demonstrates how automated level sensing, PLC-controlled sequential pumping, non-return check valves, ATS emergency backup power, and municipal SCADA monitoring prevent road water-logging—comparing an automated station directly against a legacy passive gravity drain.

### Key Capabilities

1. **3D Twin & SCADA Workspace**
   - Interactive Three.js cutaway of a low-lying UAE highway underpass and underground wet well (`Split cutaway`, `Underground mech`, and `Corridor overview` camera views, plus `Soil X-Ray` and clickable 3D subsystem pins).
   - Live hydraulic physics (`surfaceRunoffLps`, `grateIntakeLps`, `wetWellLevelM`, `roadWaterDepthCm`, `totalDischargeLps`, and `energySavedPct`).
   - Synchronized 2D wet-well cross-section SVG, pump status cards (`P1 Lead`, `P2 Lag`, `P3 Peak`), hydro-level trend chart, subsystem inspector, and real-time SCADA event log.
   - Instant **Automated PLC** vs. **Legacy Passive** comparison and contingency testing:
     - **UAE Weather Presets:** Light coastal rain (`24 mm/hr`), Dubai Airport (`144 mm/24h` peak), Al Ain Cloudburst (`254 mm/<24h` peak).
     - **Fault & Resilience Toggles:** Storm grid blackout (ATS `2.5 s` generator changeover), Lead Pump P1 thermal trip (automatic failover), non-return valve bypass, high downstream trunk pressure, grate debris blockage, and ultrasonic probe drift (2-out-of-3 sensor voting).
2. **Guided 7-Stage Demo**
   - Narrated presentation walkthrough with automatic 3D camera choreography covering the 16 April 2024 flooding baseline and all 7 automated drainage mechanism steps.
3. **Problem, Solution & Architecture**
   - Interactive Fishbone root-cause diagnostics (`6` categories), Field-to-SCADA control loop SVG diagram, live Problem-vs-Solution status matrix, and UAE stakeholder impact cards with one-click simulation triggers.

---

## Step-by-Step Setup Guide

### Prerequisites

- **Node.js** `>= 20` (tested with Node `v24.13.0` and npm `11.21.0`)
- **Git**
- A modern browser with **WebGL** enabled (Chrome, Edge, Firefox, or Safari)

### 1. Clone the repository

```bash
git clone https://github.com/Einsteinium01/Automated-Wet-Well-Drainage-SCADA-Simulator
cd Automated-Wet-Well-Drainage-SCADA-Simulator
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the local development server

```bash
npm run dev
```

Open the local URL printed in the terminal (by default `http://localhost:5173`) in your browser.

### 4. Run tests and linter (optional verification)

```bash
# Run unit and UI integration tests (Vitest)
npm test

# Run ESLint + React Compiler / Rules of React checks
npm run lint
```

### 5. Build and preview for production

```bash
# Typecheck with TypeScript and create the production bundle in dist/
npm run build

# Serve the production build locally
npm run preview
```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server with hot module replacement |
| `npm run build` | Run `tsc -b` typecheck and build production assets to `dist/` |
| `npm run preview` | Preview the production `dist/` build locally |
| `npm test` | Run Vitest test suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run lint` | Lint `src/` and `tests/` with ESLint |

---

## Project Structure

```text
drainageSystem/
├── index.html                  # App shell & theme initialization
├── package.json                # Scripts and dependencies
├── vite.config.ts              # Vite + React Compiler config
├── vitest.config.ts            # Vitest jsdom test config
├── DESIGN.md                   # Design tokens, typography & a11y spec
├── reference/                  # Initial problem/solution diagrams & notes
│   ├── example.html
│   ├── problem.jpeg
│   ├── solution.jpeg
│   ├── solutions (1).jpeg      # Mechanism cross-section
│   ├── solutions (2).jpeg      # Beneficiaries
│   ├── solutions (3).jpeg      # Problem vs. solution matrix
│   ├── solutions (4).jpeg      # UAE 16 April 2024 rainfall context
│   └── working.txt             # 7-step working mechanism
├── src/
│   ├── App.tsx                 # Main workspace shell & tab navigation
│   ├── main.tsx                # React 19 entry point
│   ├── simulation/
│   │   ├── hydraulicEngine.ts  # Runoff, wet well, PLC staging & fault physics
│   │   ├── scenarios.ts        # UAE storm presets, walkthrough & reference data
│   │   ├── simulationStore.ts  # External store for 60fps 3D + UI sync
│   │   └── types.ts            # Simulation & subsystem TypeScript types
│   ├── three/
│   │   ├── DrainageSceneCanvas.tsx  # WebGL renderer, OrbitControls & raycasting
│   │   ├── buildDrainageWorld.ts    # 3D underpass, wet well, pumps, valve & rain
│   │   └── scenePalette.ts          # 3D material color palette
│   ├── components/
│   │   ├── ControlsSidebar.tsx
│   │   ├── EngineeringReferenceView.tsx
│   │   ├── ScadaCrossSectionSvg.tsx
│   │   ├── ScadaTelemetryPane.tsx
│   │   ├── SubsystemInspector.tsx
│   │   ├── TelemetrySparklineSvg.tsx
│   │   └── WalkthroughPanel.tsx
│   └── styles/
│       ├── tokens.css          # Dark/light semantic CSS tokens
│       └── app.css             # Responsive layout & component styles
└── tests/
    ├── setup.ts
    ├── hydraulicEngine.test.ts # Hydraulic & PLC invariant tests
    └── app.test.tsx            # UI, keyboard nav & preset integration tests
```

---

## Tech Stack

- **UI & State:** React 19, TypeScript, React Compiler (`babel-plugin-react-compiler`), `lucide-react`
- **3D Rendering:** Three.js (`WebGLRenderer`, `OrbitControls`, `PCFSoftShadowMap`, `ACESFilmicToneMapping`)
- **Build & Quality:** Vite 8, ESLint 9 (`eslint-plugin-react-hooks`), Vitest, React Testing Library
