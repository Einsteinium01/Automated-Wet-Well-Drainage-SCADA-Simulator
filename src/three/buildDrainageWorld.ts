import * as THREE from "three";
import {
  PLC_THRESHOLDS,
  WET_WELL_HEIGHT_M,
} from "../simulation/hydraulicEngine";
import type { SimulationState, SubsystemId } from "../simulation/types";
import { SCENE_PALETTE } from "./scenePalette";

export const CHAMBER_FLOOR_Y = -4.6;
export const CHAMBER_ROOF_Y = CHAMBER_FLOOR_Y + WET_WELL_HEIGHT_M; // -1.0

export function roadElevationY(x: number): number {
  return -0.42 * Math.exp(-(x * x) / 38);
}

export interface LabelAnchor {
  id: SubsystemId;
  worldPos: THREE.Vector3;
}

interface TrafficVehicle {
  group: THREE.Group;
  laneZ: number;
  baseX: number;
  direction: 1 | -1;
  speed: number;
  isAmbulance: boolean;
  beaconLeft?: THREE.Mesh;
  beaconRight?: THREE.Mesh;
}

export interface DrainageWorldHandle {
  root: THREE.Group;
  labelAnchors: LabelAnchor[];
  updateFromSimulation: (
    sim: SimulationState,
    elapsedSec: number,
    xrayEarth: boolean,
    isDark: boolean,
    selectedSubsystem: SubsystemId | null,
  ) => void;
  dispose: () => void;
}

function tagSubsystem(obj: THREE.Object3D, id: SubsystemId): void {
  obj.userData.subsystemId = id;
  obj.traverse((child) => {
    child.userData.subsystemId = id;
  });
}

function createVmsCanvasTexture(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

function createHmiCanvasTexture(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

function buildVehicle(
  colorHex: number,
  isAmbulance: boolean,
): { group: THREE.Group; beaconLeft?: THREE.Mesh; beaconRight?: THREE.Mesh } {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.35,
    metalness: 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.15,
    metalness: 0.6,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.8,
  });

  if (isAmbulance) {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 1.05), bodyMat);
    chassis.position.y = 0.5;
    chassis.castShadow = true;
    group.add(chassis);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.56, 0.98), bodyMat);
    cab.position.set(1.15, 0.42, 0);
    cab.castShadow = true;
    group.add(cab);

    const stripeMat = new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.ambulanceStripe,
      roughness: 0.4,
    });
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.14, 1.07), stripeMat);
    stripe.position.y = 0.48;
    group.add(stripe);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.86), glassMat);
    windshield.position.set(1.5, 0.52, 0);
    group.add(windshield);

    const beaconLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 1.5,
      }),
    );
    beaconLeft.position.set(0.95, 0.92, -0.22);
    group.add(beaconLeft);

    const beaconRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.5,
      }),
    );
    beaconRight.position.set(0.95, 0.92, 0.22);
    group.add(beaconRight);

    for (const wx of [-0.7, 0.95]) {
      for (const wz of [-0.52, 0.52]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 14), wheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.22, wz);
        group.add(wheel);
      }
    }
    return { group, beaconLeft, beaconRight };
  }

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.4, 0.92), bodyMat);
  lower.position.y = 0.34;
  lower.castShadow = true;
  group.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.34, 0.82), glassMat);
  cabin.position.set(-0.08, 0.68, 0);
  cabin.castShadow = true;
  group.add(cabin);

  for (const wx of [-0.58, 0.58]) {
    for (const wz of [-0.45, 0.45]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.18, wz);
      group.add(wheel);
    }
  }
  return { group };
}

function createPalmTree(x: number, z: number): THREE.Group {
  const palm = new THREE.Group();
  palm.position.set(x, 0, z);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: SCENE_PALETTE.palmTrunk,
    roughness: 0.9,
  });
  const frondMat = new THREE.MeshStandardMaterial({
    color: SCENE_PALETTE.palmFrond,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 3.2, 8), trunkMat);
  trunk.position.y = 1.6;
  trunk.castShadow = true;
  palm.add(trunk);

  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.8, 5), frondMat);
    frond.position.set(Math.cos(angle) * 0.65, 3.15, Math.sin(angle) * 0.65);
    frond.rotation.z = -Math.cos(angle) * 1.1;
    frond.rotation.x = Math.sin(angle) * 1.1;
    frond.castShadow = true;
    palm.add(frond);
  }
  return palm;
}

export function buildDrainageWorld(): DrainageWorldHandle {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // 1. Subsurface Geological Strata & Cutaway
  const strataGroup = new THREE.Group();
  root.add(strataGroup);

  const soilMat = track(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.sandSoilMid,
      roughness: 0.95,
      transparent: true,
      opacity: 0.35,
    }),
  );
  const deepSoilMat = track(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.sandSoilDeep,
      roughness: 0.95,
    }),
  );

  // Back soil apron behind chamber & under road
  const backEarth = new THREE.Mesh(track(new THREE.BoxGeometry(28, 4.45, 3.6)), soilMat);
  backEarth.position.set(2, -2.68, -3.55);
  strataGroup.add(backEarth);

  const baseBed = new THREE.Mesh(track(new THREE.BoxGeometry(34, 0.4, 10.5)), deepSoilMat);
  baseBed.position.set(1, -4.9, -1.2);
  baseBed.receiveShadow = true;
  strataGroup.add(baseBed);

  // Left & right earth flanks framing the wet well cutaway window
  const leftFlank = new THREE.Mesh(track(new THREE.BoxGeometry(10.5, 4.3, 3.2)), soilMat);
  leftFlank.position.set(-7.95, -2.65, -0.15);
  strataGroup.add(leftFlank);

  const rightFlank = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 4.3, 3.2)), soilMat);
  rightFlank.position.set(11.3, -2.65, -0.15);
  strataGroup.add(rightFlank);

  // 2. UAE Underpass Road Deck with Smooth Low-Lying Sag
  const roadGeo = track(new THREE.PlaneGeometry(36, 8.2, 48, 4));
  roadGeo.rotateX(-Math.PI / 2);
  const posAttr = roadGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    posAttr.setY(i, roadElevationY(vx));
  }
  roadGeo.computeVertexNormals();

  const roadMat = track(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.asphaltDry,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  // Road dashed centerline & UAE amber shoulder edges
  const whiteLineMat = track(new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.roadLineWhite, roughness: 0.5 }));
  const amberLineMat = track(new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.roadLineAmber, roughness: 0.5 }));
  for (let x = -16; x <= 16; x += 2.2) {
    const dash = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.02, 0.14)), whiteLineMat);
    dash.position.set(x, roadElevationY(x) + 0.015, 0);
    root.add(dash);
  }
  for (const sz of [-3.4, 3.4]) {
    for (let x = -16.5; x <= 16.5; x += 1.5) {
      const seg = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.02, 0.12)), amberLineMat);
      seg.position.set(x, roadElevationY(x) + 0.015, sz);
      root.add(seg);
    }
  }

  // Concrete Jersey Barriers & Sidewalk Promenade
  const barrierMat = track(new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.concreteRim, roughness: 0.85 }));
  for (let x = -16.5; x <= 16.5; x += 1.5) {
    const bBack = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.55, 0.36)), barrierMat);
    bBack.position.set(x, roadElevationY(x) + 0.27, -4.15);
    bBack.castShadow = true;
    root.add(bBack);
  }

  const promenade = new THREE.Mesh(
    track(new THREE.BoxGeometry(36, 0.35, 5.2)),
    track(new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.sandSoilTop, roughness: 0.88 })),
  );
  promenade.position.set(0, -0.17, -6.9);
  promenade.receiveShadow = true;
  root.add(promenade);

  // UAE Cityscape Towers + Palms + Solar Streetlights
  const towerLimestoneMat = track(
    new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.uaeTowerLimestone, roughness: 0.7 }),
  );
  const towerGlassMat = track(
    new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.uaeTowerGlass, roughness: 0.2, metalness: 0.65 }),
  );
  const towers: Array<[number, number, number, number, number, boolean]> = [
    [-13.5, -8.5, 4.2, 7.2, 2.8, false],
    [-8.5, -8.8, 3.6, 10.8, 2.6, true],
    [-2.5, -9.0, 4.5, 8.6, 2.8, false],
    [10.2, -9.0, 4.0, 11.4, 2.8, true],
    [15.2, -8.4, 3.5, 6.8, 2.5, false],
  ];
  for (const [tx, tz, tw, th, td, glass] of towers) {
    const tower = new THREE.Mesh(track(new THREE.BoxGeometry(tw, th, td)), glass ? towerGlassMat : towerLimestoneMat);
    tower.position.set(tx, th / 2 - 0.1, tz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    root.add(tower);
  }
  for (const px of [-15.5, -5.5, 1.0, 7.6, 13.0]) {
    root.add(createPalmTree(px, -5.6));
  }

  // VMS Traffic Gantry above road
  const vmsGroup = new THREE.Group();
  const gantryMat = track(new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.pipeSteel, metalness: 0.6, roughness: 0.4 }));
  const leftPillar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.16, 4.2, 10)), gantryMat);
  leftPillar.position.set(-6.5, 1.9, -4.1);
  vmsGroup.add(leftPillar);
  const rightPillar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.16, 4.2, 10)), gantryMat);
  rightPillar.position.set(-6.5, 1.9, 4.1);
  vmsGroup.add(rightPillar);
  const crossBeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.28, 8.5)), gantryMat);
  crossBeam.position.set(-6.5, 3.9, 0);
  vmsGroup.add(crossBeam);

  const vmsTex = createVmsCanvasTexture();
  track(vmsTex.texture);
  const vmsBoardMat = track(
    new THREE.MeshStandardMaterial({
      map: vmsTex.texture,
      emissiveMap: vmsTex.texture,
      emissive: 0xffffff,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    }),
  );
  const vmsBoard = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 1.15, 4.2)), vmsBoardMat);
  vmsBoard.position.set(-6.38, 3.85, 0);
  vmsGroup.add(vmsBoard);
  root.add(vmsGroup);

  // Dynamic Road Flood Water Surface
  const roadWaterMat = track(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.waterRoad,
      transparent: true,
      opacity: 0.72,
      roughness: 0.12,
      metalness: 0.1,
    }),
  );
  const roadWaterMesh = new THREE.Mesh(track(new THREE.BoxGeometry(13.8, 0.08, 7.6)), roadWaterMat);
  roadWaterMesh.position.set(0, -0.42, 0);
  roadWaterMesh.visible = false;
  root.add(roadWaterMesh);

  // 3. Drain Inlet Grates + Chutes + Visible Debris Blockage
  const inletGroup = new THREE.Group();
  const grateMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 }));
  const chuteMat = track(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.concreteChamber,
      roughness: 0.85,
      transparent: true,
      opacity: 0.55,
    }),
  );
  const debrisMat = track(new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.debrisBrown, roughness: 0.95 }));
  const inflowStreamMat = track(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.waterDischarge,
      transparent: true,
      opacity: 0.75,
      emissive: SCENE_PALETTE.waterChamber,
      emissiveIntensity: 0.3,
    }),
  );

  const debrisMeshes: THREE.Mesh[] = [];
  const inflowStreams: THREE.Mesh[] = [];

  for (const gx of [-1.45, 1.45]) {
    const gy = roadElevationY(gx);
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.12, 0.9)), grateMat);
    frame.position.set(gx, gy + 0.01, -0.35);
    inletGroup.add(frame);

    for (let s = -0.36; s <= 0.36; s += 0.18) {
      const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.14, 0.8)), grateMat);
      bar.position.set(gx + s, gy + 0.02, -0.35);
      inletGroup.add(bar);
    }

    const chute = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.78, 0.75)), chuteMat);
    chute.position.set(gx, (gy + CHAMBER_ROOF_Y) / 2, -0.35);
    inletGroup.add(chute);

    const debris = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 0.12, 0.85)), debrisMat);
    debris.position.set(gx, gy + 0.06, -0.35);
    debris.visible = false;
    inletGroup.add(debris);
    debrisMeshes.push(debris);

    const stream = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.22, 3.2, 12)), inflowStreamMat);
    stream.position.set(gx, -2.55, -0.35);
    stream.visible = false;
    inletGroup.add(stream);
    inflowStreams.push(stream);
  }
  tagSubsystem(inletGroup, "drain-inlet");
  root.add(inletGroup);

  // 4. Underground Concrete Wet Well Chamber + Threshold Gauge
  const chamberGroup = new THREE.Group();
  const concreteMat = track(
    new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.concreteChamber, roughness: 0.88 }),
  );
  // Floor, Back wall, Left wall, Right wall, Roof slab
  const chamberFloor = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.26, 3.4)), concreteMat);
  chamberFloor.position.set(0, CHAMBER_FLOOR_Y - 0.13, -0.35);
  chamberFloor.receiveShadow = true;
  chamberGroup.add(chamberFloor);

  const chamberBack = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, WET_WELL_HEIGHT_M + 0.3, 0.24)), concreteMat);
  chamberBack.position.set(0, CHAMBER_FLOOR_Y + WET_WELL_HEIGHT_M / 2, -1.93);
  chamberBack.receiveShadow = true;
  chamberGroup.add(chamberBack);

  const chamberLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, WET_WELL_HEIGHT_M + 0.3, 3.4)), concreteMat);
  chamberLeft.position.set(-2.68, CHAMBER_FLOOR_Y + WET_WELL_HEIGHT_M / 2, -0.35);
  chamberGroup.add(chamberLeft);

  const chamberRight = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, WET_WELL_HEIGHT_M + 0.3, 3.4)), concreteMat);
  chamberRight.position.set(2.68, CHAMBER_FLOOR_Y + WET_WELL_HEIGHT_M / 2, -0.35);
  chamberGroup.add(chamberRight);

  const chamberRoof = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.22, 3.4)), concreteMat);
  chamberRoof.position.set(0, CHAMBER_ROOF_Y + 0.11, -0.35);
  chamberGroup.add(chamberRoof);

  // Threshold elevation marker strips on the back concrete wall
  const thresholdDefs: Array<[number, number]> = [
    [PLC_THRESHOLDS.STOP_SAFE_M, 0x22c55e],
    [PLC_THRESHOLDS.PUMP1_START_M, 0x38bdf8],
    [PLC_THRESHOLDS.PUMP2_START_M, 0xf59e0b],
    [PLC_THRESHOLDS.PUMP3_START_M, 0xf97316],
    [PLC_THRESHOLDS.CRITICAL_ALARM_M, 0xf43f5e],
  ];
  for (const [levelM, color] of thresholdDefs) {
    const marker = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.9, 0.04, 0.04)),
      track(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7 })),
    );
    marker.position.set(0, CHAMBER_FLOOR_Y + levelM, -1.78);
    chamberGroup.add(marker);
  }
  root.add(chamberGroup);

  // Dynamic Wet Well Water Volume
  const chamberWaterMat = track(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.waterChamber,
      transparent: true,
      opacity: 0.68,
      roughness: 0.14,
      metalness: 0.08,
    }),
  );
  const chamberWaterMesh = new THREE.Mesh(track(new THREE.BoxGeometry(5.08, 1, 3.05)), chamberWaterMat);
  chamberWaterMesh.position.set(0, CHAMBER_FLOOR_Y + 0.5, -0.32);
  root.add(chamberWaterMesh);

  const waterSurfaceCapMat = track(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.waterDischarge,
      transparent: true,
      opacity: 0.85,
      emissive: SCENE_PALETTE.waterChamber,
      emissiveIntensity: 0.25,
      roughness: 0.08,
    }),
  );
  const waterSurfaceCap = new THREE.Mesh(track(new THREE.BoxGeometry(5.08, 0.04, 3.05)), waterSurfaceCapMat);
  waterSurfaceCap.position.set(0, CHAMBER_FLOOR_Y + 0.5, -0.32);
  root.add(waterSurfaceCap);

  // 5. Ultrasonic + Radar + Pressure Level Sensor Array
  const sensorGroup = new THREE.Group();
  const sensorBodyMat = track(
    new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.sensorBody, roughness: 0.35, metalness: 0.45 }),
  );
  const sensorHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.18, 0.36)), sensorBodyMat);
  sensorHead.position.set(0, CHAMBER_ROOF_Y - 0.1, -0.2);
  sensorGroup.add(sensorHead);

  const sensorConeMat = track(
    new THREE.MeshBasicMaterial({
      color: SCENE_PALETTE.sensorBeamNormal,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const sensorCone = new THREE.Mesh(track(new THREE.ConeGeometry(0.85, 1, 20, 1, true)), sensorConeMat);
  sensorCone.position.set(0, CHAMBER_ROOF_Y - 0.7, -0.2);
  sensorGroup.add(sensorCone);

  const sensorProbeCable = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.03, 0.03, 3.3, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0x1e293b })),
  );
  sensorProbeCable.position.set(-2.3, CHAMBER_FLOOR_Y + 1.75, -0.4);
  sensorGroup.add(sensorProbeCable);
  tagSubsystem(sensorGroup, "level-sensor");
  root.add(sensorGroup);

  // 6. Submersible Multi-Pump Station (P1, P2, P3)
  const pumpStationGroup = new THREE.Group();
  const pumpBodyMat = track(
    new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.pumpBody, roughness: 0.4, metalness: 0.55 }),
  );
  const pipeMat = track(
    new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.pipeSteel, roughness: 0.45, metalness: 0.6 }),
  );

  interface PumpVisual {
    ringMat: THREE.MeshStandardMaterial;
    impeller: THREE.Group;
  }
  const pumpVisuals: PumpVisual[] = [];
  const pumpXs = [-1.4, 0.0, 1.4];

  for (const px of pumpXs) {
    const pGroup = new THREE.Group();
    pGroup.position.set(px, CHAMBER_FLOOR_Y + 0.44, -0.4);

    const motor = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.32, 0.68, 16)), pumpBodyMat);
    motor.castShadow = true;
    pGroup.add(motor);

    const ringMat = track(
      new THREE.MeshStandardMaterial({
        color: SCENE_PALETTE.pumpStandbyRing,
        emissive: SCENE_PALETTE.pumpStandbyRing,
        emissiveIntensity: 0.6,
      }),
    );
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.31, 0.045, 10, 20)), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.28;
    pGroup.add(ring);

    const impeller = new THREE.Group();
    impeller.position.set(0, -0.36, 0);
    const bladeGeo = track(new THREE.BoxGeometry(0.46, 0.04, 0.1));
    const bladeMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 }));
    const b1 = new THREE.Mesh(bladeGeo, bladeMat);
    const b2 = new THREE.Mesh(bladeGeo, bladeMat);
    b2.rotation.y = Math.PI / 2;
    impeller.add(b1, b2);
    pGroup.add(impeller);

    // Vertical riser pipe to manifold
    const riser = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.11, 1.85, 12)), pipeMat);
    riser.position.set(0, 1.25, 0);
    pGroup.add(riser);

    pumpStationGroup.add(pGroup);
    pumpVisuals.push({ ringMat, impeller });
  }

  // Collector header pipe across the 3 risers
  const manifold = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.16, 4.6, 16)), pipeMat);
  manifold.rotation.z = Math.PI / 2;
  manifold.position.set(0.9, -2.4, -0.4);
  pumpStationGroup.add(manifold);

  tagSubsystem(pumpStationGroup, "pump-station");
  root.add(pumpStationGroup);

  // 7. Non-Return (Check) Valve Manifold with Animated Mechanical Flapper
  const valveGroup = new THREE.Group();
  valveGroup.position.set(3.45, -2.4, -0.4);

  const valveGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.32,
      roughness: 0.15,
      metalness: 0.3,
    }),
  );
  const valveBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.85, 16)), valveGlassMat);
  valveBody.rotation.z = Math.PI / 2;
  valveGroup.add(valveBody);

  const flangeMat = track(new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.valveBrass, metalness: 0.7, roughness: 0.3 }));
  for (const fx of [-0.42, 0.42]) {
    const flange = new THREE.Mesh(track(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 16)), flangeMat);
    flange.rotation.z = Math.PI / 2;
    flange.position.x = fx;
    valveGroup.add(flange);
  }

  const flapperPivot = new THREE.Group();
  flapperPivot.position.set(-0.08, 0.22, 0);
  const flapperDisc = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16)), flangeMat);
  flapperDisc.rotation.z = Math.PI / 2;
  flapperDisc.position.set(0.08, -0.22, 0);
  flapperPivot.add(flapperDisc);
  valveGroup.add(flapperPivot);

  tagSubsystem(valveGroup, "non-return-valve");
  root.add(valveGroup);

  // 8. Pressurized Discharge Main & Retention Reservoir
  const dischargeGroup = new THREE.Group();
  const dischargeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(3.9, -2.4, -0.4),
    new THREE.Vector3(6.8, -2.1, -0.4),
    new THREE.Vector3(9.5, -1.5, -0.4),
    new THREE.Vector3(11.3, -1.25, -0.4),
  ]);
  const pipeTube = new THREE.Mesh(
    track(new THREE.TubeGeometry(dischargeCurve, 24, 0.16, 12, false)),
    track(
      new THREE.MeshStandardMaterial({
        color: SCENE_PALETTE.pipeSteel,
        transparent: true,
        opacity: 0.45,
        roughness: 0.35,
      }),
    ),
  );
  dischargeGroup.add(pipeTube);

  // Retention reservoir concrete basin & water
  const basinFloor = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 0.2, 4.2)), concreteMat);
  basinFloor.position.set(13.2, -2.5, -0.4);
  dischargeGroup.add(basinFloor);
  const basinBack = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 1.8, 0.22)), concreteMat);
  basinBack.position.set(13.2, -1.6, -2.4);
  dischargeGroup.add(basinBack);
  const basinRight = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 1.8, 4.2)), concreteMat);
  basinRight.position.set(15.5, -1.6, -0.4);
  dischargeGroup.add(basinRight);
  const basinLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 1.8, 4.2)), concreteMat);
  basinLeft.position.set(10.9, -1.6, -0.4);
  dischargeGroup.add(basinLeft);

  const pondWaterMat = track(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.waterChamber,
      transparent: true,
      opacity: 0.78,
      roughness: 0.1,
    }),
  );
  const pondWater = new THREE.Mesh(track(new THREE.BoxGeometry(4.35, 1, 3.75)), pondWaterMat);
  pondWater.position.set(13.2, -2.0, -0.4);
  dischargeGroup.add(pondWater);

  // Animated flow particles inside the discharge pipe
  const flowTracerMat = track(
    new THREE.MeshBasicMaterial({ color: SCENE_PALETTE.waterDischarge }),
  );
  const flowTracerGeo = track(new THREE.SphereGeometry(0.09, 8, 8));
  const flowTracers: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const sphere = new THREE.Mesh(flowTracerGeo, flowTracerMat);
    sphere.visible = false;
    dischargeGroup.add(sphere);
    flowTracers.push(sphere);
  }

  tagSubsystem(dischargeGroup, "discharge-network");
  root.add(dischargeGroup);

  // 9. PLC Control Cabinet & ATS Emergency Backup Power
  const plcGroup = new THREE.Group();
  plcGroup.position.set(3.2, 0.0, -5.0);

  const cabMat = track(new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.cabinetSteel, metalness: 0.45, roughness: 0.35 }));
  const cabinet = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 1.7, 0.7)), cabMat);
  cabinet.position.y = 0.85;
  cabinet.castShadow = true;
  plcGroup.add(cabinet);

  const hmiTex = createHmiCanvasTexture();
  track(hmiTex.texture);
  const hmiScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.82, 0.56)),
    track(
      new THREE.MeshBasicMaterial({
        map: hmiTex.texture,
      }),
    ),
  );
  hmiScreen.position.set(0, 1.15, 0.36);
  plcGroup.add(hmiScreen);

  const plcBeaconMat = track(
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.4 }),
  );
  const plcBeacon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 12)), plcBeaconMat);
  plcBeacon.position.set(0.35, 1.82, 0);
  plcGroup.add(plcBeacon);

  // Signal conduit linking PLC to sensor & pumps
  const conduitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.1, 0),
    new THREE.Vector3(-0.8, -0.5, 2.2),
    new THREE.Vector3(-2.8, -0.95, 4.7),
  ]);
  const conduit = new THREE.Mesh(
    track(new THREE.TubeGeometry(conduitCurve, 18, 0.04, 8, false)),
    track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 })),
  );
  plcGroup.add(conduit);
  tagSubsystem(plcGroup, "plc-controller");
  root.add(plcGroup);

  // ATS Emergency Backup Generator
  const backupGroup = new THREE.Group();
  backupGroup.position.set(5.4, 0.0, -5.2);
  const genBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 1.35, 1.05)),
    track(new THREE.MeshStandardMaterial({ color: SCENE_PALETTE.generatorBody, roughness: 0.5, metalness: 0.4 })),
  );
  genBody.position.y = 0.68;
  genBody.castShadow = true;
  backupGroup.add(genBody);

  const genStripe = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.14, 0.2, 1.07)),
    track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 })),
  );
  genStripe.position.y = 1.05;
  backupGroup.add(genStripe);

  const genBeaconMat = track(
    new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x64748b, emissiveIntensity: 0.3 }),
  );
  const genBeacon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 12)), genBeaconMat);
  genBeacon.position.set(-0.75, 1.48, 0);
  backupGroup.add(genBeacon);
  tagSubsystem(backupGroup, "backup-power");
  root.add(backupGroup);

  // 10. Animated Traffic Vehicles & UAE Ambulance
  const vehicles: TrafficVehicle[] = [];
  const specs: Array<{ color: number; laneZ: number; baseX: number; dir: 1 | -1; speed: number; amb: boolean }> = [
    { color: SCENE_PALETTE.carBodyA, laneZ: 1.75, baseX: -12, dir: 1, speed: 5.5, amb: false },
    { color: SCENE_PALETTE.carBodyB, laneZ: 1.75, baseX: 2, dir: 1, speed: 5.0, amb: false },
    { color: SCENE_PALETTE.carBodyC, laneZ: -1.75, baseX: 11, dir: -1, speed: 5.2, amb: false },
    { color: SCENE_PALETTE.ambulanceBody, laneZ: -1.75, baseX: -1, dir: -1, speed: 6.4, amb: true },
  ];
  for (const s of specs) {
    const built = buildVehicle(s.color, s.amb);
    if (s.dir === -1) built.group.rotation.y = Math.PI;
    built.group.position.set(s.baseX, roadElevationY(s.baseX), s.laneZ);
    root.add(built.group);
    vehicles.push({
      group: built.group,
      laneZ: s.laneZ,
      baseX: s.baseX,
      direction: s.dir,
      speed: s.speed,
      isAmbulance: s.amb,
      beaconLeft: built.beaconLeft,
      beaconRight: built.beaconRight,
    });
  }

  // 11. Volumetric Rain Streaks (LineSegments)
  const RAIN_COUNT = 900;
  const rainPositions = new Float32Array(RAIN_COUNT * 6);
  const rainSeeds = new Float32Array(RAIN_COUNT * 3);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainSeeds[i * 3 + 0] = (Math.random() - 0.5) * 32;
    rainSeeds[i * 3 + 1] = Math.random() * 14;
    rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * 16 - 1;
  }
  const rainGeo = track(new THREE.BufferGeometry());
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = track(
    new THREE.LineBasicMaterial({
      color: SCENE_PALETTE.rainStreak,
      transparent: true,
      opacity: 0.45,
    }),
  );
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  root.add(rainLines);

  // Selection highlight indicator ring
  const selectRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    }),
  );
  const selectRing = new THREE.Mesh(track(new THREE.RingGeometry(0.42, 0.56, 24)), selectRingMat);
  selectRing.rotation.x = -Math.PI / 2;
  selectRing.visible = false;
  root.add(selectRing);

  const labelAnchors: LabelAnchor[] = [
    { id: "drain-inlet", worldPos: new THREE.Vector3(-1.45, -0.15, 0.25) },
    { id: "level-sensor", worldPos: new THREE.Vector3(0, CHAMBER_ROOF_Y - 0.35, 0.85) },
    { id: "plc-controller", worldPos: new THREE.Vector3(3.2, 2.05, -5.0) },
    { id: "pump-station", worldPos: new THREE.Vector3(-0.7, CHAMBER_FLOOR_Y + 0.8, 0.75) },
    { id: "non-return-valve", worldPos: new THREE.Vector3(3.45, -2.15, 0.35) },
    { id: "discharge-network", worldPos: new THREE.Vector3(12.8, -0.45, -0.4) },
    { id: "backup-power", worldPos: new THREE.Vector3(5.4, 1.75, -5.2) },
  ];

  let lastUiTextKey = "";

  function updateFromSimulation(
    sim: SimulationState,
    elapsedSec: number,
    xrayEarth: boolean,
    isDark: boolean,
    selectedSubsystem: SubsystemId | null,
  ): void {
    // Soil xray opacity
    soilMat.opacity = xrayEarth ? 0.24 : 0.78;

    // Road wetness reflection & flood layer
    const stormRatio = Math.min(1, sim.controls.rainfallMmHr / 110);
    roadMat.roughness = 0.72 - stormRatio * 0.45;
    roadMat.color.setHex(stormRatio > 0.25 ? SCENE_PALETTE.asphaltWet : SCENE_PALETTE.asphaltDry);

    if (sim.roadWaterDepthCm > 0.25) {
      roadWaterMesh.visible = true;
      const depthM = Math.min(0.45, sim.roadWaterDepthCm / 100);
      roadWaterMesh.scale.y = Math.max(0.4, depthM / 0.08);
      roadWaterMesh.position.y = -0.42 + depthM * 0.5;
      roadWaterMat.opacity = 0.55 + 0.15 * Math.sin(elapsedSec * 2.5);
    } else {
      roadWaterMesh.visible = false;
    }

    // Drain inlet debris & waterfall streams
    const clogFrac = sim.controls.grateClogPct / 100;
    for (const debris of debrisMeshes) {
      debris.visible = clogFrac > 0.08;
      debris.scale.set(0.35 + clogFrac * 0.65, 0.5 + clogFrac * 1.4, 0.35 + clogFrac * 0.65);
    }
    const streamActive = sim.grateIntakeLps > 3;
    const streamRadius = Math.min(1.3, 0.25 + (sim.grateIntakeLps / 180) * 1.0);
    for (const stream of inflowStreams) {
      stream.visible = streamActive;
      stream.scale.set(streamRadius, 1, streamRadius);
    }

    // Wet well water height
    const waterH = Math.max(0.08, sim.wetWellLevelM);
    chamberWaterMesh.scale.y = waterH;
    chamberWaterMesh.position.y = CHAMBER_FLOOR_Y + waterH / 2;
    const waterTopY = CHAMBER_FLOOR_Y + waterH;
    waterSurfaceCap.position.y = waterTopY + Math.sin(elapsedSec * 3.4) * 0.012;

    // Ultrasonic/Radar sensor cone spans from sensor head down to water surface
    const coneH = Math.max(0.15, CHAMBER_ROOF_Y - 0.18 - waterTopY);
    sensorCone.visible = sim.controls.mode === "automated";
    sensorCone.scale.set(1, coneH, 1);
    sensorCone.position.y = waterTopY + coneH / 2;
    sensorConeMat.color.setHex(
      sim.sensors.sensorFaulted ? SCENE_PALETTE.sensorBeamFault : SCENE_PALETTE.sensorBeamNormal,
    );
    sensorConeMat.opacity = 0.18 + 0.1 * Math.abs(Math.sin(elapsedSec * 3));

    // Pumps rotation & status ring
    sim.pumps.forEach((pump, idx) => {
      const vis = pumpVisuals[idx];
      if (!vis) return;
      if (pump.state === "RUNNING") {
        vis.ringMat.color.setHex(SCENE_PALETTE.pumpActiveRing);
        vis.ringMat.emissive.setHex(SCENE_PALETTE.pumpActiveRing);
        vis.ringMat.emissiveIntensity = 1.1;
        vis.impeller.rotation.y = elapsedSec * 18;
      } else if (pump.state === "FAULT") {
        vis.ringMat.color.setHex(SCENE_PALETTE.pumpFaultRing);
        vis.ringMat.emissive.setHex(SCENE_PALETTE.pumpFaultRing);
        vis.ringMat.emissiveIntensity = 1.2;
      } else {
        vis.ringMat.color.setHex(SCENE_PALETTE.pumpStandbyRing);
        vis.ringMat.emissive.setHex(SCENE_PALETTE.pumpStandbyRing);
        vis.ringMat.emissiveIntensity = 0.3;
      }
    });

    // Non-return check valve flapper angle
    if (sim.checkValveState === "OPEN_FORWARD") {
      flapperPivot.rotation.z = THREE.MathUtils.lerp(flapperPivot.rotation.z, 0.72, 0.18);
    } else if (sim.checkValveState === "BACKFLOW_SURGE") {
      flapperPivot.rotation.z = THREE.MathUtils.lerp(flapperPivot.rotation.z, -0.52, 0.18);
    } else {
      flapperPivot.rotation.z = THREE.MathUtils.lerp(flapperPivot.rotation.z, 0, 0.22);
    }

    // Discharge flow tracer spheres along curve
    const isBackflow = sim.backflowLps > 1;
    const activePipeFlow = isBackflow ? sim.backflowLps : sim.totalDischargeLps;
    if (activePipeFlow > 1) {
      flowTracerMat.color.setHex(isBackflow ? SCENE_PALETTE.waterBackflow : SCENE_PALETTE.waterDischarge);
      const speed = 0.18 + Math.min(1.2, activePipeFlow / 180);
      flowTracers.forEach((sphere, idx) => {
        sphere.visible = true;
        let u = ((elapsedSec * speed + idx / flowTracers.length) % 1 + 1) % 1;
        if (isBackflow) u = 1 - u;
        dischargeCurve.getPoint(u, sphere.position);
      });
    } else {
      for (const sphere of flowTracers) sphere.visible = false;
    }

    // Retention pond water level
    const pondH = 0.2 + (sim.retentionPondPct / 100) * 1.3;
    pondWater.scale.y = pondH;
    pondWater.position.y = -2.4 + pondH / 2;

    // PLC & Backup Generator beacons
    if (sim.controls.mode === "legacy") {
      plcBeaconMat.color.setHex(0x64748b);
      plcBeaconMat.emissive.setHex(0x64748b);
      plcBeaconMat.emissiveIntensity = 0.1;
    } else if (sim.maintenanceRequired || sim.trafficStatus === "FLOOD_DIVERT") {
      plcBeaconMat.color.setHex(0xf43f5e);
      plcBeaconMat.emissive.setHex(0xf43f5e);
      plcBeaconMat.emissiveIntensity = 1.2 + 0.6 * Math.sin(elapsedSec * 7);
    } else if (sim.pumps.some((p) => p.state === "RUNNING")) {
      plcBeaconMat.color.setHex(0x38bdf8);
      plcBeaconMat.emissive.setHex(0x38bdf8);
      plcBeaconMat.emissiveIntensity = 1.3;
    } else {
      plcBeaconMat.color.setHex(0x22c55e);
      plcBeaconMat.emissive.setHex(0x22c55e);
      plcBeaconMat.emissiveIntensity = 0.9;
    }

    if (sim.powerSource === "BACKUP_GENERATOR") {
      genBeaconMat.color.setHex(0x22c55e);
      genBeaconMat.emissive.setHex(0x22c55e);
      genBeaconMat.emissiveIntensity = 1.3;
    } else if (sim.powerSource === "ATS_TRANSFERRING") {
      genBeaconMat.color.setHex(0xf59e0b);
      genBeaconMat.emissive.setHex(0xf59e0b);
      genBeaconMat.emissiveIntensity = 1.4;
    } else {
      genBeaconMat.color.setHex(0x64748b);
      genBeaconMat.emissive.setHex(0x64748b);
      genBeaconMat.emissiveIntensity = 0.25;
    }

    // Traffic & Ambulance movement (halts outside flood zone when road depth >= 12cm!)
    const flooded = sim.roadWaterDepthCm >= 12;
    const slow = sim.roadWaterDepthCm >= 4;
    for (const v of vehicles) {
      const speedMult = flooded ? 0 : slow ? 0.45 : 1;
      let vx = v.baseX + v.direction * elapsedSec * v.speed * speedMult;
      // Wrap cleanly within [-16, 16]
      vx = ((((vx + 16) % 32) + 32) % 32) - 16;
      if (flooded) {
        // Park vehicles outside the flooded depression to visually illustrate corridor blockage
        vx = v.direction === 1 ? -9.5 + (v.baseX % 3) : 9.5 + (v.baseX % 3);
      }
      v.group.position.set(vx, roadElevationY(vx), v.laneZ);
      if (v.isAmbulance && v.beaconLeft && v.beaconRight) {
        const flash = Math.sin(elapsedSec * 12) > 0;
        (v.beaconLeft.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 2.2 : 0.3;
        (v.beaconRight.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.3 : 2.2;
      }
    }

    // Rain particle streak animation
    const rainFrac = Math.min(1, sim.controls.rainfallMmHr / 120);
    const activeRainCount = Math.floor(RAIN_COUNT * rainFrac);
    rainLines.visible = activeRainCount > 0;
    if (activeRainCount > 0) {
      const arr = rainGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < RAIN_COUNT; i++) {
        if (i >= activeRainCount) {
          arr[i * 6 + 1] = -999;
          arr[i * 6 + 4] = -999;
          continue;
        }
        const sx = rainSeeds[i * 3 + 0];
        const sy = ((rainSeeds[i * 3 + 1] - elapsedSec * (14 + rainFrac * 10)) % 14 + 14) % 14 - 0.5;
        const sz = rainSeeds[i * 3 + 2];
        arr[i * 6 + 0] = sx;
        arr[i * 6 + 1] = sy;
        arr[i * 6 + 2] = sz;
        arr[i * 6 + 3] = sx - 0.14;
        arr[i * 6 + 4] = sy - 0.72;
        arr[i * 6 + 5] = sz;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    // Update CanvasTextures only when telemetry text changes significantly
    const textKey = `${sim.trafficStatus}|${sim.roadWaterDepthCm.toFixed(0)}|${sim.wetWellLevelM.toFixed(1)}|${sim.pumps.filter((p) => p.state === "RUNNING").length}|${sim.powerSource}|${isDark}`;
    if (textKey !== lastUiTextKey) {
      lastUiTextKey = textKey;

      // VMS Road Sign
      const vc = vmsTex.ctx;
      vc.fillStyle = "#091118";
      vc.fillRect(0, 0, 512, 160);
      vc.strokeStyle = sim.trafficStatus === "FLOOD_DIVERT" ? "#f43f5e" : sim.trafficStatus === "CAUTION" ? "#fbbf24" : "#22c55e";
      vc.lineWidth = 6;
      vc.strokeRect(6, 6, 500, 148);
      vc.fillStyle = vc.strokeStyle;
      vc.font = "bold 36px monospace";
      vc.textAlign = "center";
      const vmsLine1 =
        sim.trafficStatus === "FLOOD_DIVERT"
          ? "FLOOD ALERT · DIVERT"
          : sim.trafficStatus === "CAUTION"
            ? "WET ROAD · CAUTION"
            : "UNDERPASS CLEAR";
      vc.fillText(vmsLine1, 256, 72);
      vc.fillStyle = "#e2e8f0";
      vc.font = "26px monospace";
      vc.fillText(
        `SURFACE: ${sim.roadWaterDepthCm.toFixed(1)} CM  |  RAIN: ${Math.round(sim.controls.rainfallMmHr)} MM/H`,
        256,
        122,
      );
      vmsTex.texture.needsUpdate = true;

      // Cabinet HMI Screen
      const hc = hmiTex.ctx;
      hc.fillStyle = "#0a1622";
      hc.fillRect(0, 0, 256, 192);
      hc.fillStyle = "#38bdf8";
      hc.font = "bold 20px monospace";
      hc.fillText("PLC-01 SCADA", 16, 32);
      hc.fillStyle = "#f1f5f9";
      hc.font = "18px monospace";
      hc.fillText(`LVL: ${sim.wetWellLevelM.toFixed(2)} m`, 16, 74);
      hc.fillText(
        `PUMPS: ${sim.pumps.filter((p) => p.state === "RUNNING").length}/3 ON`,
        16,
        108,
      );
      hc.fillText(`OUT: ${Math.round(sim.totalDischargeLps)} L/s`, 16, 142);
      hc.fillStyle = sim.powerSource === "GRID" ? "#4ade80" : "#fbbf24";
      hc.fillText(`PWR: ${sim.powerSource}`, 16, 174);
      hmiTex.texture.needsUpdate = true;
    }

    // Selected subsystem ground/anchor pulse ring
    const selectedAnchor = labelAnchors.find((a) => a.id === selectedSubsystem);
    if (selectedAnchor) {
      selectRing.visible = true;
      selectRing.position.set(selectedAnchor.worldPos.x, selectedAnchor.worldPos.y - 0.15, selectedAnchor.worldPos.z);
      const pulse = 1 + 0.18 * Math.sin(elapsedSec * 4.5);
      selectRing.scale.set(pulse, pulse, 1);
    } else {
      selectRing.visible = false;
    }
  }

  function dispose(): void {
    for (const item of disposables) {
      item.dispose();
    }
  }

  return {
    root,
    labelAnchors,
    updateFromSimulation,
    dispose,
  };
}
