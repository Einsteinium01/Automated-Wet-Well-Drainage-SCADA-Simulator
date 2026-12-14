/**
 * WebGL / Three.js scene colors are separated from DOM CSS tokens because Three.js
 * materials consume numeric RGB colors inside WebGL shaders rather than CSS variables.
 * Theme-sensitive sky/fog values respond dynamically to light vs dark presentation mode.
 */
export const SCENE_PALETTE = {
  skyDarkClear: 0x0e1924,
  skyDarkStorm: 0x070d14,
  skyLightClear: 0xc8dbea,
  skyLightStorm: 0x6f8496,

  sandSoilTop: 0x9c8260,
  sandSoilMid: 0x6f5940,
  sandSoilDeep: 0x45372a,
  concreteChamber: 0x64748b,
  concreteRim: 0x94a3b8,
  asphaltDry: 0x262f38,
  asphaltWet: 0x161e26,
  roadLineWhite: 0xe2e8f0,
  roadLineAmber: 0xf59e0b,
  uaeTowerLimestone: 0xd6cab8,
  uaeTowerGlass: 0x38617a,
  palmTrunk: 0x7c5a3c,
  palmFrond: 0x2f7d4a,

  waterChamber: 0x0ea5e9,
  waterRoad: 0x38bdf8,
  waterDischarge: 0x22d3ee,
  waterBackflow: 0xf43f5e,

  pumpBody: 0x1e3a5f,
  pumpActiveRing: 0x22c55e,
  pumpStandbyRing: 0x64748b,
  pumpFaultRing: 0xf43f5e,

  sensorBody: 0xd97706,
  sensorBeamNormal: 0x38bdf8,
  sensorBeamFault: 0xf59e0b,

  pipeSteel: 0x475569,
  valveBrass: 0xc28e2b,
  cabinetSteel: 0xcbd5e1,
  generatorBody: 0x334155,
  debrisBrown: 0x78552b,
  rainStreak: 0xa5d8ff,

  carBodyA: 0xe2e8f0,
  carBodyB: 0x3b82f6,
  carBodyC: 0x94a3b8,
  ambulanceBody: 0xf8fafc,
  ambulanceStripe: 0xe11d48,
} as const;
