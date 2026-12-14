import type {
  BeneficiaryItem,
  FishboneCategory,
  ProblemSolutionRow,
  SimulationControls,
  SubsystemId,
  SubsystemSpec,
  WalkthroughStage,
  WeatherPreset,
} from "./types";

export const DEFAULT_CONTROLS: SimulationControls = {
  mode: "automated",
  rainfallMmHr: 32,
  grateClogPct: 5,
  gridPowerOnline: true,
  pump1Fault: false,
  checkValveStuckOpen: false,
  sensorDriftFault: false,
  downstreamHeadHigh: false,
  imperviousnessPct: 92,
  timeScale: 2,
};

export const WEATHER_PRESETS: WeatherPreset[] = [
  {
    id: "coastal-shower",
    label: "Light coastal rain",
    subtitle: "24 mm/hr · Routine seasonal inflow",
    badge: "NORMAL",
    controls: {
      mode: "automated",
      rainfallMmHr: 24,
      grateClogPct: 5,
      gridPowerOnline: true,
      pump1Fault: false,
      checkValveStuckOpen: false,
      sensorDriftFault: false,
      downstreamHeadHigh: false,
    },
  },
  {
    id: "dubai-april-2024",
    label: "Dubai Airport · 16 Apr 2024",
    subtitle: "144 mm/24h cloudburst peak surge (78 mm/hr)",
    badge: "144 MM",
    controls: {
      mode: "automated",
      rainfallMmHr: 78,
      grateClogPct: 12,
      gridPowerOnline: true,
      pump1Fault: false,
      checkValveStuckOpen: false,
      sensorDriftFault: false,
      downstreamHeadHigh: true,
    },
  },
  {
    id: "al-ain-april-2024",
    label: "Al Ain Cloudburst · 16 Apr 2024",
    subtitle: "254 mm/<24h extreme downpour (118 mm/hr peak)",
    badge: "254 MM",
    controls: {
      mode: "automated",
      rainfallMmHr: 118,
      grateClogPct: 15,
      gridPowerOnline: true,
      pump1Fault: false,
      checkValveStuckOpen: false,
      sensorDriftFault: false,
      downstreamHeadHigh: true,
    },
  },
  {
    id: "storm-grid-outage",
    label: "Cloudburst + Grid Blackout",
    subtitle: "95 mm/hr + ATS emergency backup generator test",
    badge: "ATS BACKUP",
    controls: {
      mode: "automated",
      rainfallMmHr: 95,
      grateClogPct: 10,
      gridPowerOnline: false,
      pump1Fault: false,
      checkValveStuckOpen: false,
      sensorDriftFault: false,
      downstreamHeadHigh: true,
    },
  },
  {
    id: "debris-and-pump-fault",
    label: "Debris Clog + Pump 1 Trip",
    subtitle: "58% blocked grate + sequential failover to Lag pump",
    badge: "MAINTENANCE",
    controls: {
      mode: "automated",
      rainfallMmHr: 68,
      grateClogPct: 58,
      gridPowerOnline: true,
      pump1Fault: true,
      checkValveStuckOpen: false,
      sensorDriftFault: false,
      downstreamHeadHigh: false,
    },
  },
  {
    id: "legacy-failure",
    label: "Legacy Passive Drain (No PLC)",
    subtitle: "Unmonitored gravity culvert during 16 Apr 2024 surge",
    badge: "BASELINE RISK",
    controls: {
      mode: "legacy",
      rainfallMmHr: 98,
      grateClogPct: 35,
      gridPowerOnline: true,
      pump1Fault: false,
      checkValveStuckOpen: true,
      sensorDriftFault: false,
      downstreamHeadHigh: true,
    },
  },
];

export const WALKTHROUGH_STAGES: WalkthroughStage[] = [
  {
    id: "stage-problem",
    stepNumber: 1,
    title: "The UAE water-logging problem (16 April 2024)",
    mechanismTag: "Context · Legacy baseline",
    summary:
      "Rapid urbanization creates vast impermeable asphalt and concrete surfaces. When 144 mm hit Dubai Airport and 254 mm hit Al Ain in under 24 hours, passive gravity drains surcharged and flooded low-lying road corridors.",
    engineeringBenefit:
      "Demonstrates why passive drainage without level sensing, active pumping, and backflow sealing stalls commuters and emergency vehicles.",
    cameraPreset: "split",
    focusSubsystem: "drain-inlet",
    applyControls: {
      mode: "legacy",
      rainfallMmHr: 105,
      grateClogPct: 30,
      gridPowerOnline: true,
      pump1Fault: false,
      checkValveStuckOpen: true,
      downstreamHeadHigh: true,
    },
    presetLevelM: 3.35,
    presetRoadCm: 24,
    durationSec: 8,
  },
  {
    id: "stage-collection",
    stepNumber: 2,
    title: "1. Rainwater collection into wet wells",
    mechanismTag: "Mechanism step 1",
    summary:
      "Runoff from roads, roofs, and paved arteries enters curb grates and grated inlets, channeling stormwater down into reinforced underground collection chambers (wet wells).",
    engineeringBenefit:
      "Differential flow telemetry flags sand and debris buildup at grates before surface pooling escalates.",
    cameraPreset: "split",
    focusSubsystem: "drain-inlet",
    applyControls: {
      mode: "automated",
      rainfallMmHr: 42,
      grateClogPct: 8,
      gridPowerOnline: true,
      pump1Fault: false,
      checkValveStuckOpen: false,
      downstreamHeadHigh: false,
    },
    presetLevelM: 0.72,
    presetRoadCm: 1.2,
    durationSec: 7,
  },
  {
    id: "stage-detection",
    stepNumber: 3,
    title: "2. Continuous water-level detection",
    mechanismTag: "Mechanism step 2",
    summary:
      "Ultrasonic, radar, and submerged hydrostatic pressure transducers continuously sample the wet-well water surface every second without requiring human site patrols.",
    engineeringBenefit:
      "Triple-sensor voting eliminates blind spots and triggers an immediate maintenance alert if a transducer drifts.",
    cameraPreset: "underground",
    focusSubsystem: "level-sensor",
    applyControls: {
      mode: "automated",
      rainfallMmHr: 56,
      grateClogPct: 8,
      gridPowerOnline: true,
      pump1Fault: false,
      checkValveStuckOpen: false,
      downstreamHeadHigh: false,
    },
    presetLevelM: 1.18,
    presetRoadCm: 0.5,
    durationSec: 7,
  },
  {
    id: "stage-plc",
    stepNumber: 4,
    title: "3 & 4. PLC decision-making & sequential pump activation",
    mechanismTag: "Mechanism steps 3–4",
    summary:
      "The PLC compares level telemetry against calibrated thresholds. Lead Pump 1 starts at 1.25 m; as intense downpours push levels higher, Lag Pump 2 (2.05 m) and Peak Pump 3 (2.70 m) engage sequentially.",
    engineeringBenefit:
      "Replaces delayed manual dispatch with sub-second response and scales pumping power dynamically to storm intensity.",
    cameraPreset: "underground",
    focusSubsystem: "plc-controller",
    applyControls: {
      mode: "automated",
      rainfallMmHr: 112,
      grateClogPct: 10,
      gridPowerOnline: true,
      pump1Fault: false,
      checkValveStuckOpen: false,
      downstreamHeadHigh: true,
    },
    presetLevelM: 2.35,
    presetRoadCm: 0.8,
    durationSec: 8,
  },
  {
    id: "stage-discharge-valve",
    stepNumber: 5,
    title: "5. Pressurized discharge & non-return backflow protection",
    mechanismTag: "Mechanism step 5 + resilience",
    summary:
      "Excess stormwater is pumped through pressurized underground mains toward retention ponds and trunk networks. Non-return check valves prevent downstream floodwater from surging backwards, while ATS backup power covers storm grid blackouts.",
    engineeringBenefit:
      "Prevents reverse flooding under high tailwater pressure and preserves full drainage during utility outages.",
    cameraPreset: "underground",
    focusSubsystem: "non-return-valve",
    applyControls: {
      mode: "automated",
      rainfallMmHr: 88,
      grateClogPct: 10,
      gridPowerOnline: false,
      pump1Fault: false,
      checkValveStuckOpen: false,
      downstreamHeadHigh: true,
    },
    presetLevelM: 1.85,
    presetRoadCm: 0.4,
    durationSec: 8,
  },
  {
    id: "stage-shutdown",
    stepNumber: 6,
    title: "6. Automatic safe-level shutdown",
    mechanismTag: "Mechanism step 6",
    summary:
      "As rainfall subsides and chamber level drops to the 0.55 m low-water stop threshold, the PLC automatically shuts down the pumps, conserving electricity and protecting impellers from dry-running damage.",
    engineeringBenefit:
      "Demand-based operation avoids continuous idle power burn and extends submersible pump service life.",
    cameraPreset: "underground",
    focusSubsystem: "pump-station",
    applyControls: {
      mode: "automated",
      rainfallMmHr: 8,
      grateClogPct: 5,
      gridPowerOnline: true,
      pump1Fault: false,
      checkValveStuckOpen: false,
      downstreamHeadHigh: false,
    },
    presetLevelM: 0.68,
    presetRoadCm: 0,
    durationSec: 7,
  },
  {
    id: "stage-scada",
    stepNumber: 7,
    title: "7. Central SCADA monitoring & urban corridor protection",
    mechanismTag: "Mechanism step 7 · Outcomes",
    summary:
      "Municipal control rooms track real-time wet-well levels, pump health, energy savings, and maintenance alerts across the city—keeping arterial roads, airports, and ambulance routes passable.",
    engineeringBenefit:
      "Protects homeowners, motorists, businesses, emergency responders, and critical UAE transit infrastructure.",
    cameraPreset: "aerial",
    focusSubsystem: "discharge-network",
    applyControls: {
      mode: "automated",
      rainfallMmHr: 64,
      grateClogPct: 8,
      gridPowerOnline: true,
      pump1Fault: false,
      checkValveStuckOpen: false,
      downstreamHeadHigh: false,
    },
    presetLevelM: 1.32,
    presetRoadCm: 0.2,
    durationSec: 8,
  },
];

export const FISHBONE_CATEGORIES: FishboneCategory[] = [
  {
    id: "fb-drainage",
    number: 1,
    title: "Drainage System",
    causes: ["Insufficient drainage capacity", "Blocked drains", "Poor maintenance"],
    automatedMitigation:
      "Multi-stage submersible pumping (up to 300 L/s) expands effective throughput while inlet flow variance flags blockages.",
    testPresetId: "debris-and-pump-fault",
  },
  {
    id: "fb-weather",
    number: 2,
    title: "Rainfall & Weather",
    causes: ["Intense rainfall", "Sudden downpours", "Long rain duration"],
    automatedMitigation:
      "PLC sequentially brings Lead, Lag, and Peak pumps online within seconds of sudden cloudburst inflow surges.",
    testPresetId: "al-ain-april-2024",
  },
  {
    id: "fb-urban",
    number: 3,
    title: "Urban Planning",
    causes: ["Rapid urbanisation", "More concrete surfaces", "Poor land planning"],
    automatedMitigation:
      "High-runoff impermeable catchments are buffered in underground wet wells and transferred rapidly to off-site retention basins.",
    testPresetId: "dubai-april-2024",
  },
  {
    id: "fb-infra",
    number: 4,
    title: "Infrastructure",
    causes: ["Road design issues", "Low-lying areas", "Limited drainage networks"],
    automatedMitigation:
      "Pressurized pump discharge overcomes flat gradients and elevates stormwater from low underpasses to trunk lines; check valves block backflow.",
    testPresetId: "legacy-failure",
  },
  {
    id: "fb-maintenance",
    number: 5,
    title: "Maintenance",
    causes: ["Delayed drain cleaning", "Debris accumulation", "Inadequate upkeep"],
    automatedMitigation:
      "24/7 SCADA alerts notify maintenance crews immediately when grate clogging or pump electrical faults occur.",
    testPresetId: "debris-and-pump-fault",
  },
  {
    id: "fb-emergency",
    number: 6,
    title: "Emergency Response",
    causes: ["Delayed water removal", "Traffic disruption", "Insufficient warnings"],
    automatedMitigation:
      "Immediate automatic pumping prevents road pooling while real-time SCADA thresholds trigger roadside VMS warnings and dispatch.",
    testPresetId: "storm-grid-outage",
  },
];

export const PROBLEM_SOLUTION_ROWS: ProblemSolutionRow[] = [
  {
    id: "ps-delay",
    existingProblem: "Delayed response to flooding",
    proposedSolution: "Immediate automatic pump activation",
    subsystemId: "plc-controller",
    activeWhen: (s) =>
      s.controls.mode === "legacy"
        ? { status: "triggered", label: "Manual delay active" }
        : s.pumps.some((p) => p.state === "RUNNING")
          ? { status: "mitigated", label: "Auto-triggered < 1s" }
          : { status: "standby", label: "Armed at 1.25 m" },
  },
  {
    id: "ps-roads",
    existingProblem: "Water accumulation on roads",
    proposedSolution: "Continuous removal of excess rainwater",
    subsystemId: "drain-inlet",
    activeWhen: (s) =>
      s.roadWaterDepthCm >= 10
        ? { status: "triggered", label: `${s.roadWaterDepthCm.toFixed(1)} cm pooling` }
        : { status: "mitigated", label: `${s.roadWaterDepthCm.toFixed(1)} cm surface` },
  },
  {
    id: "ps-supervision",
    existingProblem: "Limited human supervision",
    proposedSolution: "Automated 24/7 monitoring",
    subsystemId: "level-sensor",
    activeWhen: (s) =>
      s.controls.mode === "legacy"
        ? { status: "triggered", label: "No telemetry" }
        : { status: "mitigated", label: `${s.sensors.confidencePct}% sensor vote` },
  },
  {
    id: "ps-intensity",
    existingProblem: "Sudden increase in rainfall intensity",
    proposedSolution: "Sequential activation of additional pumps",
    subsystemId: "pump-station",
    activeWhen: (s) => {
      const activeCount = s.pumps.filter((p) => p.state === "RUNNING").length;
      if (s.controls.mode === "legacy") return { status: "triggered", label: "No active pumps" };
      if (activeCount >= 2) return { status: "mitigated", label: `${activeCount} pumps staged` };
      if (activeCount === 1) return { status: "mitigated", label: "Lead active, Lag armed" };
      return { status: "standby", label: "3-stage cascade ready" };
    },
  },
  {
    id: "ps-power",
    existingProblem: "Power failure during storms",
    proposedSolution: "Emergency backup power",
    subsystemId: "backup-power",
    activeWhen: (s) => {
      if (s.controls.mode === "legacy") return { status: "triggered", label: "Unbacked gravity" };
      if (s.powerSource === "BACKUP_GENERATOR") return { status: "mitigated", label: "Generator online" };
      if (s.powerSource === "ATS_TRANSFERRING") return { status: "standby", label: "ATS switching" };
      return { status: "standby", label: "Grid + ATS standby" };
    },
  },
  {
    id: "ps-energy",
    existingProblem: "Unnecessary energy consumption",
    proposedSolution: "Demand-based pump operation",
    subsystemId: "pump-station",
    activeWhen: (s) =>
      s.controls.mode === "legacy"
        ? { status: "standby", label: "N/A (no pumps)" }
        : { status: "mitigated", label: `${s.energySavedPct.toFixed(0)}% energy saved` },
  },
  {
    id: "ps-maintenance",
    existingProblem: "Undetected equipment failures",
    proposedSolution: "Real-time maintenance alerts",
    subsystemId: "plc-controller",
    activeWhen: (s) =>
      s.maintenanceRequired
        ? { status: "mitigated", label: "SCADA alert dispatched" }
        : { status: "standby", label: "All diagnostics nominal" },
  },
  {
    id: "ps-backflow",
    existingProblem: "Floodwater flowing backwards",
    proposedSolution: "Installation of non-return valves",
    subsystemId: "non-return-valve",
    activeWhen: (s) =>
      s.checkValveState === "BACKFLOW_SURGE"
        ? { status: "triggered", label: `${s.backflowLps.toFixed(0)} L/s reverse flow` }
        : s.checkValveState === "SEALED_CLOSED"
          ? { status: "mitigated", label: "Sealed against head" }
          : { status: "mitigated", label: "Forward check open" },
  },
];

export const BENEFICIARIES: BeneficiaryItem[] = [
  {
    id: "ben-residents",
    group: "Residents & homeowners",
    benefit: "Reduces neighborhood water-logging, basement ingress, and residential property damage.",
    metricTie: "Wet well buffered below 3.15 m surcharge limit",
  },
  {
    id: "ben-motorists",
    group: "Motorists & commuters",
    benefit: "Prevents hazardous standing water on low-lying roads, reducing hydroplaning accidents and gridlock.",
    metricTie: "Underpass road surface kept passable (< 5 cm)",
  },
  {
    id: "ben-municipal",
    group: "Municipal authorities",
    benefit: "Delivers 24/7 citywide drainage visibility, automated dispatch, and audit trails.",
    metricTie: "Central SCADA alerts + fault localization",
  },
  {
    id: "ben-business",
    group: "Businesses & commercial zones",
    benefit: "Minimizes downtime, logistics delays, and inventory damage during severe storm events.",
    metricTie: "Continuous arterial throughput during 254 mm storms",
  },
  {
    id: "ben-emergency",
    group: "Emergency services",
    benefit: "Keeps critical underpasses clear for ambulances, civil defense, and police units.",
    metricTie: "VMS corridor status & zero flood blockages",
  },
  {
    id: "ben-airports",
    group: "Airports & transport hubs",
    benefit: "Prevents apron, access-tunnel, and transit disruption caused by sudden stormwater accumulation.",
    metricTie: "300 L/s peak discharge + ATS power continuity",
  },
];

export const SUBSYSTEM_SPECS: Record<SubsystemId, SubsystemSpec> = {
  "drain-inlet": {
    id: "drain-inlet",
    name: "Curb & Grate Drain Inlet",
    shortLabel: "Drain inlet",
    role: "Captures surface runoff from impermeable asphalt roadways into the wet-well shaft.",
    hardwareSpec: "Heavy-duty ductile iron storm grates (EN 124 D400), 260 L/s clean intake capacity, differential blockage probe.",
    workingPrinciple: "Guides road runoff away from the traffic depression while trapping coarse litter before the wet well.",
    failureMitigation: "When sand/debris reduces intake efficiency below 55%, SCADA triggers an immediate vacuum-cleaning alert.",
  },
  "level-sensor": {
    id: "level-sensor",
    name: "Multi-Sensor Level Array",
    shortLabel: "Level sensors",
    role: "Measures wet-well water depth continuously with zero physical float jamming.",
    hardwareSpec: "Non-contact ultrasonic (0–5 m, ±2 mm) + 80 GHz radar + submerged hydrostatic pressure transducer.",
    workingPrinciple: "2-out-of-3 sensor voting validates chamber level against PLC thresholds every simulation cycle.",
    failureMitigation: "If one sensor drifts or fouls, the PLC isolates the outlier and notifies maintenance teams.",
  },
  "plc-controller": {
    id: "plc-controller",
    name: "PLC Automation Cabinet",
    shortLabel: "PLC controller",
    role: "Executes real-time threshold comparison, pump sequencing, dry-run protection, and SCADA telemetry.",
    hardwareSpec: "IP66 roadside industrial PLC with redundant 24V DC UPS and fiber/LTE SCADA gateway.",
    workingPrinciple: "Stages Pump 1 (1.25 m), Pump 2 (2.05 m), Pump 3 (2.70 m), and cuts off cleanly at 0.55 m.",
    failureMitigation: "Auto-promotes healthy standby pumps within 1 second if a primary motor trips.",
  },
  "pump-station": {
    id: "pump-station",
    name: "Submersible Multi-Pump Array",
    shortLabel: "Pump array",
    role: "Elevates accumulated stormwater out of low-lying chambers under high discharge head.",
    hardwareSpec: "3x vortex-impeller submersible pumps (95 + 95 + 110 L/s = 300 L/s combined, 58 kW peak).",
    workingPrinciple: "Lead-lag-peak staging matches pumping power to live rainfall intensity instead of running flat-out.",
    failureMitigation: "Auto-shutdown at 0.55 m eliminates cavitation/dry-running and saves electrical energy.",
  },
  "non-return-valve": {
    id: "non-return-valve",
    name: "Non-Return (Check) Valve Manifold",
    shortLabel: "Check valve",
    role: "Ensures strictly one-way stormwater transfer into the municipal discharge main.",
    hardwareSpec: "Resilient-seated swing check valves with counterweight closure & position limit switch.",
    workingPrinciple: "Opens smoothly under forward pump pressure and seats tightly when pumps stop or downstream head spikes.",
    failureMitigation: "Stops reverse floodwater surge from re-entering the underground wet well during high trunk pressure.",
  },
  "discharge-network": {
    id: "discharge-network",
    name: "Pressurized Discharge & Retention Basin",
    shortLabel: "Discharge outlet",
    role: "Carries pumped stormwater safely to retention reservoirs or approved coastal/stormwater trunks.",
    hardwareSpec: "DN500 HDPE/ductile pressurized rising main with electromagnetic flow meter & retention reservoir.",
    workingPrinciple: "Isolates highway underpasses from gravity bottlenecks by delivering pressurized outflow.",
    failureMitigation: "Flow meter compares expected pump curve against actual L/s to detect pipe obstructions.",
  },
  "backup-power": {
    id: "backup-power",
    name: "ATS & Emergency Backup Power",
    shortLabel: "Backup power",
    role: "Maintains uninterrupted pumping and monitoring during storm-induced utility blackouts.",
    hardwareSpec: "Automatic Transfer Switch (2.5 s changeover) + enclosed standby diesel/BESS power pack + PLC UPS.",
    workingPrinciple: "UPS keeps PLC/sensors alive continuously while ATS shifts pump busbars to standby generation.",
    failureMitigation: "Eliminates storm-time pump paralysis when grid substations trip.",
  },
};
