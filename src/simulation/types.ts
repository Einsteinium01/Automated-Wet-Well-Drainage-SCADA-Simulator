export type DrainSystemMode = "automated" | "legacy";

export type CameraPreset = "split" | "underground" | "aerial";

export type PowerSource = "GRID" | "ATS_TRANSFERRING" | "BACKUP_GENERATOR" | "OFFLINE";

export type CheckValveState = "OPEN_FORWARD" | "SEALED_CLOSED" | "BACKFLOW_SURGE";

export type PumpRole = "LEAD" | "LAG" | "PEAK";

export type PumpRunState = "RUNNING" | "STANDBY" | "FAULT" | "NO_POWER";

export type SubsystemId =
  | "drain-inlet"
  | "level-sensor"
  | "plc-controller"
  | "pump-station"
  | "non-return-valve"
  | "discharge-network"
  | "backup-power";

export interface PumpStatus {
  id: 1 | 2 | 3;
  name: string;
  role: PumpRole;
  state: PumpRunState;
  flowLps: number;
  maxFlowLps: number;
  powerKw: number;
  faulted: boolean;
  runtimeSec: number;
}

export interface SensorReadings {
  ultrasonicM: number;
  radarM: number;
  pressureM: number;
  votedLevelM: number;
  sensorFaulted: boolean;
  confidencePct: number;
}

export type AlertSeverity = "info" | "warning" | "critical" | "resolved";

export interface ScadaAlert {
  id: string;
  simTimeSec: number;
  severity: AlertSeverity;
  source: string;
  message: string;
}

export interface SimulationControls {
  mode: DrainSystemMode;
  rainfallMmHr: number;
  grateClogPct: number;
  gridPowerOnline: boolean;
  pump1Fault: boolean;
  checkValveStuckOpen: boolean;
  sensorDriftFault: boolean;
  downstreamHeadHigh: boolean;
  imperviousnessPct: number;
  timeScale: 1 | 2 | 4;
}

export interface SimulationState {
  simTimeSec: number;
  controls: SimulationControls;

  // Hydraulic state
  wetWellLevelM: number;
  wetWellCapacityPct: number;
  roadWaterDepthCm: number;
  surfaceRunoffLps: number;
  grateIntakeLps: number;
  totalDischargeLps: number;
  backflowLps: number;
  retentionPondPct: number;

  // Automation & SCADA state
  plcStateLabel: string;
  powerSource: PowerSource;
  atsTransferRemainingSec: number;
  checkValveState: CheckValveState;
  sensors: SensorReadings;
  pumps: [PumpStatus, PumpStatus, PumpStatus];

  // Operational metrics & alerts
  energyConsumedKwh: number;
  continuousBaselineKwh: number;
  energySavedPct: number;
  maintenanceRequired: boolean;
  trafficStatus: "CLEAR" | "CAUTION" | "FLOOD_DIVERT";
  alerts: ScadaAlert[];

  // Historical trace for sparkline/telemetry chart (last 90 samples)
  history: Array<{
    t: number;
    levelM: number;
    roadCm: number;
    inflowLps: number;
    outflowLps: number;
  }>;
}

export interface WeatherPreset {
  id: string;
  label: string;
  subtitle: string;
  badge: string;
  controls: Partial<SimulationControls>;
}

export interface WalkthroughStage {
  id: string;
  stepNumber: number;
  title: string;
  mechanismTag: string;
  summary: string;
  engineeringBenefit: string;
  cameraPreset: CameraPreset;
  focusSubsystem: SubsystemId;
  applyControls: Partial<SimulationControls>;
  presetLevelM?: number;
  presetRoadCm?: number;
  durationSec: number;
}

export interface FishboneCategory {
  id: string;
  number: number;
  title: string;
  causes: string[];
  automatedMitigation: string;
  testPresetId?: string;
}

export interface ProblemSolutionRow {
  id: string;
  existingProblem: string;
  proposedSolution: string;
  subsystemId: SubsystemId;
  activeWhen: (state: SimulationState) => { status: "mitigated" | "triggered" | "standby"; label: string };
}

export interface BeneficiaryItem {
  id: string;
  group: string;
  benefit: string;
  metricTie: string;
}

export interface SubsystemSpec {
  id: SubsystemId;
  name: string;
  shortLabel: string;
  role: string;
  hardwareSpec: string;
  workingPrinciple: string;
  failureMitigation: string;
}
