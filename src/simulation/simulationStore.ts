import { createInitialSimulationState, stepSimulation } from "./hydraulicEngine";
import { WALKTHROUGH_STAGES, WEATHER_PRESETS } from "./scenarios";
import type {
  CameraPreset,
  SimulationControls,
  SimulationState,
  SubsystemId,
} from "./types";

export interface AppRuntimeSnapshot {
  sim: SimulationState;
  playing: boolean;
  cameraPreset: CameraPreset;
  selectedSubsystem: SubsystemId | null;
  showLabels: boolean;
  xrayEarth: boolean;
  walkthroughActive: boolean;
  walkthroughStageIndex: number;
  walkthroughElapsedSec: number;
}

type Listener = () => void;

export class SimulationStore {
  private snapshot: AppRuntimeSnapshot;
  private listeners = new Set<Listener>();
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private lastUiNotifyMs = 0;

  constructor() {
    this.snapshot = {
      sim: createInitialSimulationState(),
      playing: true,
      cameraPreset: "split",
      selectedSubsystem: "plc-controller",
      showLabels: true,
      xrayEarth: true,
      walkthroughActive: false,
      walkthroughStageIndex: 0,
      walkthroughElapsedSec: 0,
    };
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    if (this.listeners.size === 1) {
      this.startLoop();
    }
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        this.stopLoop();
      }
    };
  };

  getSnapshot = (): AppRuntimeSnapshot => {
    return this.snapshot;
  };

  /** Direct read for 60fps Three.js loop without triggering React renders */
  getLiveState(): AppRuntimeSnapshot {
    return this.snapshot;
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private startLoop(): void {
    if (typeof window === "undefined" || this.rafId !== null) return;
    this.lastFrameMs = performance.now();
    const tick = (nowMs: number) => {
      const dtSec = Math.min(0.1, Math.max(0, (nowMs - this.lastFrameMs) / 1000));
      this.lastFrameMs = nowMs;

      if (this.snapshot.playing && dtSec > 0) {
        let nextSim = stepSimulation(this.snapshot.sim, dtSec);
        let stageIndex = this.snapshot.walkthroughStageIndex;
        let stageElapsed = this.snapshot.walkthroughElapsedSec;
        let cameraPreset = this.snapshot.cameraPreset;
        let selectedSubsystem = this.snapshot.selectedSubsystem;

        if (this.snapshot.walkthroughActive) {
          const currentStage = WALKTHROUGH_STAGES[stageIndex];
          stageElapsed += dtSec;
          if (currentStage && stageElapsed >= currentStage.durationSec) {
            const nextIdx = (stageIndex + 1) % WALKTHROUGH_STAGES.length;
            const nextStage = WALKTHROUGH_STAGES[nextIdx];
            stageIndex = nextIdx;
            stageElapsed = 0;
            cameraPreset = nextStage.cameraPreset;
            selectedSubsystem = nextStage.focusSubsystem;
            nextSim = this.applyStageToSim(nextSim, nextStage.id);
          }
        }

        this.snapshot = {
          ...this.snapshot,
          sim: nextSim,
          walkthroughStageIndex: stageIndex,
          walkthroughElapsedSec: stageElapsed,
          cameraPreset,
          selectedSubsystem,
        };

        // Throttle React UI updates to ~15Hz while Three.js reads 60fps directly
        if (nowMs - this.lastUiNotifyMs >= 66) {
          this.lastUiNotifyMs = nowMs;
          this.emit();
        }
      }

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private applyStageToSim(sim: SimulationState, stageId: string): SimulationState {
    const stage = WALKTHROUGH_STAGES.find((s) => s.id === stageId);
    if (!stage) return sim;
    const base = createInitialSimulationState(
      { ...sim.controls, ...stage.applyControls },
      stage.presetLevelM ?? sim.wetWellLevelM,
      stage.presetRoadCm ?? sim.roadWaterDepthCm,
    );
    return {
      ...base,
      simTimeSec: sim.simTimeSec,
      alerts: sim.alerts,
      history: sim.history,
    };
  }

  setPlaying(playing: boolean): void {
    this.snapshot = { ...this.snapshot, playing };
    this.emit();
  }

  togglePlaying(): void {
    this.setPlaying(!this.snapshot.playing);
  }

  updateControls(patch: Partial<SimulationControls>): void {
    const nextControls = { ...this.snapshot.sim.controls, ...patch };
    const nextSim = stepSimulation(
      {
        ...this.snapshot.sim,
        controls: nextControls,
      },
      0.016,
    );
    this.snapshot = {
      ...this.snapshot,
      sim: nextSim,
    };
    this.emit();
  }

  applyPreset(presetId: string): void {
    const preset = WEATHER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const nextControls = { ...this.snapshot.sim.controls, ...preset.controls };
    const nextSim = stepSimulation(
      {
        ...this.snapshot.sim,
        controls: nextControls,
      },
      0.016,
    );
    this.snapshot = {
      ...this.snapshot,
      walkthroughActive: false,
      playing: true,
      sim: nextSim,
    };
    this.emit();
  }

  resetSimulation(): void {
    this.snapshot = {
      ...this.snapshot,
      playing: true,
      walkthroughActive: false,
      walkthroughStageIndex: 0,
      walkthroughElapsedSec: 0,
      sim: createInitialSimulationState(),
    };
    this.emit();
  }

  setCameraPreset(cameraPreset: CameraPreset): void {
    this.snapshot = { ...this.snapshot, cameraPreset };
    this.emit();
  }

  selectSubsystem(selectedSubsystem: SubsystemId | null): void {
    this.snapshot = { ...this.snapshot, selectedSubsystem };
    this.emit();
  }

  setShowLabels(showLabels: boolean): void {
    this.snapshot = { ...this.snapshot, showLabels };
    this.emit();
  }

  setXrayEarth(xrayEarth: boolean): void {
    this.snapshot = { ...this.snapshot, xrayEarth };
    this.emit();
  }

  enterWalkthrough(stageIndex = 0): void {
    const clampedIdx = Math.max(0, Math.min(WALKTHROUGH_STAGES.length - 1, stageIndex));
    const stage = WALKTHROUGH_STAGES[clampedIdx];
    const nextSim = this.applyStageToSim(this.snapshot.sim, stage.id);
    this.snapshot = {
      ...this.snapshot,
      walkthroughActive: true,
      walkthroughStageIndex: clampedIdx,
      walkthroughElapsedSec: 0,
      cameraPreset: stage.cameraPreset,
      selectedSubsystem: stage.focusSubsystem,
      sim: nextSim,
      playing: true,
    };
    this.emit();
  }

  exitWalkthrough(): void {
    this.snapshot = {
      ...this.snapshot,
      walkthroughActive: false,
    };
    this.emit();
  }

  setWalkthroughStage(index: number): void {
    const clampedIdx = Math.max(0, Math.min(WALKTHROUGH_STAGES.length - 1, index));
    const stage = WALKTHROUGH_STAGES[clampedIdx];
    const nextSim = this.applyStageToSim(this.snapshot.sim, stage.id);
    this.snapshot = {
      ...this.snapshot,
      walkthroughStageIndex: clampedIdx,
      walkthroughElapsedSec: 0,
      cameraPreset: stage.cameraPreset,
      selectedSubsystem: stage.focusSubsystem,
      sim: nextSim,
    };
    this.emit();
  }

  stepOnce(dtSec = 0.5): void {
    this.snapshot = {
      ...this.snapshot,
      sim: stepSimulation(this.snapshot.sim, dtSec),
    };
    this.emit();
  }
}

export const simulationStore = new SimulationStore();
