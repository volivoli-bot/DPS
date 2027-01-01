/**
 * Every gameplay, physics, AI, render, and economy tunable lives here.
 * Change values in this file only — other modules read from GAME_CONFIG.
 */
export const GAME_CONFIG = {
  /** Logical camera viewport. The canvas letterboxes to this aspect. */
  view: {
    width: 1280,
    height: 720,
  },

  world: {
    /** Wider than the view so the camera can pan across the island. */
    width: 2560,
    height: 840,
  },

  loop: {
    /** Fixed physics step in seconds. Hint, live shell, and AI all use this. */
    fixedDt: 1 / 120,
    maxFrameDt: 0.05,
  },

  rng: {
    defaultSeed: 'dps',
  },

  match: {
    roundsToWin: 2,
    maxRounds: 3,
    /** Tanks per side. Owner will confirm 1, 3, or 4. Default stays 1. */
    tanksPerSide: 1,
  },

  turn: {
    /** Player turn clock in seconds (MOVE + AIM). 0 disables. */
    timerSeconds: 45,
    /** After this many completed turns, sudden-death water rises. */
    suddenDeathAfterTurns: 20,
    waterRisePx: 20,
  },

  tank: {
    maxHp: 100,
    width: 46,
    height: 18,
    hitRadius: 18,
    barrelLength: 28,
    barrelWidth: 5,
    /** Rest offset: tank center sits this many px above the surface. */
    groundOffset: 24,
    moveSpeed: 90,
    fuelPerTurn: 120,
    maxSlopeDeg: 50,
    slopeSampleDx: 4,
    fallGravity: 980,
    fallDamageThresholdPx: 48,
    fallDamagePerPx: 0.35,
    offMapMargin: 40,
  },

  aim: {
    minAngleDeg: 0,
    maxAngleDeg: 180,
    defaultPlayerAngleDeg: 52,
    defaultAiAngleDeg: 128,
    angleStepDeg: 1,
    minPower: 10,
    maxPower: 100,
    defaultPower: 78,
    powerStep: 1,
    /** Pointer drag: pixels of pull that equal 100% power. */
    dragFullPowerPx: 180,
  },

  power: {
    /** Muzzle speed at minPower / maxPower (px/s). */
    minSpeed: 220,
    maxSpeed: 1040,
  },

  physics: {
    gravity: 520,
    /** Hard cap so a runaway shell cannot loop forever. */
    maxFlightSeconds: 10,
    /** Max travel per collision sample. Must stay below thinnest terrain. */
    maxSubstepPx: 1,
    /** Ignore the firing tank until the shell has left this radius. */
    muzzleClearancePx: 22,
  },

  wind: {
    enabled: true,
    min: 0.6,
    max: 3.4,
    /** Horizontal acceleration (px/s²) per wind unit. */
    accelPerUnit: 22,
  },

  hint: {
    /** Fraction of the predicted arc drawn as dots. */
    arcFraction: 0.25,
    dotSpacingPx: 10,
    dotRadius: 2.2,
    /**
     * GDD: hint ignores wind on purpose (skill). With M1 wind.max = 0 the
     * hint still matches the live path exactly. Set false to preview wind.
     */
    ignoreWind: true,
  },

  weapon: {
    standard: {
      id: 'bazooka',
      craterRadius: 34,
      maxDamage: 42,
      /** Damage is maxDamage * (1 - dist/radius) ^ falloffExponent. */
      falloffExponent: 1,
      directHitBonusDamage: 8,
    },
  },

  weapons: {
    defaultId: 'bazooka',
    fuseMin: 1,
    fuseMax: 5,
    fuseDefault: 3,
    grenadeRestitution: 0.62,
    grenadeFriction: 0.86,
    clusterCount: 5,
    clusterSpread: 180,
    airstrikeCount: 5,
    airstrikeSpacing: 36,
    airstrikeHeight: 40,
    dynamiteFuse: 3,
    dynamiteOffset: 30,
    startAmmo: {
      bazooka: Infinity,
      grenade: 3,
      cluster: 2,
      airstrike: 1,
      dynamite: 2,
      teleport: 1,
    },
    list: {
      bazooka: {
        id: 'bazooka',
        name: 'Bazooka',
        wind: true,
        craterRadius: 34,
        maxDamage: 42,
        falloffExponent: 1,
        directHitBonusDamage: 8,
      },
      grenade: {
        id: 'grenade',
        name: 'Grenade',
        wind: true,
        craterRadius: 32,
        maxDamage: 40,
        falloffExponent: 1,
        directHitBonusDamage: 6,
      },
      cluster: {
        id: 'cluster',
        name: 'Cluster',
        wind: true,
        craterRadius: 30,
        maxDamage: 36,
        falloffExponent: 1,
        directHitBonusDamage: 4,
        child: {
          id: 'clusterling',
          craterRadius: 18,
          maxDamage: 18,
          falloffExponent: 1,
          directHitBonusDamage: 2,
        },
      },
      airstrike: {
        id: 'airstrike',
        name: 'Air strike',
        wind: false,
        craterRadius: 26,
        maxDamage: 28,
        falloffExponent: 1,
        directHitBonusDamage: 4,
      },
      dynamite: {
        id: 'dynamite',
        name: 'Dynamite',
        wind: false,
        craterRadius: 40,
        maxDamage: 48,
        falloffExponent: 1,
        directHitBonusDamage: 6,
      },
      teleport: {
        id: 'teleport',
        name: 'Teleport',
        wind: false,
        craterRadius: 0,
        maxDamage: 0,
        falloffExponent: 1,
        directHitBonusDamage: 0,
      },
    },
  },

  explosion: {
    particleCount: 26,
    smokeCount: 10,
    debrisCount: 12,
    particleSpeed: 240,
    particleLife: 0.55,
    smokeLife: 0.9,
    shakePx: 8,
    shakeSeconds: 0.28,
    flashSeconds: 0.12,
    ringSeconds: 0.35,
    scorchRadiusScale: 1.15,
    muzzleSeconds: 0.08,
  },

  terrain: {
    minSurfaceY: 220,
    maxSurfaceY: 620,
    baseHeight: 430,
    octaves: [
      { wavelength: 520, amplitude: 90 },
      { wavelength: 240, amplitude: 48 },
      { wavelength: 110, amplitude: 22 },
      { wavelength: 48, amplitude: 10 },
    ],
    spawnPadWidth: 70,
    spawnPadBlend: 36,
    playerSpawnX: 500,
    aiSpawnX: 2060,
    strataBandPx: 18,
    /**
     * Island maps keep caves, overhangs, and floating islets, so dirt does
     * not collapse into a heightmap column after a crater.
     */
    collapseColumns: false,
    waterMargin: 240,
    islandThickness: 168,
    caveCount: 3,
    isletCount: 2,
    bridgeGap: 150,
    girderThickness: 10,
  },

  water: {
    /** Resting waterline. Tanks that touch it are destroyed. */
    levelY: 742,
    deep: '#163a66',
    mid: '#1f5f96',
    foam: '#9fd4ff',
  },

  knockback: {
    radiusScale: 1.85,
    impulse: 420,
    upwardBias: 160,
    gravity: 980,
    groundFriction: 0.82,
    airDrag: 0.995,
    restSpeed: 18,
    maxSeconds: 2.4,
    stepDt: 1 / 120,
  },

  camera: {
    followLerp: 6,
    returnLerp: 4,
    shellLookAhead: 40,
    minZoom: 0.55,
    maxZoom: 1.9,
    defaultZoom: 1.22,
    /** Short landscape phones start closer so tanks stay readable. */
    phoneDefaultZoom: 1.55,
    phoneMaxHeight: 500,
    wheelZoomStep: 0.08,
    panDragPx: 8,
  },

  render: {
    maxDpr: 3,
    outline: '#1d1b2e',
    outlineWidth: 4,
    tankScale: 2,
    skyTop: '#2a1d4a',
    skyMid: '#c4513a',
    skyBottom: '#f0a15a',
    sun: '#ffe08a',
    sunGlow: 'rgba(255, 196, 92, 0.35)',
    mountainFar: '#3b2f5c',
    duneMid: '#7a3f4f',
    cloud: 'rgba(255, 214, 196, 0.55)',
    terrain: '#c2703d',
    terrainDark: '#8a4a28',
    terrainDeep: '#5c3018',
    terrainLip: '#e9a15a',
    terrainHighlight: '#e9a15a',
    terrainRim: '#3a2218',
    rock: '#6d3b28',
    player: '#2ec4b6',
    playerDark: '#1a8a80',
    playerLight: '#7eefe4',
    enemy: '#e63946',
    enemyDark: '#9b2430',
    enemyLight: '#ff7a84',
    barrel: '#2a2438',
    tread: '#1a1724',
    shell: '#fff4c2',
    shellGlow: 'rgba(255, 220, 120, 0.55)',
    hint: 'rgba(255, 244, 214, 0.95)',
    hudBg: 'rgba(16, 18, 32, 0.78)',
    hudText: '#f4efe6',
    hpBack: '#2a2030',
    hpPlayer: '#3ddc84',
    hpEnemy: '#e63946',
    fuel: '#f4d35e',
    danger: '#e63946',
    water: '#1f5f96',
    waterDeep: '#163a66',
    waterFoam: '#9fd4ff',
    girder: '#8d93a3',
    girderDark: '#4d5362',
    smoke: 'rgba(70, 62, 78, 0.55)',
    flash: '#fff6d0',
  },

  ai: {
    difficulty: 'normal',
    thinkDelaySeconds: 0.55,
    aimPreviewSeconds: 0.7,
    angleMinDeg: 20,
    angleMaxDeg: 175,
    angleStepDeg: 3,
    powerMin: 40,
    powerMax: 100,
    powerStep: 4,
    /** Reject a candidate if predicted self-damage exceeds this. */
    maxSelfDamage: 0,
    /** Extra keep-out around own tank when scoring impact points. */
    selfSafeRadiusPx: 52,
    noise: {
      easy: { angleDeg: 8, powerPct: 15 },
      normal: { angleDeg: 4, powerPct: 7 },
      hard: { angleDeg: 1.5, powerPct: 3 },
    },
    moveChance: 0.35,
    moveFuelFraction: 0.45,
  },

  waves: {
    /** Agreed change: plane waves every 3 turns (both sides). */
    everyNTurns: 3,
    minPlanes: 3,
    maxPlanes: 5,
    speedMin: 88,
    speedMax: 150,
    altitudeMin: 64,
    altitudeMax: 168,
    hitRadius: 22,
    bomberChance: 0.34,
    carpetBombCount: 5,
    carpetBombSpacing: 52,
    carpetDelaySeconds: 1.4,
    bombGravity: 420,
    bombWeapon: {
      id: 'bomb',
      craterRadius: 28,
      maxDamage: 30,
      falloffExponent: 1,
      directHitBonusDamage: 4,
    },
  },

  objects: {
    barrelCount: 5,
    barrelRadius: 13,
    barrelWeapon: {
      id: 'barrel',
      craterRadius: 44,
      maxDamage: 50,
      falloffExponent: 1,
      directHitBonusDamage: 6,
    },
    mineCount: 6,
    mineRadius: 9,
    mineArmSeconds: 2,
    mineProximityPx: 38,
    mineTickSeconds: 1.15,
    mineWeapon: {
      id: 'mine',
      craterRadius: 30,
      maxDamage: 34,
      falloffExponent: 1,
      directHitBonusDamage: 4,
    },
    sceneryCount: 8,
    sceneryRadius: 16,
    crateEveryTurns: 1,
    crateRadius: 15,
    crateFallSpeed: 62,
    crateWindScale: 0.55,
    healthHeal: 25,
    coinCrateAmount: 15,
    spawnClearPx: 78,
    minSpacingPx: 46,
  },

  economy: {
    coinsPerDamageChunk: 5,
    coinsPerChunk: 1,
    directHitBonusCoins: 10,
    planeKillSmall: 10,
    planeKillBomber: 25,
    startingCoins: 0,
    upgradeMaxLevel: 3,
    upgrades: {
      armor: { cost: [20, 35, 55], hpPerLevel: 15 },
      engine: { cost: [18, 32, 50], fuelPerLevel: 25 },
      barrel: { cost: [16, 28, 44], hintArcPerLevel: 0.08 },
      stabilizer: { cost: [16, 28, 44], windResistPerLevel: 0.2 },
    },
    weapons: {
      standard: { cost: 0 },
      bigShot: { cost: 15, radiusScale: 1.6 },
      triple: { cost: 20, shots: 3, spreadDeg: 8 },
      digger: { cost: 12, damageScale: 0.35 },
      repair: { cost: 18, heal: 25 },
    },
  },

  shop: {
    /** Agreed change: shop opens at the start of each player turn, costs no action. */
    openAtPlayerTurnStart: true,
    costsAction: false,
  },

  input: {
    keyAngleSpeed: 42,
    keyPowerSpeed: 38,
    holdRepeatDelay: 0.28,
    holdRepeatRate: 0.07,
    buttonStepAngle: 2,
    buttonStepPower: 3,
  },
};

export function cloneConfig(overrides = {}) {
  return deepMerge(structuredClone(GAME_CONFIG), overrides);
}

function deepMerge(base, extra) {
  if (!extra || typeof extra !== 'object') return base;
  for (const key of Object.keys(extra)) {
    const value = extra[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      base[key] = deepMerge(base[key] ? { ...base[key] } : {}, value);
    } else {
      base[key] = value;
    }
  }
  return base;
}
