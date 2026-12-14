// Suite: UAE SmartDrain Twin Application UI
// Invariant: Tab navigation, walkthrough progression, storm preset triggers, and fault switches operate via accessible semantics and drive simulation state.
// Boundary IN: App component tree, SimulationStore, ControlsSidebar, WalkthroughPanel, EngineeringReferenceView.
// Boundary OUT: Three.js WebGL context (mocked at DrainageSceneCanvas boundary because jsdom lacks WebGL).

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { simulationStore } from "../src/simulation/simulationStore";

vi.mock("../src/three/DrainageSceneCanvas", () => ({
  DrainageSceneCanvas: ({ cameraPreset, selectedSubsystem }: { cameraPreset: string; selectedSubsystem: string | null }) => (
    <div data-testid="mock-3d-canvas" data-camera={cameraPreset} data-selected={selectedSubsystem ?? ""} />
  ),
}));

describe("UAE SmartDrain Twin UI", () => {
  beforeEach(() => {
    simulationStore.resetSimulation();
    simulationStore.setPlaying(false);
  });

  it("renders the operational 3D Twin & SCADA workspace with primary landmarks and controls", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", { level: 1, name: /Automated Wet-Well Drainage & SCADA Simulator/i }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("mock-3d-canvas")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /3D Twin & SCADA/i })).toHaveAttribute("aria-selected", "true");
  });

  it("supports keyboard arrow navigation across workspace tabs and guided walkthrough stepping", async () => {
    const user = userEvent.setup();
    render(<App />);

    const twinTab = screen.getByRole("tab", { name: /3D Twin & SCADA/i });
    twinTab.focus();
    await user.keyboard("{ArrowRight}");

    const walkthroughTab = screen.getByRole("tab", { name: /Guided 7-Stage Demo/i });
    expect(walkthroughTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { level: 2, name: /Stage 1 of 7/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Next walkthrough stage/i }));
    expect(screen.getByRole("heading", { level: 2, name: /Stage 2 of 7/i })).toBeInTheDocument();
  });

  it("launches Al Ain 254mm benchmark from the Problem, Solution & Architecture tab into the 3D Twin", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("tab", { name: /Problem, Solution & Architecture/i }));
    expect(
      screen.getByRole("heading", { level: 2, name: /16 April 2024 unprecedented rainfall benchmark/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Simulate Al Ain 254 mm in 3D Twin/i }));
    expect(screen.getByRole("tab", { name: /3D Twin & SCADA/i })).toHaveAttribute("aria-selected", "true");
    expect(simulationStore.getSnapshot().sim.controls.rainfallMmHr).toBe(118);
  });

  it("toggles storm grid blackout switch and updates ATS power contingency state", async () => {
    const user = userEvent.setup();
    render(<App />);

    const switches = screen.getAllByRole("switch", { name: /Storm grid blackout/i });
    expect(switches[0]).toHaveAttribute("aria-checked", "false");

    await user.click(switches[0]);
    expect(switches[0]).toHaveAttribute("aria-checked", "true");
    expect(simulationStore.getSnapshot().sim.controls.gridPowerOnline).toBe(false);
  });
});
