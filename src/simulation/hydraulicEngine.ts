import { DEFAULT_CONTROLS } from "./scenarios";
import type {
  CheckValveState,
  PowerSource,
  PumpRunState,
  PumpStatus,
  ScadaAlert,
  SimulationControls,
  SimulationState,
} from "./types";

export const WET_WELL_HEIGHT_M = 3.6;
export const WET_WELL_AREA_M2 = 2.8; // 10,080 L active local underpass wet well
export const WET_WELL_MAX_VOLUME_L = WET_WELL_HEIGHT_M * WET_WELL_AREA_M2 * 1000;

export const ROAD_CATCHMENT_AREA_M2 = 4500;
export const UNDERPASS_CONVERGENCE = 1.45;
export const ROAD_DEPRESSION_AREA_M2 = 55; // 1 cm standing water in underpass trough = 550 L
export const MAX_ROAD_DEPTH_CM = 48;

export const MAX_CLEAN_GRATE_LPS = 260;
export const LEGACY_GRAVITY_PIPE_LPS = 32;
export const BACKFLOW_SURGE_LPS = 42;
export const ATS_TRANSFER_DURATION_SEC = 2.5;
export const CONTINUOUS_BASELINE_KW = 58;

export const PLC_THRESHOLDS = {
  STOP_SAFE_M: 0.55,
  PUMP1_START_M: 1.25,
  PUMP2_START_M: 2.05,
  PUMP2_STOP_M: 1.05,
  PUMP3_START_M: 2.7,
  PUMP3_STOP_M: 1.65,
  CRITICAL_ALARM_M: 3.15,
  SURCHARGE_M: 3.45,
} as const;

const MAX_ALERTS = 16;
const MAX_HISTORY = 90;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function createInitialPumps(): [PumpStatus, PumpStatus, PumpStatus] {
  return [
    {
      id: 1,
      name: "Pump P1 (Lead)",
      role: "LEAD",
      state: "STANDBY",
      flowLps: 0,
      maxFlowLps: 95,
      powerKw: 18,
      faulted: false,
      runtimeSec: 0,
    },
    {
      id: 2,
      name: "Pump P2 (Lag)",
      role: "LAG",
      state: "STANDBY",
      flowLps: 0,
      maxFlowLps: 95,
      powerKw: 18,
      faulted: false,
      runtimeSec: 0,
    },
    {
      id: 3,
      name: "Pump P3 (Peak)",
      role: "PEAK",
      state: "STANDBY",
      flowLps: 0,
      maxFlowLps: 110,
      powerKw: 22,
      faulted: false,
      runtimeSec: 0,
    },
  ];
}

export function createInitialSimulationState(
  overrides?: Partial<SimulationControls>,
  initialLevelM = 0.42,
  initialRoadCm = 0,
): SimulationState {
  const controls: SimulationControls = { ...DEFAULT_CONTROLS, ...overrides };
  const clampedLevel = clamp(initialLevelM, 0.08, WET_WELL_HEIGHT_M);
  const clampedRoad = clamp(initialRoadCm, 0, MAX_ROAD_DEPTH_CM);

  const initialAlerts: ScadaAlert[] = [
    {
      id: "init-1",
      simTimeSec: 0,
      severity: "info",
      source: "SCADA",
      message: "Underpass drainage telemetry online. Ultrasonic, radar, and pressure sensors active.",
    },
  ];
  if (controls.grateClogPct >= 45) {
    initialAlerts.unshift({
      id: "init-clog",
      simTimeSec: 0,
      severity: "warning",
      source: "Drain Inlet",
      message: `Debris blockage at ${Math.round(controls.grateClogPct)}%. Maintenance crew dispatch queued.`,
    });
  }
  if (controls.pump1Fault) {
    initialAlerts.unshift({
      id: "init-pump1",
      simTimeSec: 0,
      severity: "critical",
      source: "Pump Diagnostics",
      message: "Pump P1 thermal overload trip. PLC promoted standby pump and alerted maintenance.",
    });
  }
  if (controls.sensorDriftFault) {
    initialAlerts.unshift({
      id: "init-sensor",
      simTimeSec: 0,
      severity: "warning",
      source: "Sensor Array",
      message: "Ultrasonic sensor deviation detected; 2oo3 voting holding accuracy via radar & pressure.",
    });
  }

  return {
    simTimeSec: 0,
    controls,
    wetWellLevelM: clampedLevel,
    wetWellCapacityPct: (clampedLevel / WET_WELL_HEIGHT_M) * 100,
    roadWaterDepthCm: clampedRoad,
    surfaceRunoffLps: 0,
    grateIntakeLps: 0,
    totalDischargeLps: 0,
    backflowLps: 0,
    retentionPondPct: 24,
    plcStateLabel: controls.mode === "automated" ? "MONITORING · STANDBY" : "LEGACY PASSIVE (NO PLC)",
    powerSource: controls.gridPowerOnline ? "GRID" : "ATS_TRANSFERRING",
    atsTransferRemainingSec: controls.gridPowerOnline ? 0 : ATS_TRANSFER_DURATION_SEC,
    checkValveState: "SEALED_CLOSED",
    sensors: {
      ultrasonicM: clampedLevel,
      radarM: clampedLevel,
      pressureM: clampedLevel,
      votedLevelM: clampedLevel,
      sensorFaulted: controls.sensorDriftFault,
      confidencePct: controls.sensorDriftFault ? 82 : 99,
    },
    pumps: createInitialPumps(),
    energyConsumedKwh: 0,
    continuousBaselineKwh: 0,
    energySavedPct: 100,
    maintenanceRequired: controls.grateClogPct >= 45 || controls.pump1Fault || controls.sensorDriftFault,
    trafficStatus: clampedRoad >= 12 ? "FLOOD_DIVERT" : clampedRoad >= 4 ? "CAUTION" : "CLEAR",
    alerts: initialAlerts,
    history: [
      {
        t: 0,
        levelM: clampedLevel,
        roadCm: clampedRoad,
        inflowLps: 0,
        outflowLps: 0,
      },
    ],
  };
}

function appendAlert(
  alerts: ScadaAlert[],
  nextAlert: Omit<ScadaAlert, "id">,
): ScadaAlert[] {
  const latestSame = alerts[0];
  if (
    latestSame &&
    latestSame.source === nextAlert.source &&
    latestSame.message === nextAlert.message &&
    nextAlert.simTimeSec - latestSame.simTimeSec < 12
  ) {
    return alerts;
  }
  const entry: ScadaAlert = {
    ...nextAlert,
    id: `${nextAlert.source}-${Math.round(nextAlert.simTimeSec * 10)}-${alerts.length}`,
  };
  return [entry, ...alerts].slice(0, MAX_ALERTS);
}

/**
 * Computes 2-out-of-3 redundant sensor voting. When sensorDriftFault is injected,
 * the ultrasonic probe drifts high (+0.95m), while radar & pressure agree so the
 * PLC votes cleanly and raises a sensor calibration maintenance alert.
 */
function computeSensors(
  trueLevelM: number,
  simTimeSec: number,
  sensorDriftFault: boolean,
  mode: "automated" | "legacy",
): SimulationState["sensors"] {
  if (mode === "legacy") {
    return {
      ultrasonicM: 0,
      radarM: 0,
      pressureM: 0,
      votedLevelM: 0,
      sensorFaulted: false,
      confidencePct: 0,
    };
  }

  const ripple = Math.sin(simTimeSec * 2.1) * 0.008;
  const radarM = clamp(trueLevelM + ripple * 0.6, 0, WET_WELL_HEIGHT_M);
  const pressureM = clamp(trueLevelM - ripple * 0.5, 0, WET_WELL_HEIGHT_M);
  const ultrasonicM = sensorDriftFault
    ? clamp(trueLevelM + 0.95, 0, WET_WELL_HEIGHT_M)
    : clamp(trueLevelM + ripple, 0, WET_WELL_HEIGHT_M);

  const sorted = [ultrasonicM, radarM, pressureM].sort((a, b) => a - b);
  const votedLevelM = sorted[1];

  return {
    ultrasonicM,
    radarM,
    pressureM,
    votedLevelM,
    sensorFaulted: sensorDriftFault,
    confidencePct: sensorDriftFault ? 84 : 99,
  };
}

export function stepSimulation(
  prev: SimulationState,
  rawDtSec: number,
  nextControlsOverride?: SimulationControls,
): SimulationState {
  const dtWall = clamp(rawDtSec, 0, 0.25);
  if (dtWall <= 0) return prev;

  const controls = nextControlsOverride ?? prev.controls;
  const dt = dtWall * controls.timeScale;
  const nextTime = prev.simTimeSec + dt;
  let alerts = prev.alerts;

  // 1. Power & ATS Emergency Backup State Machine
  let powerSource: PowerSource = prev.powerSource;
  let atsTransferRemainingSec = prev.atsTransferRemainingSec;

  if (controls.mode === "legacy") {
    powerSource = controls.gridPowerOnline ? "GRID" : "OFFLINE";
    atsTransferRemainingSec = 0;
  } else if (controls.gridPowerOnline) {
    if (prev.powerSource === "BACKUP_GENERATOR" || prev.powerSource === "ATS_TRANSFERRING") {
      alerts = appendAlert(alerts, {
        simTimeSec: nextTime,
        severity: "resolved",
        source: "ATS Power",
        message: "Utility grid restored. ATS returned pump busbar to primary power.",
      });
    }
    powerSource = "GRID";
    atsTransferRemainingSec = 0;
  } else {
    if (prev.powerSource === "GRID" || prev.powerSource === "OFFLINE") {
      powerSource = "ATS_TRANSFERRING";
      atsTransferRemainingSec = ATS_TRANSFER_DURATION_SEC;
      alerts = appendAlert(alerts, {
        simTimeSec: nextTime,
        severity: "warning",
        source: "ATS Power",
        message: "Grid failure detected. PLC kept live on UPS; ATS initiating standby generator.",
      });
    } else if (prev.powerSource === "ATS_TRANSFERRING") {
      atsTransferRemainingSec = Math.max(0, prev.atsTransferRemainingSec - dtWall);
      if (atsTransferRemainingSec === 0) {
        powerSource = "BACKUP_GENERATOR";
        alerts = appendAlert(alerts, {
          simTimeSec: nextTime,
          severity: "info",
          source: "ATS Power",
          message: "Emergency backup generator online. Automated pumping capacity restored.",
        });
      }
    }
  }

  const pumpsHavePower =
    controls.mode === "automated" &&
    (powerSource === "GRID" || powerSource === "BACKUP_GENERATOR");

  // 2. Rainwater Runoff & Grate Intake Hydraulics
  const imperviousFactor = clamp(controls.imperviousnessPct / 100, 0.25, 1.0);
  const surfaceRunoffLps =
    (controls.rainfallMmHr * ROAD_CATCHMENT_AREA_M2 * imperviousFactor * UNDERPASS_CONVERGENCE) /
    3600;

  const clogFactor = 1 - (clamp(controls.grateClogPct, 0, 95) / 100) * 0.86;
  const surchargeFactor =
    prev.wetWellLevelM >= PLC_THRESHOLDS.SURCHARGE_M
      ? clamp(
          1 - (prev.wetWellLevelM - PLC_THRESHOLDS.SURCHARGE_M) /
            (WET_WELL_HEIGHT_M - PLC_THRESHOLDS.SURCHARGE_M),
          0.08,
          1,
        )
      : 1;

  const effectiveGrateCapLps = MAX_CLEAN_GRATE_LPS * clogFactor * surchargeFactor;
  const currentRoadVolumeL = prev.roadWaterDepthCm * ROAD_DEPRESSION_AREA_M2 * 10; // 1 cm * 85 m2 = 850 L
  const supplyToGrateLps = surfaceRunoffLps + (currentRoadVolumeL > 0 ? Math.min(220, currentRoadVolumeL / Math.max(dt, 0.1)) : 0);
  const grateIntakeLps = Math.min(effectiveGrateCapLps, supplyToGrateLps);

  // 3. Sensor Readings (before PLC decision)
  const sensors = computeSensors(
    prev.wetWellLevelM,
    nextTime,
    controls.sensorDriftFault,
    controls.mode,
  );

  // 4. PLC Decision Engine & Sequential Pump Staging
  const nextPumps = prev.pumps.map((p) => ({ ...p })) as [PumpStatus, PumpStatus, PumpStatus];
  nextPumps[0].faulted = controls.pump1Fault;

  const level = sensors.votedLevelM;
  let plcStateLabel = "LEGACY PASSIVE (NO PLC)";

  if (controls.mode === "legacy") {
    for (const p of nextPumps) {
      p.state = "NO_POWER";
      p.flowLps = 0;
    }
  } else {
    // Desired sequential pump demand based on thresholds + hysteresis
    const prevRunning = [
      prev.pumps[0].state === "RUNNING",
      prev.pumps[1].state === "RUNNING",
      prev.pumps[2].state === "RUNNING",
    ];

    let demandCount = 0;
    const anyPrevRunning = prevRunning[0] || prevRunning[1] || prevRunning[2];

    if (level >= PLC_THRESHOLDS.PUMP3_START_M || (prevRunning[2] && level > PLC_THRESHOLDS.PUMP3_STOP_M)) {
      demandCount = 3;
    } else if (level >= PLC_THRESHOLDS.PUMP2_START_M || (prevRunning[1] && level > PLC_THRESHOLDS.PUMP2_STOP_M)) {
      demandCount = 2;
    } else if (level >= PLC_THRESHOLDS.PUMP1_START_M || (anyPrevRunning && level > PLC_THRESHOLDS.STOP_SAFE_M)) {
      demandCount = 1;
    } else {
      demandCount = 0;
    }

    if (!pumpsHavePower) {
      for (const p of nextPumps) {
        p.state = p.faulted ? "FAULT" : "NO_POWER";
        p.flowLps = 0;
      }
      plcStateLabel = "ATS TRANSFER · PUMPS PAUSED";
    } else {
      // Allocate demand across healthy pumps (so if P1 faults, P2 immediately promotes to cover Lead!)
      let remainingDemand = demandCount;
      for (const p of nextPumps) {
        if (p.faulted) {
          p.state = "FAULT";
          p.flowLps = 0;
          continue;
        }
        if (remainingDemand > 0) {
          p.state = "RUNNING";
          p.flowLps = p.maxFlowLps;
          p.runtimeSec += dt;
          remainingDemand -= 1;
        } else {
          p.state = "STANDBY";
          p.flowLps = 0;
        }
      }

      const activeCount = nextPumps.filter((p) => p.state === "RUNNING").length;
      const prevActiveCount = prev.pumps.filter((p) => p.state === "RUNNING").length;

      if (activeCount > prevActiveCount) {
        alerts = appendAlert(alerts, {
          simTimeSec: nextTime,
          severity: activeCount >= 2 ? "warning" : "info",
          source: "PLC Control",
          message:
            activeCount === 1
              ? `Level reached ${level.toFixed(2)} m. Lead pump activated automatically.`
              : `Surge detected (${level.toFixed(2)} m). Sequential staging brought ${activeCount} pumps online.`,
        });
      } else if (activeCount === 0 && prevActiveCount > 0 && level <= PLC_THRESHOLDS.STOP_SAFE_M + 0.05) {
        alerts = appendAlert(alerts, {
          simTimeSec: nextTime,
          severity: "resolved",
          source: "PLC Control",
          message: `Water returned to safe ${level.toFixed(2)} m threshold. Pumps auto-shutdown to save energy and prevent dry-run.`,
        });
      }

      if (level >= PLC_THRESHOLDS.CRITICAL_ALARM_M) {
        plcStateLabel = `HIGH WATER ALARM · ${activeCount} PUMPS`;
      } else if (activeCount === 3) {
        plcStateLabel = "PEAK STAGE 3 · ALL PUMPS";
      } else if (activeCount === 2) {
        plcStateLabel = "SURGE STAGE 2 · LEAD + LAG";
      } else if (activeCount === 1) {
        plcStateLabel = "ACTIVE STAGE 1 · PUMPING";
      } else {
        plcStateLabel = "SAFE LEVEL · AUTO SHUTDOWN";
      }
    }
  }

  // 5. Discharge, Non-Return Check Valve & Backflow Physics
  const pumpedOutflowLps = nextPumps.reduce((acc, p) => acc + p.flowLps, 0);
  const gravityOutflowLps =
    controls.mode === "legacy"
      ? (controls.downstreamHeadHigh ? 10 : LEGACY_GRAVITY_PIPE_LPS) * (prev.wetWellLevelM > 0.25 ? 1 : 0.2)
      : 0;

  let checkValveState: CheckValveState = "SEALED_CLOSED";
  let backflowLps = 0;

  if (controls.mode === "legacy") {
    if (controls.downstreamHeadHigh && controls.checkValveStuckOpen) {
      checkValveState = "BACKFLOW_SURGE";
      backflowLps = BACKFLOW_SURGE_LPS;
    } else if (gravityOutflowLps > 0) {
      checkValveState = "OPEN_FORWARD";
    }
  } else {
    if (pumpedOutflowLps > 0) {
      checkValveState = "OPEN_FORWARD";
    } else if (controls.downstreamHeadHigh && controls.checkValveStuckOpen) {
      checkValveState = "BACKFLOW_SURGE";
      backflowLps = BACKFLOW_SURGE_LPS;
      alerts = appendAlert(alerts, {
        simTimeSec: nextTime,
        severity: "critical",
        source: "Check Valve",
        message: "Non-return valve fault: reverse floodwater surging into wet well.",
      });
    } else {
      checkValveState = "SEALED_CLOSED";
    }
  }

  const totalDischargeLps = pumpedOutflowLps + gravityOutflowLps;

  // 6. Integrate Wet Well Volume & Surface Road Water
  const prevWellVolumeL = prev.wetWellLevelM * WET_WELL_AREA_M2 * 1000;
  const netWellFlowLps = grateIntakeLps + backflowLps - totalDischargeLps;
  let nextWellVolumeL = prevWellVolumeL + netWellFlowLps * dt;

  let overflowBackToRoadL = 0;
  if (nextWellVolumeL > WET_WELL_MAX_VOLUME_L) {
    overflowBackToRoadL = nextWellVolumeL - WET_WELL_MAX_VOLUME_L;
    nextWellVolumeL = WET_WELL_MAX_VOLUME_L;
  } else if (nextWellVolumeL < 0.08 * WET_WELL_AREA_M2 * 1000) {
    nextWellVolumeL = 0.08 * WET_WELL_AREA_M2 * 1000;
  }

  const nextLevelM = clamp(nextWellVolumeL / (WET_WELL_AREA_M2 * 1000), 0.08, WET_WELL_HEIGHT_M);

  const nextRoadVolumeL = clamp(
    currentRoadVolumeL + (surfaceRunoffLps - grateIntakeLps) * dt + overflowBackToRoadL,
    0,
    MAX_ROAD_DEPTH_CM * ROAD_DEPRESSION_AREA_M2 * 10,
  );
  const nextRoadCm = nextRoadVolumeL / (ROAD_DEPRESSION_AREA_M2 * 10);

  // Retention reservoir fill percentage (gentle bleed-off representing municipal trunk conveyance)
  const retentionNet = (totalDischargeLps - 28) * dt * 0.0022;
  const nextRetentionPct = clamp(prev.retentionPondPct + retentionNet, 12, 92);

  // 7. Maintenance & Fault Alerts
  if (controls.pump1Fault && !prev.controls.pump1Fault) {
    alerts = appendAlert(alerts, {
      simTimeSec: nextTime,
      severity: "critical",
      source: "Pump Diagnostics",
      message: "Pump P1 thermal overload trip. PLC promoted standby pump and alerted maintenance.",
    });
  }
  if (controls.sensorDriftFault && !prev.controls.sensorDriftFault) {
    alerts = appendAlert(alerts, {
      simTimeSec: nextTime,
      severity: "warning",
      source: "Sensor Array",
      message: "Ultrasonic sensor deviation detected; 2oo3 voting holding accuracy via radar & pressure.",
    });
  }
  if (controls.grateClogPct >= 45 && prev.controls.grateClogPct < 45) {
    alerts = appendAlert(alerts, {
      simTimeSec: nextTime,
      severity: "warning",
      source: "Drain Inlet",
      message: `Debris blockage at ${Math.round(controls.grateClogPct)}%. Maintenance crew dispatch queued.`,
    });
  }
  if (nextRoadCm >= 12 && prev.roadWaterDepthCm < 12) {
    alerts = appendAlert(alerts, {
      simTimeSec: nextTime,
      severity: "critical",
      source: "Traffic Safety",
      message: `Road water depth reached ${nextRoadCm.toFixed(1)} cm. Underpass VMS switched to FLOOD DIVERT.`,
    });
  } else if (nextRoadCm < 3 && prev.roadWaterDepthCm >= 4) {
    alerts = appendAlert(alerts, {
      simTimeSec: nextTime,
      severity: "resolved",
      source: "Traffic Safety",
      message: "Surface water cleared below 3 cm. Corridor reopened for emergency and commuter traffic.",
    });
  }

  // 8. Energy accounting
  const activePowerKw = nextPumps.reduce(
    (sum, p) => sum + (p.state === "RUNNING" ? p.powerKw : 0),
    0,
  );
  const nextEnergyKwh = prev.energyConsumedKwh + (activePowerKw * dt) / 3600;
  const nextBaselineKwh = prev.continuousBaselineKwh + (CONTINUOUS_BASELINE_KW * dt) / 3600;
  const energySavedPct =
    nextBaselineKwh > 0
      ? clamp((1 - nextEnergyKwh / nextBaselineKwh) * 100, 0, 100)
      : 100;

  const maintenanceRequired =
    controls.grateClogPct >= 45 ||
    controls.pump1Fault ||
    controls.sensorDriftFault ||
    (controls.downstreamHeadHigh && controls.checkValveStuckOpen);

  const trafficStatus =
    nextRoadCm >= 12 ? "FLOOD_DIVERT" : nextRoadCm >= 4 ? "CAUTION" : "CLEAR";

  // Append telemetry sample roughly every 1.0 sim-second
  const lastSample = prev.history[prev.history.length - 1];
  const shouldAppendSample = !lastSample || nextTime - lastSample.t >= 0.8;
  const history = shouldAppendSample
    ? [
        ...prev.history,
        {
          t: nextTime,
          levelM: Number(nextLevelM.toFixed(3)),
          roadCm: Number(nextRoadCm.toFixed(2)),
          inflowLps: Number(grateIntakeLps.toFixed(1)),
          outflowLps: Number(totalDischargeLps.toFixed(1)),
        },
      ].slice(-MAX_HISTORY)
    : prev.history;

  return {
    simTimeSec: nextTime,
    controls,
    wetWellLevelM: nextLevelM,
    wetWellCapacityPct: (nextLevelM / WET_WELL_HEIGHT_M) * 100,
    roadWaterDepthCm: nextRoadCm,
    surfaceRunoffLps,
    grateIntakeLps,
    totalDischargeLps,
    backflowLps,
    retentionPondPct: nextRetentionPct,
    plcStateLabel,
    powerSource,
    atsTransferRemainingSec,
    checkValveState,
    sensors,
    pumps: nextPumps,
    energyConsumedKwh: nextEnergyKwh,
    continuousBaselineKwh: nextBaselineKwh,
    energySavedPct,
    maintenanceRequired,
    trafficStatus,
    alerts,
    history,
  };
}

export function getPumpStateLabel(state: PumpRunState): string {
  switch (state) {
    case "RUNNING":
      return "RUNNING";
    case "STANDBY":
      return "STANDBY";
    case "FAULT":
      return "TRIP FAULT";
    case "NO_POWER":
      return "NO POWER";
  }
}
