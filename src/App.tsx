import { Component, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  BookOpen,
  Compass,
  Eye,
  EyeOff,
  Layers,
  Moon,
  Pause,
  Play,
  Sliders,
  Sun,
  Tag,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ControlsSidebar } from "./components/ControlsSidebar";
import { EngineeringReferenceView } from "./components/EngineeringReferenceView";
import { ScadaTelemetryPane } from "./components/ScadaTelemetryPane";
import { WalkthroughPanel } from "./components/WalkthroughPanel";
import { simulationStore } from "./simulation/simulationStore";
import type { CameraPreset, SubsystemId } from "./simulation/types";
import { DrainageSceneCanvas } from "./three/DrainageSceneCanvas";

type WorkspaceTab = "twin" | "walkthrough" | "reference";

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || "Unable to render 3D viewport." };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="viewport-fallback" role="alert">
          <p className="viewport-fallback-title">3D viewport suspended</p>
          <p className="viewport-fallback-body">{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function getInitialTheme(): "dark" | "light" {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function App() {
  const runtime = useSyncExternalStore(
    simulationStore.subscribe,
    simulationStore.getSnapshot,
    simulationStore.getSnapshot,
  );

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("twin");
  const [theme, setTheme] = useState<"dark" | "light">(getInitialTheme);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [mobileDrawerTab, setMobileDrawerTab] = useState<"controls" | "scada">("scada");

  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastSoundStageRef = useRef<number>(-1);
  const tabRefs = useRef<Record<WorkspaceTab, HTMLButtonElement | null>>({
    twin: null,
    walkthrough: null,
    reference: null,
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("smartdrain-theme", theme);
    } catch {
      // Ignore storage failures in locked browser contexts
    }
  }, [theme]);

  // Optional audio cues when pump stages shift or walkthrough transitions
  useEffect(() => {
    if (!soundEnabled || !audioCtxRef.current) return;
    const runningCount = runtime.sim.pumps.filter((p) => p.state === "RUNNING").length;
    const cueKey = runtime.walkthroughActive
      ? 100 + runtime.walkthroughStageIndex
      : runningCount + (runtime.sim.trafficStatus === "FLOOD_DIVERT" ? 10 : 0);
    if (cueKey === lastSoundStageRef.current) return;
    lastSoundStageRef.current = cueKey;

    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = runtime.sim.trafficStatus === "FLOOD_DIVERT" ? "triangle" : "sine";
    osc.frequency.setValueAtTime(
      runtime.sim.trafficStatus === "FLOOD_DIVERT" ? 220 : 420 + runningCount * 90,
      now,
    );
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.18);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }, [
    soundEnabled,
    runtime.sim.pumps,
    runtime.sim.trafficStatus,
    runtime.walkthroughActive,
    runtime.walkthroughStageIndex,
  ]);

  const handleToggleSound = () => {
    if (!soundEnabled && typeof window !== "undefined") {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor && !audioCtxRef.current) {
        audioCtxRef.current = new AudioCtor();
      }
    }
    setSoundEnabled((prev) => !prev);
  };

  const handleTabSwitch = (nextTab: WorkspaceTab) => {
    setActiveTab(nextTab);
    if (nextTab === "walkthrough") {
      simulationStore.enterWalkthrough(runtime.walkthroughStageIndex);
    } else if (runtime.walkthroughActive) {
      simulationStore.exitWalkthrough();
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, current: WorkspaceTab) => {
    const order: WorkspaceTab[] = ["twin", "walkthrough", "reference"];
    const idx = order.indexOf(current);
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % order.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + order.length) % order.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = order.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const targetTab = order[nextIdx];
      handleTabSwitch(targetTab);
      tabRefs.current[targetTab]?.focus();
    }
  };

  const handleLaunchPresetInTwin = (presetId: string) => {
    simulationStore.applyPreset(presetId);
    setActiveTab("twin");
  };

  const handleInspectSubsystemInTwin = (subsystemId: SubsystemId) => {
    simulationStore.selectSubsystem(subsystemId);
    simulationStore.exitWalkthrough();
    if (
      subsystemId === "level-sensor" ||
      subsystemId === "pump-station" ||
      subsystemId === "non-return-valve"
    ) {
      simulationStore.setCameraPreset("underground");
    } else {
      simulationStore.setCameraPreset("split");
    }
    setActiveTab("twin");
  };

  const cameraButtons: Array<{ id: CameraPreset; label: string }> = [
    { id: "split", label: "Split cutaway" },
    { id: "underground", label: "Underground mech" },
    { id: "aerial", label: "Corridor overview" },
  ];

  const activePumpCount = runtime.sim.pumps.filter((p) => p.state === "RUNNING").length;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-block">
          <div className="brand-eyebrow">UAE STORMWATER RESILIENCE · DIGITAL TWIN</div>
          <h1>Automated Wet-Well Drainage &amp; SCADA Simulator</h1>
        </div>

        <nav className="workspace-tabs" role="tablist" aria-label="Simulation workspaces">
          <button
            ref={(el) => {
              tabRefs.current.twin = el;
            }}
            type="button"
            role="tab"
            id="tab-twin"
            aria-selected={activeTab === "twin"}
            aria-controls="panel-twin"
            tabIndex={activeTab === "twin" ? 0 : -1}
            className={`workspace-tab ${activeTab === "twin" ? "is-active" : ""}`}
            onClick={() => handleTabSwitch("twin")}
            onKeyDown={(e) => handleTabKeyDown(e, "twin")}
          >
            <Sliders size={15} aria-hidden="true" />
            <span>3D Twin &amp; SCADA</span>
          </button>

          <button
            ref={(el) => {
              tabRefs.current.walkthrough = el;
            }}
            type="button"
            role="tab"
            id="tab-walkthrough"
            aria-selected={activeTab === "walkthrough"}
            aria-controls="panel-twin"
            tabIndex={activeTab === "walkthrough" ? 0 : -1}
            className={`workspace-tab ${activeTab === "walkthrough" ? "is-active" : ""}`}
            onClick={() => handleTabSwitch("walkthrough")}
            onKeyDown={(e) => handleTabKeyDown(e, "walkthrough")}
          >
            <Play size={15} aria-hidden="true" />
            <span>Guided 7-Stage Demo</span>
          </button>

          <button
            ref={(el) => {
              tabRefs.current.reference = el;
            }}
            type="button"
            role="tab"
            id="tab-reference"
            aria-selected={activeTab === "reference"}
            aria-controls="panel-reference"
            tabIndex={activeTab === "reference" ? 0 : -1}
            className={`workspace-tab ${activeTab === "reference" ? "is-active" : ""}`}
            onClick={() => handleTabSwitch("reference")}
            onKeyDown={(e) => handleTabKeyDown(e, "reference")}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Problem, Solution &amp; Architecture</span>
          </button>
        </nav>

        <div className="header-utilities">
          <button
            type="button"
            className="btn-icon-text"
            onClick={handleToggleSound}
            aria-pressed={soundEnabled}
            title="Toggle SCADA state sound cues"
          >
            {soundEnabled ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
            <span>{soundEnabled ? "Audio on" : "Audio off"}</span>
          </button>

          <button
            type="button"
            className="btn-icon-text"
            onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
            title={`Switch to ${theme === "dark" ? "light presentation" : "dark control room"} theme`}
          >
            {theme === "dark" ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
            <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
          </button>
        </div>
      </header>

      <main className="app-main">
        {activeTab === "reference" ? (
          <div
            id="panel-reference"
            role="tabpanel"
            aria-labelledby="tab-reference"
            className="reference-tabpanel"
          >
            <EngineeringReferenceView
              sim={runtime.sim}
              onLaunchPresetInTwin={handleLaunchPresetInTwin}
              onInspectSubsystemInTwin={handleInspectSubsystemInTwin}
            />
          </div>
        ) : (
          <div
            id="panel-twin"
            role="tabpanel"
            aria-labelledby={activeTab === "walkthrough" ? "tab-walkthrough" : "tab-twin"}
            className="twin-workspace"
          >
            {/* Left Controls Column (desktop) */}
            <aside className="left-controls-pane" aria-label="Simulation scenario controls">
              <ControlsSidebar
                sim={runtime.sim}
                onUpdateControls={(patch) => simulationStore.updateControls(patch)}
                onApplyPreset={(id) => simulationStore.applyPreset(id)}
                onReset={() => simulationStore.resetSimulation()}
              />
            </aside>

            {/* Center Interactive 3D Viewport + Walkthrough Banner */}
            <section
              className={`center-stage ${activeTab === "walkthrough" ? "has-walkthrough" : ""}`}
              aria-label="3D hydraulic simulation viewport"
            >
              {activeTab === "walkthrough" ? (
                <WalkthroughPanel
                  stageIndex={runtime.walkthroughStageIndex}
                  elapsedSec={runtime.walkthroughElapsedSec}
                  playing={runtime.playing}
                  onTogglePlay={() => simulationStore.togglePlaying()}
                  onSelectStage={(idx) => simulationStore.setWalkthroughStage(idx)}
                  onExitWalkthrough={() => handleTabSwitch("twin")}
                />
              ) : null}

              <div className="viewport-frame">
                <div className="viewport-hud-top">
                  <div className="hud-pill">
                    <span className="hud-dot" aria-hidden="true" />
                    <span className="hud-strong">
                      {runtime.sim.controls.mode === "automated"
                        ? "Automated PLC Active"
                        : "Legacy Passive Drain"}
                    </span>
                    <span className="hud-sep" aria-hidden="true">·</span>
                    <span className="tabular">{Math.round(runtime.sim.controls.rainfallMmHr)} mm/hr</span>
                    <span className="hud-sep" aria-hidden="true">·</span>
                    <span className="tabular">Well {runtime.sim.wetWellLevelM.toFixed(2)} m</span>
                    <span className="hud-sep" aria-hidden="true">·</span>
                    <span className="tabular">{activePumpCount}/3 pumps</span>
                  </div>

                  <div className="hud-actions">
                    <button
                      type="button"
                      className="hud-btn"
                      onClick={() => simulationStore.togglePlaying()}
                      aria-pressed={!runtime.playing}
                    >
                      {runtime.playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                      <span>{runtime.playing ? "Pause" : "Resume"}</span>
                    </button>
                  </div>
                </div>

                <SceneErrorBoundary>
                  <DrainageSceneCanvas
                    cameraPreset={runtime.cameraPreset}
                    selectedSubsystem={runtime.selectedSubsystem}
                    showLabels={runtime.showLabels}
                    xrayEarth={runtime.xrayEarth}
                    theme={theme}
                    onSelectSubsystem={(id) => simulationStore.selectSubsystem(id)}
                  />
                </SceneErrorBoundary>

                <div className="viewport-hud-bottom">
                  <div className="camera-group" role="group" aria-label="3D camera views">
                    <Compass size={14} className="cam-icon" aria-hidden="true" />
                    {cameraButtons.map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        className={`cam-btn ${runtime.cameraPreset === cam.id ? "is-selected" : ""}`}
                        aria-pressed={runtime.cameraPreset === cam.id}
                        onClick={() => simulationStore.setCameraPreset(cam.id)}
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>

                  <div className="viewport-toggles">
                    <button
                      type="button"
                      className={`cam-btn ${runtime.showLabels ? "is-selected" : ""}`}
                      aria-pressed={runtime.showLabels}
                      onClick={() => simulationStore.setShowLabels(!runtime.showLabels)}
                    >
                      {runtime.showLabels ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                      <span>Labels</span>
                    </button>

                    <button
                      type="button"
                      className={`cam-btn ${runtime.xrayEarth ? "is-selected" : ""}`}
                      aria-pressed={runtime.xrayEarth}
                      onClick={() => simulationStore.setXrayEarth(!runtime.xrayEarth)}
                    >
                      <Layers size={14} aria-hidden="true" />
                      <span>Soil X-Ray</span>
                    </button>

                    <button
                      type="button"
                      className="cam-btn"
                      onClick={() => handleTabSwitch("walkthrough")}
                    >
                      <Tag size={14} aria-hidden="true" />
                      <span>7-Stage tour</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Mobile switcher for compact viewports */}
              <div className="mobile-drawer-switch" role="group" aria-label="Mobile inspector view">
                <button
                  type="button"
                  className={`segment-btn ${mobileDrawerTab === "scada" ? "is-selected" : ""}`}
                  onClick={() => setMobileDrawerTab("scada")}
                >
                  SCADA &amp; Telemetry
                </button>
                <button
                  type="button"
                  className={`segment-btn ${mobileDrawerTab === "controls" ? "is-selected" : ""}`}
                  onClick={() => setMobileDrawerTab("controls")}
                >
                  Storm &amp; Fault Controls
                </button>
              </div>
              <div className="mobile-drawer-body">
                {mobileDrawerTab === "controls" ? (
                  <ControlsSidebar
                    sim={runtime.sim}
                    onUpdateControls={(patch) => simulationStore.updateControls(patch)}
                    onApplyPreset={(id) => simulationStore.applyPreset(id)}
                    onReset={() => simulationStore.resetSimulation()}
                  />
                ) : (
                  <ScadaTelemetryPane
                    sim={runtime.sim}
                    selectedSubsystem={runtime.selectedSubsystem}
                    onSelectSubsystem={(id) => simulationStore.selectSubsystem(id)}
                  />
                )}
              </div>
            </section>

            {/* Right SCADA & Inspector Column */}
            <aside className="right-scada-pane" aria-label="SCADA telemetry and subsystem inspector">
              <ScadaTelemetryPane
                sim={runtime.sim}
                selectedSubsystem={runtime.selectedSubsystem}
                onSelectSubsystem={(id) => simulationStore.selectSubsystem(id)}
              />
            </aside>
          </div>
        )}
      </main>

      <footer className="app-footer">
        <span>
          Drag to orbit · Scroll to zoom · Click any 3D subsystem pin to inspect hardware specs &amp; live PLC diagnostics.
        </span>
        <span className="tabular">
          Thresholds: Stop 0.55 m · Pump 1 1.25 m · Pump 2 2.05 m · Pump 3 2.70 m · Alarm 3.15 m
        </span>
      </footer>
    </div>
  );
}
