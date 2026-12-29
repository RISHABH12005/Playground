import {SpriteConfig} from './utils/helper';

/**
 * Distinct cinematic dual-timeline aesthetic theme for Echoes of Aether.
 */
export const THEME = {
  fontDisplay: "'Cinzel', Georgia, serif",
  fontUI: "'Chakra Petch', system-ui, sans-serif",
  present: {
    accent: '#56b8b0',
    accentSoft: '#9fd6d0',
    gold: '#c9a25e',
    emerald: '#5e9b76',
    surface: 'rgba(11, 17, 24, 0.88)',
    border: 'rgba(86, 184, 176, 0.42)',
    bgFallback: '#111d21',
    platformRim: '#b8c4a6',
    platformGhost: 'rgba(148, 196, 196, 0.26)',
    beam: '#d9eee9',
  },
  past: {
    accent: '#d69d52',
    accentSoft: '#e5c48e',
    violet: '#8e78a8',
    indigo: '#231c36',
    surface: 'rgba(18, 14, 24, 0.90)',
    border: 'rgba(201, 162, 94, 0.45)',
    bgFallback: '#16111e',
    platformRim: '#c9a268',
    platformGhost: 'rgba(214, 170, 108, 0.26)',
    beam: '#eed7ad',
  },
  danger: '#c9505c',
  dangerSoft: '#de7c83',
  ivory: '#ede4cf',
  gold: '#c9a25e',
  goldSoft: '#dec085',
  slate: '#0d131b',
};

export const CONFIG = {
  // Core template keys preserved
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },
  title: {
    value: 'Echoes of Aether',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1376,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 768,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // System Constants
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // Theme
  backgroundColor: {
    value: '#0b1420',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#22d3ee',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Chakra Petch', system-ui, sans-serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // Audio
  defaultMusicVolume: {
    value: 0.22,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.55,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // Platformer Physics (per-second units scaled cleanly for 1376x768)
  gravityRising: {
    value: 1580,
    type: 'number',
    label: 'Gravity (Rising)',
    group: 'Physics',
  },
  gravityFalling: {
    value: 2450,
    type: 'number',
    label: 'Gravity (Falling)',
    group: 'Physics',
  },
  gravityApex: {
    value: 920,
    type: 'number',
    label: 'Gravity (Apex Float)',
    group: 'Physics',
  },
  apexThreshold: {
    value: 110,
    type: 'number',
    label: 'Apex Velocity Threshold',
    group: 'Physics',
  },
  groundAccel: {
    value: 2900,
    type: 'number',
    label: 'Ground Acceleration',
    group: 'Physics',
  },
  groundDecel: {
    value: 2600,
    type: 'number',
    label: 'Ground Deceleration',
    group: 'Physics',
  },
  airAccel: {
    value: 1950,
    type: 'number',
    label: 'Air Acceleration',
    group: 'Physics',
  },
  airDecel: {
    value: 620,
    type: 'number',
    label: 'Air Deceleration',
    group: 'Physics',
  },
  playerMaxSpeedX: {
    value: 390,
    type: 'number',
    label: 'Player Run Speed',
    group: 'Physics',
  },
  skidDecel: {
    value: 4600,
    type: 'number',
    label: 'Skid Braking Force',
    group: 'Physics',
  },
  skidThreshold: {
    value: 60,
    type: 'number',
    label: 'Skid Threshold',
    group: 'Physics',
  },
  playerJumpForce: {
    value: -660,
    type: 'number',
    label: 'Jump Force',
    group: 'Physics',
  },
  playerDoubleJumpForce: {
    value: -595,
    type: 'number',
    label: 'Double Jump Force',
    group: 'Physics',
  },
  coyoteTimeGracePeriod: {
    value: 0.11,
    type: 'number',
    label: 'Coyote Time (s)',
    group: 'Physics',
  },
  jumpBufferPeriod: {
    value: 0.12,
    type: 'number',
    label: 'Jump Buffer (s)',
    group: 'Physics',
  },
  wallSlideMaxSpeed: {
    value: 155,
    type: 'number',
    label: 'Wall Slide Speed',
    group: 'Physics',
  },
  wallKickVx: {
    value: 420,
    type: 'number',
    label: 'Wall Kick Horizontal',
    group: 'Physics',
  },
  wallKickVy: {
    value: -640,
    type: 'number',
    label: 'Wall Kick Vertical',
    group: 'Physics',
  },
  dashSpeed: {
    value: 780,
    type: 'number',
    label: 'Phase Dash Speed',
    group: 'Physics',
  },
  dashDuration: {
    value: 0.18,
    type: 'number',
    label: 'Phase Dash Duration (s)',
    group: 'Physics',
  },
  dashCooldown: {
    value: 0.62,
    type: 'number',
    label: 'Phase Dash Cooldown (s)',
    group: 'Physics',
  },
  dashCost: {
    value: 15,
    type: 'number',
    label: 'Phase Dash Cost',
    group: 'Rules',
  },
  maxFallSpeed: {
    value: 980,
    type: 'number',
    label: 'Max Fall Speed',
    group: 'Physics',
  },
  cornerCorrectionThreshold: {
    value: 14,
    type: 'number',
    label: 'Corner Correction (px)',
    group: 'Physics',
  },
  tileSize: {
    value: 64,
    type: 'number',
    label: 'Tile Size',
    group: 'Physics',
  },

  // Rules & Combat
  maxHealth: {
    value: 5,
    type: 'number',
    label: 'Max Health',
    group: 'Rules',
  },
  maxEnergy: {
    value: 100,
    type: 'number',
    label: 'Max Aether Energy',
    group: 'Rules',
  },
  energyRegenRate: {
    value: 16,
    type: 'number',
    label: 'Energy Regen / s',
    group: 'Rules',
  },
  strikeEnergyGain: {
    value: 14,
    type: 'number',
    label: 'Energy Gain on Strike Hit',
    group: 'Rules',
  },
  pulseCost: {
    value: 35,
    type: 'number',
    label: 'Aether Pulse Cost',
    group: 'Rules',
  },
  pulseCooldown: {
    value: 1.1,
    type: 'number',
    label: 'Aether Pulse Cooldown (s)',
    group: 'Rules',
  },
  doubleJumpEnabled: {
    value: true,
    type: 'boolean',
    label: 'Double Jump',
    group: 'Rules',
  },
  echoShiftCooldown: {
    value: 0.18,
    type: 'number',
    label: 'Echo Shift Cooldown (s)',
    group: 'Rules',
  },
  playerAttackDamage: {
    value: 1,
    type: 'number',
    label: 'Blade Attack Damage',
    group: 'Rules',
  },
  pulseDamage: {
    value: 2,
    type: 'number',
    label: 'Aether Pulse Damage',
    group: 'Rules',
  },
  invulnDuration: {
    value: 1.0,
    type: 'number',
    label: 'Hit Invulnerability (s)',
    group: 'Rules',
  },
  totalLevels: {
    value: 5,
    type: 'number',
    label: 'Total Realms',
    group: 'Rules',
  },
  scorePerEnemy: {
    value: 150,
    type: 'number',
    label: 'Score Per Enemy',
    group: 'Rules',
  },
  scorePerRelic: {
    value: 400,
    type: 'number',
    label: 'Score Per Relic',
    group: 'Rules',
  },
  scorePerLore: {
    value: 120,
    type: 'number',
    label: 'Score Per Lore Tablet',
    group: 'Rules',
  },
  scorePerFragment: {
    value: 1000,
    type: 'number',
    label: 'Score Per Fragment',
    group: 'Rules',
  },
  scorePerBoss: {
    value: 1500,
    type: 'number',
    label: 'Score Per Boss',
    group: 'Rules',
  },
  bossHpPrism: {
    value: 14,
    type: 'number',
    label: 'Prism Sentinel HP',
    group: 'Rules',
  },
  bossHpSky: {
    value: 16,
    type: 'number',
    label: 'Sky Colossus HP',
    group: 'Rules',
  },
  bossHpSovereign: {
    value: 24,
    type: 'number',
    label: 'Sovereign Boss HP',
    group: 'Rules',
  },
  particleCapDesktop: {
    value: 120,
    type: 'number',
    label: 'Max Particles (Desktop)',
    group: 'Rules',
  },
  particleCapLowEnd: {
    value: 56,
    type: 'number',
    label: 'Max Particles (Mobile)',
    group: 'Rules',
  },

  // Controls (Touch Analog Shaping)
  touchDeadZone: {
    value: 0.14,
    type: 'number',
    label: 'Touch Stick Dead Zone',
    group: 'CONTROLS',
  },
  touchSteerExpo: {
    value: 1.5,
    type: 'number',
    label: 'Touch Stick Curve',
    group: 'CONTROLS',
  },
  steerRate: {
    value: 18,
    type: 'number',
    label: 'Stick Response Rate',
    group: 'CONTROLS',
  },
  steerReturnRate: {
    value: 24,
    type: 'number',
    label: 'Stick Return Rate',
    group: 'CONTROLS',
  },
  stickRadiusPx: {
    value: 60,
    type: 'number',
    label: 'Stick Radius (px)',
    group: 'CONTROLS',
  },
  autoAccelerateOnTouch: {
    value: false,
    type: 'boolean',
    label: 'Auto Accelerate on Touch',
    group: 'CONTROLS',
  },

  // Asset Dimensions & Aspect Ratios (derived from read_assets_metadata)
  assetBgWidth: {
    value: 1376,
    type: 'number',
    label: 'Background Width',
    group: 'ASSETS',
  },
  assetBgHeight: {
    value: 768,
    type: 'number',
    label: 'Background Height',
    group: 'ASSETS',
  },
  assetBgAspectRatio: {
    value: 1.792,
    type: 'number',
    label: 'Background Aspect Ratio',
    group: 'ASSETS',
  },
  assetStonePresentAspectRatio: {
    value: 1.078,
    type: 'number',
    label: 'Stone Block Present Ratio',
    group: 'ASSETS',
  },
  assetStonePresentWidth: {
    value: 64,
    type: 'number',
    label: 'Stone Block Present Width',
    group: 'ASSETS',
  },
  assetStonePresentHeight: {
    value: 59,
    type: 'number',
    label: 'Stone Block Present Height',
    group: 'ASSETS',
  },
  assetStonePastAspectRatio: {
    value: 1.027,
    type: 'number',
    label: 'Stone Block Past Ratio',
    group: 'ASSETS',
  },
  assetStonePastWidth: {
    value: 64,
    type: 'number',
    label: 'Stone Block Past Width',
    group: 'ASSETS',
  },
  assetStonePastHeight: {
    value: 62,
    type: 'number',
    label: 'Stone Block Past Height',
    group: 'ASSETS',
  },
  assetRuneBlockAspectRatio: {
    value: 0.989,
    type: 'number',
    label: 'Movable Rune Block Ratio',
    group: 'ASSETS',
  },
  assetRuneBlockWidth: {
    value: 56,
    type: 'number',
    label: 'Movable Rune Block Width',
    group: 'ASSETS',
  },
  assetRuneBlockHeight: {
    value: 57,
    type: 'number',
    label: 'Movable Rune Block Height',
    group: 'ASSETS',
  },
  assetHeroHeight: {
    value: 92,
    type: 'number',
    label: 'Guardian Hero Render Height',
    group: 'ASSETS',
  },
  assetHeroWidth: {
    value: 76,
    type: 'number',
    label: 'Guardian Hero Render Width',
    group: 'ASSETS',
  },
  assetHeroAspectRatio: {
    value: 0.777,
    type: 'number',
    label: 'Guardian Hero Aspect Ratio',
    group: 'ASSETS',
  },
  assetStalkerWidth: {
    value: 98,
    type: 'number',
    label: 'Hollow Stalker Width',
    group: 'ASSETS',
  },
  assetStalkerHeight: {
    value: 52,
    type: 'number',
    label: 'Hollow Stalker Height',
    group: 'ASSETS',
  },
  assetWispWidth: {
    value: 74,
    type: 'number',
    label: 'Shadow Wisp Width',
    group: 'ASSETS',
  },
  assetWispHeight: {
    value: 60,
    type: 'number',
    label: 'Shadow Wisp Height',
    group: 'ASSETS',
  },
  assetSentinelWidth: {
    value: 78,
    type: 'number',
    label: 'Rift Sentinel Width',
    group: 'ASSETS',
  },
  assetSentinelHeight: {
    value: 122,
    type: 'number',
    label: 'Rift Sentinel Height',
    group: 'ASSETS',
  },
  assetPrismBossWidth: {
    value: 196,
    type: 'number',
    label: 'Prism Sentinel Width',
    group: 'ASSETS',
  },
  assetPrismBossHeight: {
    value: 212,
    type: 'number',
    label: 'Prism Sentinel Height',
    group: 'ASSETS',
  },
  assetSkyBossWidth: {
    value: 196,
    type: 'number',
    label: 'Sky Colossus Hitbox Width',
    group: 'ASSETS',
  },
  assetSkyBossHeight: {
    value: 212,
    type: 'number',
    label: 'Sky Colossus Hitbox Height',
    group: 'ASSETS',
  },
  assetSkyBossDrawWidth: {
    value: 204,
    type: 'number',
    label: 'Sky Colossus Render Width',
    group: 'ASSETS',
  },
  assetSkyBossDrawHeight: {
    value: 236,
    type: 'number',
    label: 'Sky Colossus Render Height',
    group: 'ASSETS',
  },
  assetSovereignWidth: {
    value: 240,
    type: 'number',
    label: 'Sovereign Boss Width',
    group: 'ASSETS',
  },
  assetSovereignHeight: {
    value: 215,
    type: 'number',
    label: 'Sovereign Boss Height',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

export type ConfigKey = keyof typeof CONFIG;

export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

/**
 * Clamps and rounds audio volume to exact 2-decimal precision so range sliders
 * (`step="0.01"`) and displayed percentage labels never diverge for legacy saves
 * (e.g. `0.28` stays `0.28` / `28%`, never rounding thumb to `0.30`).
 */
export function normalizeVolume(raw: unknown, fallback: number): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
  const clamped = Math.max(0, Math.min(1, n));
  return Math.round(clamped * 100) / 100;
}

export type GraphicsQualityMode = 'auto' | 'low' | 'medium' | 'high';
export type EffectiveQualityTier = 'low' | 'medium' | 'high';

/**
 * Synchronously resolves the active graphics quality tier from the user's
 * selected mode and the runtime Auto adaptive tier (zero 1-frame lag).
 */
export function resolveEffectiveGraphicsTier(
  setting: GraphicsQualityMode | undefined,
  autoTier: EffectiveQualityTier,
): EffectiveQualityTier {
  if (!setting || setting === 'auto') return autoTier;
  return setting;
}

export const PRESETS = {};

export const REALM_NAMES = [
  'Whispering Forest',
  'Temple of Echoes',
  'Crystal Depths',
  'Broken Sky',
  'Citadel of Eternity',
] as const;

export const MEDAL_TARGETS_SEC: ReadonlyArray<{gold: number; silver: number}> = [
  {gold: 55, silver: 95},
  {gold: 75, silver: 125},
  {gold: 90, silver: 145},
  {gold: 95, silver: 155},
  {gold: 110, silver: 180},
];

export const AUDIO_TRACKS = {
  present: 'assets/audio/bgm_present_explore.mp3',
  past: 'assets/audio/bgm_past_mystery.mp3',
  boss: 'assets/audio/bgm_boss_citadel.mp3',
} as const;

export interface RelicCatalogEntry {
  id: string;
  levelNumber: number;
  name: string;
  era: 'present' | 'past' | 'both';
  summary: string;
  motif: 'leaf' | 'sun' | 'owl' | 'bell' | 'eye' | 'hourglass' | 'shard' | 'lantern' | 'prism' | 'feather' | 'compass' | 'storm' | 'crown' | 'key' | 'star';
}

export const RELIC_CATALOG: ReadonlyArray<RelicCatalogEntry> = [
  {id: 'r1_1', levelNumber: 1, name: 'Amber Fern Brooch', era: 'past', summary: 'A fossilized sprout shimmering with autumn dawn.', motif: 'leaf'},
  {id: 'r1_2', levelNumber: 1, name: 'Canopy Sun Dial', era: 'both', summary: 'Tracks two seasons passing over the same bough.', motif: 'sun'},
  {id: 'r1_3', levelNumber: 1, name: 'Whispering Owl Seal', era: 'past', summary: 'Carved charm once carried by forest wardens.', motif: 'owl'},
  {id: 'r2_1', levelNumber: 2, name: 'Bronze Echo Bell', era: 'present', summary: 'Rings a second note half a heartbeat before silence.', motif: 'bell'},
  {id: 'r2_2', levelNumber: 2, name: 'Oculus of Dawn', era: 'both', summary: 'Gilded lens used to align the sanctum sun-beams.', motif: 'eye'},
  {id: 'r2_3', levelNumber: 2, name: 'Twin-Sand Vial', era: 'past', summary: 'Golden dust flows upward whenever the past returns.', motif: 'hourglass'},
  {id: 'r3_1', levelNumber: 3, name: 'Amethyst Resonance Shard', era: 'past', summary: 'Hums softly when held near fractured stone.', motif: 'shard'},
  {id: 'r3_2', levelNumber: 3, name: 'Miner’s Astral Lantern', era: 'past', summary: 'Lit by trapped starlight beneath the cavern roof.', motif: 'lantern'},
  {id: 'r3_3', levelNumber: 3, name: 'Crown of Refraction', era: 'both', summary: 'Splits a single beam into present and memory.', motif: 'prism'},
  {id: 'r4_1', levelNumber: 4, name: 'Gale-Forged Plume', era: 'past', summary: 'A metallic feather buoyant above thunderclouds.', motif: 'feather'},
  {id: 'r4_2', levelNumber: 4, name: 'Sky-Ruin Astrolabe', era: 'past', summary: 'Charts islands that drifted free after the fracture.', motif: 'compass'},
  {id: 'r4_3', levelNumber: 4, name: 'Tempest Fulcrum', era: 'both', summary: 'Holds quiet calm inside a howling lightning arc.', motif: 'storm'},
  {id: 'r5_1', levelNumber: 5, name: 'Diadem of Unity', era: 'both', summary: 'Worn by the Keeper who wove both timelines.', motif: 'crown'},
  {id: 'r5_2', levelNumber: 5, name: 'Eternity Latchkey', era: 'past', summary: 'Unlocks doors that exist only in recollection.', motif: 'key'},
  {id: 'r5_3', levelNumber: 5, name: 'First-Light Star', era: 'both', summary: 'An unbroken ember from before the Spire split.', motif: 'star'},
];

export const BIOME_PALETTES = {
  forest: {
    present: {
      bodyTop: '#373e3c',
      bodyMid: '#232929',
      bodyBot: '#101618',
      turf: '#4c6649',
      turfDark: '#263626',
      mossLight: '#6c8561',
      rim: '#9eb092',
      bevel: '#566059',
      mortar: 'rgba(10, 14, 14, 0.56)',
      vein: 'rgba(122, 152, 118, 0.22)',
      vine: '#344c33',
      root: '#3b3027',
      accent: '#56b8b0',
    },
    past: {
      bodyTop: '#453832',
      bodyMid: '#2a2222',
      bodyBot: '#130e14',
      turf: '#855c35',
      turfDark: '#472f1c',
      mossLight: '#ab7f4b',
      rim: '#cca872',
      bevel: '#69564b',
      mortar: 'rgba(14, 9, 10, 0.58)',
      vein: 'rgba(182, 134, 78, 0.22)',
      vine: '#5e3d24',
      root: '#3a2920',
      accent: '#d69d52',
    },
  },
  temple: {
    present: {
      bodyTop: '#73604a',
      bodyMid: '#4c3e2f',
      bodyBot: '#1f1914',
      turf: '#a89069',
      turfDark: '#69553a',
      mossLight: '#c4af88',
      rim: '#dac8a3',
      bevel: '#947f62',
      mortar: 'rgba(26, 18, 12, 0.50)',
      vein: 'rgba(218, 194, 148, 0.20)',
      vine: '#526149',
      root: '#5e4b36',
      accent: '#56b8b0',
    },
    past: {
      bodyTop: '#413754',
      bodyMid: '#272036',
      bodyBot: '#120e1e',
      turf: '#8f6b40',
      turfDark: '#4f3924',
      mossLight: '#b38b59',
      rim: '#cbb082',
      bevel: '#625478',
      mortar: 'rgba(12, 8, 22, 0.56)',
      vein: 'rgba(196, 158, 98, 0.24)',
      vine: '#69587a',
      root: '#4a3d52',
      accent: '#d69d52',
    },
  },
  crystal: {
    present: {
      bodyTop: '#2a3d45',
      bodyMid: '#18262e',
      bodyBot: '#0b1318',
      turf: '#3b626c',
      turfDark: '#1c353d',
      mossLight: '#6c9aa3',
      rim: '#9ec4c9',
      bevel: '#45616b',
      mortar: 'rgba(7, 13, 18, 0.58)',
      vein: 'rgba(116, 188, 194, 0.30)',
      vine: '#569ca3',
      root: '#22363d',
      accent: '#56b8b0',
    },
    past: {
      bodyTop: '#382a4a',
      bodyMid: '#20172e',
      bodyBot: '#0d0916',
      turf: '#624c7d',
      turfDark: '#332547',
      mossLight: '#9178ad',
      rim: '#bfa7d4',
      bevel: '#5c4673',
      mortar: 'rgba(9, 5, 16, 0.60)',
      vein: 'rgba(176, 138, 204, 0.28)',
      vine: '#8a6fa8',
      root: '#362647',
      accent: '#d69d52',
    },
  },
  sky: {
    present: {
      bodyTop: '#6c7278',
      bodyMid: '#464d56',
      bodyBot: '#1f2630',
      turf: '#9ea199',
      turfDark: '#636661',
      mossLight: '#cac7b8',
      rim: '#ded8c6',
      bevel: '#90969c',
      mortar: 'rgba(18, 24, 32, 0.48)',
      vein: 'rgba(218, 210, 188, 0.20)',
      vine: '#5b7268',
      root: '#4e545c',
      accent: '#78b0c9',
    },
    past: {
      bodyTop: '#352f3d',
      bodyMid: '#1f1b26',
      bodyBot: '#0d0a14',
      turf: '#6e5842',
      turfDark: '#3b2e23',
      mossLight: '#9c7d57',
      rim: '#c4a678',
      bevel: '#574c63',
      mortar: 'rgba(10, 7, 16, 0.60)',
      vein: 'rgba(196, 136, 86, 0.26)',
      vine: '#5a434a',
      root: '#352a36',
      accent: '#d69d52',
    },
  },
  citadel: {
    present: {
      bodyTop: '#787162',
      bodyMid: '#4e4840',
      bodyBot: '#211f21',
      turf: '#b3a78f',
      turfDark: '#6e6553',
      mossLight: '#d4cab4',
      rim: '#e3dbc8',
      bevel: '#a08c68',
      mortar: 'rgba(22, 18, 16, 0.48)',
      vein: 'rgba(186, 152, 92, 0.28)',
      vine: '#7a6c4e',
      root: '#5e5340',
      accent: '#56b8b0',
    },
    past: {
      bodyTop: '#312642',
      bodyMid: '#1b1429',
      bodyBot: '#0a0714',
      turf: '#6e5638',
      turfDark: '#3d2f22',
      mossLight: '#a68758',
      rim: '#c9a96f',
      bevel: '#5e4b73',
      mortar: 'rgba(8, 5, 16, 0.62)',
      vein: 'rgba(206, 168, 96, 0.28)',
      vine: '#7d623b',
      root: '#3d2e47',
      accent: '#d69d52',
    },
  },
} as const;
