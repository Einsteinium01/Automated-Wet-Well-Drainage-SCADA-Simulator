// Suite: Hydraulic & PLC Automation Engine
// Invariant: Automated PLC staging, ATS failover, 2oo3 sensor voting, and check valves prevent road flooding and dry-run damage under UAE storm conditions.
// Boundary IN: Pure simulation state initializer and stepSimulation physics/control state machine.
// Boundary OUT: Three.js WebGL rendering and React UI chrome (owned by tests/app.test.tsx).

import { describe, expect, it } from "vitest";
import {
  ATS_TRANSFER_DURATION_SEC,
  createInitialSimulationState,
  PLC_THRESHOLDS,
  stepSimulation,
  WET_WELL_HEIGHT_M,
} from "../src/simulation/hydraulicEngine";
import type { SimulationState } from "../src/simulation/types";

function advanceSeconds(initial: SimulationState, totalSec: number, stepSec = 0.2): SimulationState {
  let state = initial;
  const steps = Math.round(totalSec / stepSec);
  for (let i = 0; i < steps; i++) {
    state = stepSimulation(state, stepSec);
  }
  return state;
}

describe("hydraulicEngine", () => {
  it("keeps road surface clear during Al Ain 254mm cloudburst via sequential pump staging", () => {
    let state = createInitialSimulationState({
      mode: "automated",
      rainfallMmHr: 118,
      grateClogPct: 10,
      timeScale: 2,
    });

    state = advanceSeconds(state, 35);

    const runningPumps = state.pumps.filter((p) => p.state === "RUNNING");
    expect(runningPumps.length).toBeGreaterThanOrEqual(2);
    expect(state.wetWellLevelM).toBeLessThan(WET_WELL_HEIGHT_M);
    expect(state.roadWaterDepthCm).toBeLessThan(2);
    expect(state.trafficStatus).toBe("CLEAR");
  });

  it("floods the low-lying underpass road when running Legacy Passive mode under cloudburst", () => {
    let state = createInitialSimulationState({
      mode: "legacy",
      rainfallMmHr: 105,
      grateClogPct: 30,
      downstreamHeadHigh: true,
      checkValveStuckOpen: true,
      timeScale: 2,
    });

    state = advanceSeconds(state, 40);

    expect(state.pumps.every((p) => p.state === "NO_POWER")).toBe(true);
    expect(state.roadWaterDepthCm).toBeGreaterThanOrEqual(12);
    expect(state.trafficStatus).toBe("FLOOD_DIVERT");
  });

  it("shuts down pumps automatically when level drains to safe threshold and conserves energy", () => {
    let state = createInitialSimulationState(
      { mode: "automated", rainfallMmHr: 0, timeScale: 2 },
      1.6,
      0,
    );

    // Step once to engage Pump 1 above 1.25m, then allow it to pump down to <= 0.55m
    state = advanceSeconds(state, 28);

    expect(state.wetWellLevelM).toBeLessThanOrEqual(PLC_THRESHOLDS.STOP_SAFE_M + 0.05);
    expect(state.pumps.every((p) => p.state === "STANDBY")).toBe(true);
    expect(state.energySavedPct).toBeGreaterThan(50);
  });

  it("promotes Pump P2 automatically when Lead Pump P1 experiences a trip fault", () => {
    let state = createInitialSimulationState(
      { mode: "automated", rainfallMmHr: 60, pump1Fault: true, timeScale: 1 },
      1.4,
      0,
    );

    state = stepSimulation(state, 0.2);

    expect(state.pumps[0].state).toBe("FAULT");
    expect(state.pumps[1].state).toBe("RUNNING");
    expect(state.maintenanceRequired).toBe(true);
  });

  it("blocks downstream backflow when non-return valve is healthy and detects surge when disabled", () => {
    const sealedState = advanceSeconds(
      createInitialSimulationState(
        {
          mode: "automated",
          rainfallMmHr: 0,
          downstreamHeadHigh: true,
          checkValveStuckOpen: false,
        },
        0.4,
      ),
      2,
    );
    expect(sealedState.checkValveState).toBe("SEALED_CLOSED");
    expect(sealedState.backflowLps).toBe(0);

    const faultyState = advanceSeconds(
      createInitialSimulationState(
        {
          mode: "automated",
          rainfallMmHr: 0,
          downstreamHeadHigh: true,
          checkValveStuckOpen: true,
        },
        0.4,
      ),
      2,
    );
    expect(faultyState.checkValveState).toBe("BACKFLOW_SURGE");
    expect(faultyState.backflowLps).toBeGreaterThan(0);
    expect(faultyState.alerts[0]?.severity).toBe("critical");
  });

  it("transfers seamlessly to standby generator via ATS during storm grid blackout", () => {
    let state = createInitialSimulationState(
      { mode: "automated", rainfallMmHr: 80, gridPowerOnline: true, timeScale: 1 },
      1.6,
    );
    state = stepSimulation(state, 0.1);
    expect(state.powerSource).toBe("GRID");

    // Inject grid outage
    state = { ...state, controls: { ...state.controls, gridPowerOnline: false } };
    state = stepSimulation(state, 0.2);
    expect(state.powerSource).toBe("ATS_TRANSFERRING");
    expect(state.sensors.confidencePct).toBeGreaterThan(0);

    // Advance past ATS transfer duration
    state = advanceSeconds(state, ATS_TRANSFER_DURATION_SEC + 0.4, 0.2);
    expect(state.powerSource).toBe("BACKUP_GENERATOR");
    expect(state.pumps.some((p) => p.state === "RUNNING")).toBe(true);
  });

  it("rejects single-sensor ultrasonic drift via 2-out-of-3 redundant voting", () => {
    const state = stepSimulation(
      createInitialSimulationState(
        { mode: "automated", sensorDriftFault: true },
        1.3,
      ),
      0.1,
    );

    expect(state.sensors.ultrasonicM).toBeGreaterThan(2.0);
    expect(Math.abs(state.sensors.votedLevelM - 1.3)).toBeLessThan(0.05);
    expect(state.sensors.sensorFaulted).toBe(true);
    expect(state.maintenanceRequired).toBe(true);
  });

  it("flags debris blockage maintenance alerts when grate clog reaches threshold", () => {
    const state = stepSimulation(
      createInitialSimulationState({ mode: "automated", rainfallMmHr: 60, grateClogPct: 55 }),
      0.2,
    );
    expect(state.maintenanceRequired).toBe(true);
    expect(state.alerts.some((a) => a.source === "Drain Inlet")).toBe(true);
  });
});
