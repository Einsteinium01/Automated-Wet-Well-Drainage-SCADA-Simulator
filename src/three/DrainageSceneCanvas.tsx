import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { SUBSYSTEM_SPECS } from "../simulation/scenarios";
import { simulationStore } from "../simulation/simulationStore";
import type { CameraPreset, SubsystemId } from "../simulation/types";
import { buildDrainageWorld } from "./buildDrainageWorld";
import { SCENE_PALETTE } from "./scenePalette";

interface DrainageSceneCanvasProps {
  cameraPreset: CameraPreset;
  selectedSubsystem: SubsystemId | null;
  showLabels: boolean;
  xrayEarth: boolean;
  theme: "dark" | "light";
  onSelectSubsystem: (id: SubsystemId) => void;
}

const CAMERA_VIEWS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  split: { pos: [7.5, 4.8, 12.2], target: [1.5, -1.6, -0.6] },
  underground: { pos: [2.2, -1.4, 7.6], target: [0.8, -2.5, -0.4] },
  aerial: { pos: [-9.5, 9.2, 13.5], target: [2.5, -0.8, -1.0] },
};

function canCreateWebGL(): boolean {
  if (typeof document === "undefined") return true;
  try {
    const testCanvas = document.createElement("canvas");
    return Boolean(testCanvas.getContext("webgl2") || testCanvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function DrainageSceneCanvas({
  cameraPreset,
  selectedSubsystem,
  showLabels,
  xrayEarth,
  theme,
  onSelectSubsystem,
}: DrainageSceneCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [webglUnavailable, setWebglUnavailable] = useState(() => !canCreateWebGL());

  const initialView = CAMERA_VIEWS[cameraPreset];
  const transitionGoalRef = useRef({
    active: false,
    posX: initialView.pos[0],
    posY: initialView.pos[1],
    posZ: initialView.pos[2],
    targetX: initialView.target[0],
    targetY: initialView.target[1],
    targetZ: initialView.target[2],
  });

  // Latest props synced to refs for the external WebGL animation loop without re-initializing WebGL
  const propsRef = useRef({
    cameraPreset,
    selectedSubsystem,
    showLabels,
    xrayEarth,
    theme,
    onSelectSubsystem,
  });

  useEffect(() => {
    const prevPreset = propsRef.current.cameraPreset;
    propsRef.current = {
      cameraPreset,
      selectedSubsystem,
      showLabels,
      xrayEarth,
      theme,
      onSelectSubsystem,
    };
    if (prevPreset !== cameraPreset) {
      const view = CAMERA_VIEWS[cameraPreset];
      transitionGoalRef.current.active = true;
      transitionGoalRef.current.posX = view.pos[0];
      transitionGoalRef.current.posY = view.pos[1];
      transitionGoalRef.current.posZ = view.pos[2];
      transitionGoalRef.current.targetX = view.target[0];
      transitionGoalRef.current.targetY = view.target[1];
      transitionGoalRef.current.targetZ = view.target[2];
    }
  }, [cameraPreset, selectedSubsystem, showLabels, xrayEarth, theme, onSelectSubsystem]);

  useEffect(() => {
    if (webglUnavailable) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      queueMicrotask(() => setWebglUnavailable(true));
      return;
    }

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(260, container.clientHeight);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = "three-canvas";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialBg = new THREE.Color(SCENE_PALETTE.skyDarkClear);
    scene.background = initialBg;
    scene.fog = new THREE.Fog(SCENE_PALETTE.skyDarkClear, 28, 62);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    const startView = CAMERA_VIEWS[propsRef.current.cameraPreset];
    camera.position.set(...startView.pos);
    scene.add(camera);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(...startView.target);
    controls.minDistance = 4.5;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI * 0.56;

    const goalPosVec = new THREE.Vector3();
    const goalTargetVec = new THREE.Vector3();

    const stopCameraTransition = () => {
      transitionGoalRef.current.active = false;
    };
    controls.addEventListener("start", stopCameraTransition);

    // Three-point + Ambient Illumination
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 1.0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff7ed, 2.0);
    sunLight.position.set(12, 18, 14);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 50;
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 12;
    sunLight.shadow.camera.bottom = -12;
    scene.add(sunLight);

    const chamberFillLight = new THREE.PointLight(0x38bdf8, 1.4, 14);
    chamberFillLight.position.set(0, -2.1, 2.5);
    scene.add(chamberFillLight);

    const world = buildDrainageWorld();
    scene.add(world.root);

    // Raycasting for 3D subsystem picking
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getHitSubsystem = (clientX: number, clientY: number): SubsystemId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(world.root.children, true);
      for (const hit of hits) {
        const subId = hit.object.userData.subsystemId as SubsystemId | undefined;
        if (subId) return subId;
      }
      return null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 6) return;
      const hitId = getHitSubsystem(e.clientX, e.clientY);
      if (hitId) {
        propsRef.current.onSelectSubsystem(hitId);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hitId = getHitSubsystem(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hitId ? "pointer" : "grab";
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);

    // Resize handling
    const handleResize = () => {
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    const darkClear = new THREE.Color(SCENE_PALETTE.skyDarkClear);
    const darkStorm = new THREE.Color(SCENE_PALETTE.skyDarkStorm);
    const lightClear = new THREE.Color(SCENE_PALETTE.skyLightClear);
    const lightStorm = new THREE.Color(SCENE_PALETTE.skyLightStorm);
    const skyColor = new THREE.Color();

    let animElapsed = 0;
    let frameId = 0;

    const animate = () => {
      frameId = window.requestAnimationFrame(animate);
      const delta = Math.min(0.1, clock.getDelta());
      const live = simulationStore.getLiveState();
      if (live.playing) {
        animElapsed += delta;
      }

      const currentProps = propsRef.current;
      const isDark = currentProps.theme === "dark";
      const stormMix = Math.min(1, live.sim.controls.rainfallMmHr / 115);

      skyColor
        .copy(isDark ? darkClear : lightClear)
        .lerp(isDark ? darkStorm : lightStorm, stormMix);
      scene.background = skyColor;
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(skyColor);
      }
      sunLight.intensity = (isDark ? 1.75 : 2.2) * (1 - stormMix * 0.42);
      hemiLight.intensity = isDark ? 0.95 : 1.2;

      if (transitionGoalRef.current.active) {
        const g = transitionGoalRef.current;
        goalPosVec.set(g.posX, g.posY, g.posZ);
        goalTargetVec.set(g.targetX, g.targetY, g.targetZ);
        camera.position.lerp(goalPosVec, 0.08);
        controls.target.lerp(goalTargetVec, 0.08);
        if (
          camera.position.distanceTo(goalPosVec) < 0.06 &&
          controls.target.distanceTo(goalTargetVec) < 0.06
        ) {
          g.active = false;
        }
      }

      controls.update();

      world.updateFromSimulation(
        live.sim,
        animElapsed,
        currentProps.xrayEarth,
        isDark,
        currentProps.selectedSubsystem,
      );

      renderer.render(scene, camera);

      // Update projected 2D HTML label positions directly without triggering React renders
      const viewW = container.clientWidth;
      const viewH = container.clientHeight;
      for (const anchor of world.labelAnchors) {
        const el = labelRefs.current[anchor.id];
        if (!el) continue;
        if (!currentProps.showLabels) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
          continue;
        }
        projVec.copy(anchor.worldPos).project(camera);
        const visible = projVec.z >= -1 && projVec.z <= 1;
        const x = (projVec.x * 0.5 + 0.5) * viewW;
        const y = (-projVec.y * 0.5 + 0.5) * viewH;
        const inBounds = visible && x > 44 && x < viewW - 44 && y > 36 && y < viewH - 36;
        if (!inBounds) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
        } else {
          el.style.opacity = "1";
          el.style.pointerEvents = "auto";
          el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
        }
      }
    };

    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", stopCameraTransition);
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      world.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [webglUnavailable]);

  const anchorIds = Object.keys(SUBSYSTEM_SPECS) as SubsystemId[];

  if (webglUnavailable) {
    return (
      <div className="viewport-fallback" role="region" aria-label="3D viewport fallback">
        <p className="viewport-fallback-title">WebGL 3D context unavailable in this browser</p>
        <p className="viewport-fallback-body">
          All hydraulic physics, PLC staging logic, and the synchronized 2D SCADA wet-well cross-section continue running normally.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="three-viewport-host"
      aria-label="Interactive 3D UAE drainage station digital twin"
    >
      <div className="three-labels-layer">
        {anchorIds.map((id) => {
          const spec = SUBSYSTEM_SPECS[id];
          const isSelected = selectedSubsystem === id;
          return (
            <button
              key={id}
              ref={(node) => {
                labelRefs.current[id] = node;
              }}
              type="button"
              className={`scene-pin ${isSelected ? "is-selected" : ""}`}
              onClick={() => onSelectSubsystem(id)}
              aria-pressed={isSelected}
              title={`Inspect ${spec.name}`}
            >
              <span className="scene-pin-dot" aria-hidden="true" />
              <span>{spec.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
