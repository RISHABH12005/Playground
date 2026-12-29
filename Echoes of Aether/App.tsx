// tslint:disable
/* eslint-disable */
import {
  BookOpen,
  Check,
  Clock,
  Compass,
  Heart,
  HelpCircle,
  Maximize2,
  Menu,
  Minimize2,
  Play,
  RotateCw,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AUDIO_TRACKS,
  getConfig,
  MEDAL_TARGETS_SEC,
  normalizeVolume,
  REALM_NAMES,
  RELIC_CATALOG,
  resolveEffectiveGraphicsTier,
  THEME,
} from './constants';
import {LEVELS} from './levels';
import {
  applyRelicPickup,
  clampSovereignArenaX,
  computeMovingPlatformOffset,
  computeScoreOnDeath,
  consumeAetherWard,
  findInteractableBlock,
  getGateCollisionRect,
  isBossBodyContactHazardActive,
  isGateOpen,
  LORE_INTERACT_RADIUS,
  PlateWithGrace,
  PRISM_INTERACT_RADIUS,
  PYLON_PULSE_DURATION,
  reconcilePlatesAndGatesOnRespawn,
  RELIC_SURGE_CD_MULT,
  RELIC_SURGE_ENERGY_REGEN_BONUS,
  resetBlockToSpawn,
  resetTransientRealmBuffs,
  SOVEREIGN_HOVER_AMPLITUDE,
  stepGateState,
  stepPressurePlates,
  tryAwardEnemyKill,
} from './puzzleLogic';
import {PowerDemoPreview} from './PowerDemoPreview';
import {RelicMedalSvg} from './RelicArt';
import {
  clearPlatformRenderCache,
  EffectiveQuality,
  renderWorld,
  SpritePack,
} from './renderWorld';
import {SpriteAnimationState, SpriteRenderer} from './SpriteRenderer';
import {
  ASSETS_MANIFEST,
  FRAGMENT_SPRITE_CONFIG,
  HERO_SPRITE_CONFIG,
  LANTERN_SPRITE_CONFIG,
  LORE_SPRITE_CONFIG,
  ORB_SPRITE_CONFIG,
  PLATE_SPRITE_CONFIG,
  PORTAL_SPRITE_CONFIG,
  PRISM_BOSS_SPRITE_CONFIG,
  PRISM_PROP_SPRITE_CONFIG,
  PYLON_SPRITE_CONFIG,
  RELIC_SPRITE_CONFIG,
  SENTINEL_SPRITE_CONFIG,
  SKY_COLOSSUS_BOSS_SPRITE_CONFIG,
  SOVEREIGN_BOSS_SPRITE_CONFIG,
  STALKER_SPRITE_CONFIG,
  THORNS_SPRITE_CONFIG,
  WISP_SPRITE_CONFIG,
} from './sprites';
import {
  approach,
  createTouchState,
  FloatingStick,
  HoldButton,
  shapeAxis,
  TapButton,
  TouchState,
  useTouchMode,
  useTouchReset,
} from './TouchControls';
import {
  AfterimageState,
  BeamSegment,
  BossState,
  CheckpointState,
  CollectibleState,
  ConduitPylonState,
  ControlLayoutPreset,
  EnemyState,
  FloatingTextState,
  GraphicsQuality,
  HazardState,
  InputMode,
  LevelDef,
  LoreTabletState,
  MedalTier,
  MirrorPrismState,
  MovableBlockState,
  ParticleState,
  PlatformState,
  PlayerState,
  PortalState,
  ProjectileState,
  SaveProgress,
  ShockwaveState,
  Timeline,
  TutorialCueDef,
} from './types';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  clamp,
  createFixedStepper,
  formatTime,
  gameAudio,
  GameState,
  MenuOverlay,
  useAssets,
  useIsMobile,
  usePageVisibility,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
} from './utils/usePlayground';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

const SAVE_KEY = 'echoes_of_aether_save_v1';

// Compact custom fantasy SVG glyphs (zero invalid icon imports!)
function GlyphSun({size = 12}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" fill="currentColor" />
      <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" />
    </svg>
  );
}
function GlyphMoon({size = 12}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  );
}
function GlyphGem({size = 12}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 4h12l4 5-10 11L2 9l4-5Z" fill="currentColor" fillOpacity="0.25" />
      <path d="M2 9h20M12 20 8 9l4-5 4 5-4 11Z" />
    </svg>
  );
}
function GlyphJump({size = 20}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V6M6 12l6-6 6 6" />
      <path d="M7 21h10" strokeOpacity="0.55" />
    </svg>
  );
}
function GlyphSword({size = 19}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
      <path d="M13 19l6-6M16 16l4 4M19 21l2-2" />
    </svg>
  );
}
function GlyphDash({size = 17}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9h10M2 14h13M13 6l6 6-6 6" />
    </svg>
  );
}
function GlyphPulse({size = 17}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" fill="currentColor" />
      <circle cx="12" cy="12" r="7" strokeOpacity="0.85" />
      <circle cx="12" cy="12" r="10.5" strokeOpacity="0.45" strokeDasharray="3 3" />
    </svg>
  );
}
function GlyphShift({size = 17}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 3l4 4-4 4" />
      <path d="M3 11V9a2 2 0 0 1 2-2h16" />
      <path d="M7 21l-4-4 4-4" />
      <path d="M21 13v2a2 2 0 0 1-2 2H3" />
    </svg>
  );
}

// Delicate antique-gold ornamental rule for mature dark-fantasy headers
function OrnamentDivider({className = ''}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 220 12"
      className={`w-full max-w-[200px] h-3 text-[#c9a25e]/60 ${className}`}
      fill="none"
      aria-hidden="true">
      <path d="M4 6H92" stroke="currentColor" strokeWidth="0.9" />
      <path d="M128 6H216" stroke="currentColor" strokeWidth="0.9" />
      <circle cx="110" cy="6" r="2.2" fill="currentColor" />
      <path d="M98 6L110 2L122 6L110 10L98 6Z" stroke="currentColor" strokeWidth="0.9" />
    </svg>
  );
}

const DEFAULT_SAVE: SaveProgress = {
  unlockedLevel: 1,
  lastPlayedLevel: 1,
  completedLevels: {},
  bestTimes: {},
  medals: {},
  relicsFound: {},
  loreRead: {},
  reducedMotion: false,
  screenShake: true,
  highContrastOutlines: false,
  graphicsQuality: 'auto',
  masterVolume: 0.9,
  musicVolume: 0.28,
  sfxVolume: 0.65,
  controlSize: 1.0,
  controlOpacity: 0.72,
  controlPreset: 'balanced',
  controlOffsetX: 0,
  controlOffsetY: 0,
  haptics: true,
  assistMode: false,
  completedTutorials: {},
};

// Streamlined, sequential interactive tutorial flow for Realm 1 + context cues
const TUTORIAL_CUES: ReadonlyArray<TutorialCueDef> = [
  {
    id: 'tut_move',
    levelNumber: 1,
    x: 160,
    y: 620,
    radius: 260,
    action: 'move',
    title: 'Move',
    cue: 'Cross the sanctuary',
    keyHint: 'A / D',
    touchHint: 'Stick',
    padHint: 'LS',
  },
  {
    id: 'tut_jump',
    levelNumber: 1,
    x: 340,
    y: 620,
    radius: 260,
    action: 'jump',
    title: 'Double Jump',
    cue: 'Tap again mid-air',
    keyHint: 'Space / W',
    touchHint: 'JUMP',
    padHint: 'A',
  },
  {
    id: 'tut_interact',
    levelNumber: 1,
    x: 520,
    y: 610,
    radius: 170,
    action: 'interact',
    title: 'Lore & Relics',
    cue: 'Inspect nearby',
    keyHint: 'F',
    touchHint: 'Tap',
    padHint: 'LT',
  },
  {
    id: 'tut_shift',
    levelNumber: 1,
    x: 690,
    y: 620,
    radius: 280,
    action: 'shift',
    title: 'Echo Shift',
    cue: 'Ghost = Past ledge',
    keyHint: 'E / Shift',
    touchHint: 'SHIFT',
    padHint: 'Y',
  },
  {
    id: 'tut_checkpoint',
    levelNumber: 1,
    x: 1180,
    y: 560,
    radius: 180,
    action: 'checkpoint',
    title: 'Lantern Saved',
    cue: 'Heals & saves spot',
    keyHint: 'Walk Past',
    touchHint: 'Walk Past',
    padHint: 'Walk Past',
  },
  {
    id: 'tut_strike',
    levelNumber: 1,
    x: 1320,
    y: 560,
    radius: 280,
    action: 'strike',
    title: 'Strike',
    cue: '+14 Energy on hit',
    keyHint: 'J / Click',
    touchHint: 'STRIKE',
    padHint: 'X',
  },
  {
    id: 'tut_dash',
    levelNumber: 1,
    x: 1580,
    y: 580,
    radius: 320,
    action: 'dash',
    title: 'Phase Dash',
    cue: '15 Energy · Dodge',
    keyHint: 'K / R-Click',
    touchHint: 'DASH',
    padHint: 'B',
  },
  {
    id: 'tut_pulse',
    levelNumber: 1,
    x: 1900,
    y: 560,
    radius: 360,
    action: 'pulse',
    title: 'Aether Pulse',
    cue: '35 Energy · Break guard',
    keyHint: 'L / C / U',
    touchHint: 'PULSE',
    padHint: 'RB',
  },
  {
    id: 'tut_block',
    levelNumber: 1,
    x: 2480,
    y: 560,
    radius: 300,
    action: 'block',
    title: 'Push Monolith',
    cue: 'Hold plate to unseal',
    keyHint: 'Push →',
    touchHint: 'Push →',
    padHint: 'Push →',
  },
  {
    id: 'tut_r2_chain',
    levelNumber: 2,
    x: 560,
    y: 620,
    radius: 190,
    action: 'chain',
    title: 'Echo Crossing',
    cue: 'Jump → Double Jump → Mid-air Echo Shift',
    keyHint: 'Space ×2 → E',
    touchHint: 'JUMP ×2 → SHIFT',
    padHint: 'A ×2 → Y',
  },
  {
    id: 'tut_prism',
    levelNumber: 2,
    x: 2640,
    y: 560,
    radius: 240,
    action: 'prism',
    title: 'Mirror Prism',
    cue: 'Aim ray into pylon',
    keyHint: 'F',
    touchHint: 'Tap',
    padHint: 'LT',
  },
];

// Ring-buffer pool capacities (prevents GC pauses during heavy combat)
const PARTICLE_POOL_MAX = 128;
const TEXT_POOL_MAX = 24;
const AFTERIMAGE_POOL_MAX = 16;

const VALID_RELIC_IDS = new Set<string>(RELIC_CATALOG.map((r) => r.id));
const VALID_LORE_IDS = new Set<string>(
  LEVELS.flatMap((l) => l.lore.map((lt) => lt.id)),
);
const VALID_TUTORIAL_IDS = new Set<string>(TUTORIAL_CUES.map((t) => t.id));
const VALID_QUALITY = new Set<GraphicsQuality>(['auto', 'low', 'medium', 'high']);
const VALID_MEDALS = new Set<MedalTier>(['bronze', 'silver', 'gold']);

function finiteClamp(raw: unknown, min: number, max: number, fallback: number): number {
  return typeof raw === 'number' && Number.isFinite(raw)
    ? clamp(raw, min, max)
    : fallback;
}

function filterBoolMap(raw: unknown, validIds: Set<string>): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (val === true && validIds.has(key)) {
      out[key] = true;
    }
  }
  return out;
}

function loadSaveProgress(): SaveProgress {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return {...DEFAULT_SAVE};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {...DEFAULT_SAVE};
    }
    const obj = parsed as Partial<Record<keyof SaveProgress, unknown>>;

    const completedLevels: Record<number, boolean> = {};
    let maxCompleted = 0;
    if (
      obj.completedLevels &&
      typeof obj.completedLevels === 'object' &&
      !Array.isArray(obj.completedLevels)
    ) {
      for (const [k, v] of Object.entries(obj.completedLevels as Record<string, unknown>)) {
        const n = Number(k);
        if (v === true && Number.isInteger(n) && n >= 1 && n <= LEVELS.length) {
          completedLevels[n] = true;
          if (n > maxCompleted) maxCompleted = n;
        }
      }
    }

    const rawUnlocked = Number(obj.unlockedLevel);
    const baseUnlocked =
      Number.isFinite(rawUnlocked) && rawUnlocked >= 1
        ? Math.floor(rawUnlocked)
        : 1;
    const unlockedLevel = clamp(
      Math.max(baseUnlocked, Math.min(LEVELS.length, maxCompleted + 1)),
      1,
      LEVELS.length,
    );

    const rawLast = Number(obj.lastPlayedLevel);
    const lastPlayedLevel = clamp(
      Number.isFinite(rawLast) && rawLast >= 1 ? Math.floor(rawLast) : unlockedLevel,
      1,
      unlockedLevel,
    );

    const bestTimes: Record<number, number> = {};
    if (obj.bestTimes && typeof obj.bestTimes === 'object' && !Array.isArray(obj.bestTimes)) {
      for (const [k, v] of Object.entries(obj.bestTimes as Record<string, unknown>)) {
        const n = Number(k);
        if (
          Number.isInteger(n) &&
          n >= 1 &&
          n <= LEVELS.length &&
          typeof v === 'number' &&
          Number.isFinite(v) &&
          v > 0
        ) {
          bestTimes[n] = v;
        }
      }
    }

    const medals: Record<number, MedalTier> = {};
    if (obj.medals && typeof obj.medals === 'object' && !Array.isArray(obj.medals)) {
      for (const [k, v] of Object.entries(obj.medals as Record<string, unknown>)) {
        const n = Number(k);
        if (
          Number.isInteger(n) &&
          n >= 1 &&
          n <= LEVELS.length &&
          typeof v === 'string' &&
          VALID_MEDALS.has(v as MedalTier)
        ) {
          medals[n] = v as MedalTier;
        }
      }
    }

    const graphicsQuality =
      typeof obj.graphicsQuality === 'string' &&
      VALID_QUALITY.has(obj.graphicsQuality as GraphicsQuality)
        ? (obj.graphicsQuality as GraphicsQuality)
        : DEFAULT_SAVE.graphicsQuality;

    return {
      unlockedLevel,
      lastPlayedLevel,
      completedLevels,
      bestTimes,
      medals,
      relicsFound: filterBoolMap(obj.relicsFound, VALID_RELIC_IDS),
      loreRead: filterBoolMap(obj.loreRead, VALID_LORE_IDS),
      reducedMotion: Boolean(obj.reducedMotion),
      screenShake: obj.screenShake !== false,
      highContrastOutlines: Boolean(obj.highContrastOutlines),
      graphicsQuality,
      masterVolume: normalizeVolume(obj.masterVolume, DEFAULT_SAVE.masterVolume ?? 0.9),
      musicVolume: normalizeVolume(obj.musicVolume, DEFAULT_SAVE.musicVolume ?? 0.28),
      sfxVolume: normalizeVolume(obj.sfxVolume, DEFAULT_SAVE.sfxVolume ?? 0.65),
      controlSize: finiteClamp(obj.controlSize, 0.75, 1.35, DEFAULT_SAVE.controlSize ?? 1.0),
      controlOpacity: finiteClamp(obj.controlOpacity, 0.3, 1, DEFAULT_SAVE.controlOpacity ?? 0.72),
      controlPreset:
        obj.controlPreset === 'compact' ||
        obj.controlPreset === 'balanced' ||
        obj.controlPreset === 'wide'
          ? obj.controlPreset
          : DEFAULT_SAVE.controlPreset,
      controlOffsetX: finiteClamp(obj.controlOffsetX, 0, 56, DEFAULT_SAVE.controlOffsetX ?? 0),
      controlOffsetY: finiteClamp(obj.controlOffsetY, 0, 56, DEFAULT_SAVE.controlOffsetY ?? 0),
      haptics: obj.haptics !== false,
      assistMode: Boolean(obj.assistMode),
      completedTutorials: filterBoolMap(obj.completedTutorials, VALID_TUTORIAL_IDS),
    };
  } catch {
    return {...DEFAULT_SAVE};
  }
}

function writeSaveProgress(save: SaveProgress) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

function computeMedal(levelNumber: number, timeSec: number): MedalTier {
  const target = MEDAL_TARGETS_SEC[levelNumber - 1] ?? {gold: 90, silver: 150};
  if (timeSec <= target.gold) return 'gold';
  if (timeSec <= target.silver) return 'silver';
  return 'bronze';
}

function medalRank(m: MedalTier | undefined): number {
  if (m === 'gold') return 3;
  if (m === 'silver') return 2;
  if (m === 'bronze') return 1;
  return 0;
}

function rectOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function makeAnim(action: string): SpriteAnimationState {
  return {currentAction: action, currentFrame: 0, timer: 0};
}

function setAnim(state: SpriteAnimationState, action: string): void {
  if (state.currentAction !== action) {
    state.currentAction = action;
    state.currentFrame = 0;
    state.timer = 0;
  }
}

function resetAnim(state: SpriteAnimationState, action: string): void {
  state.currentAction = action;
  state.currentFrame = 0;
  state.timer = 0;
}

function createSpritePack(): SpritePack {
  return {
    hero: new SpriteRenderer(HERO_SPRITE_CONFIG),
    stalker: new SpriteRenderer(STALKER_SPRITE_CONFIG),
    wisp: new SpriteRenderer(WISP_SPRITE_CONFIG),
    sentinel: new SpriteRenderer(SENTINEL_SPRITE_CONFIG),
    prismBoss: new SpriteRenderer(PRISM_BOSS_SPRITE_CONFIG),
    skyColossusBoss: new SpriteRenderer(SKY_COLOSSUS_BOSS_SPRITE_CONFIG),
    sovereignBoss: new SpriteRenderer(SOVEREIGN_BOSS_SPRITE_CONFIG),
    fragment: new SpriteRenderer(FRAGMENT_SPRITE_CONFIG),
    relic: new SpriteRenderer(RELIC_SPRITE_CONFIG),
    lantern: new SpriteRenderer(LANTERN_SPRITE_CONFIG),
    portal: new SpriteRenderer(PORTAL_SPRITE_CONFIG),
    prismProp: new SpriteRenderer(PRISM_PROP_SPRITE_CONFIG),
    pylon: new SpriteRenderer(PYLON_SPRITE_CONFIG),
    plate: new SpriteRenderer(PLATE_SPRITE_CONFIG),
    thorns: new SpriteRenderer(THORNS_SPRITE_CONFIG),
    orb: new SpriteRenderer(ORB_SPRITE_CONFIG),
    lore: new SpriteRenderer(LORE_SPRITE_CONFIG),
  };
}

/**
 * Safely requests fullscreen + landscape orientation lock inside a user gesture.
 * Gracefully no-ops on browsers that don't support locking (e.g., iOS Safari).
 */
function tryLockLandscape() {
  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (typeof orient?.lock === 'function') {
      void orient.lock('landscape').catch(() => {});
    }
  } catch {
    // Graceful fallback when unsupported
  }
}

/**
 * Landscape-optimized adaptive world-to-screen zoom.
 * Ensures generous upcoming horizontal obstacles AND vertical headroom on
 * short landscape phones (667x375, 740x360, 844x390, 915x412), tablets, and desktops.
 */
function computeAdaptiveZoom(
  viewportW: number,
  viewportH: number,
  bossActive: boolean,
  reducedMotion: boolean,
): number {
  const safeW = Math.max(320, viewportW);
  const safeH = Math.max(240, viewportH);
  let baseZoom = clamp(Math.min(safeH / 690, safeW / 1180), 0.44, 1.46);
  if (bossActive && !reducedMotion) {
    baseZoom *= 0.92;
  }
  return baseZoom;
}

/**
 * Finds the supporting solid platform top surface (`platform.y`) directly beneath `(cx, approxBottomY)`
 * and returns `surfaceY - entityHeight` so grounded props/characters sit EXACTLY flush (`+0px` gap!).
 */
function snapEntityToPlatform(
  platforms: PlatformState[],
  cx: number,
  origY: number,
  entityH: number,
  timeline: 'both' | 'present' | 'past' = 'both',
): number {
  const origBottom = origY + entityH;
  let bestDist = 72;
  let snappedY = origY;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.kind === 'gate') continue;
    if (timeline !== 'both' && p.timeline !== 'both' && p.timeline !== timeline) {
      continue;
    }
    if (cx < p.x - 4 || cx > p.x + p.w + 4) continue;
    const dist = Math.abs(p.y - origBottom);
    if (dist <= bestDist) {
      bestDist = dist;
      snappedY = p.y - entityH;
    }
  }
  return snappedY;
}

type PlateStateExtended = PlateWithGrace;

interface SolidEntry {
  x: number;
  y: number;
  w: number;
  h: number;
  ref: PlatformState;
}

interface WorldSimulation {
  level: LevelDef;
  time: number;
  levelTimer: number;
  timeline: Timeline;
  /** Smoothly interpolated visual cross-fade float: 0 = Present, 1 = Past */
  timelineBlend: number;
  timelineBlendFrom: number;
  timelineTransitionT: number;
  shiftCooldown: number;
  shiftFlashTimer: number;
  hitStopTimer: number;
  shakeTrauma: number;
  camX: number;
  camY: number;
  camZoom: number;
  hintHighlightTimer: number;
  nextProjId: number;
  nextAttackId: number;
  platforms: PlatformState[];
  platformById: Map<string, PlatformState>;
  solidScratch: SolidEntry[];
  blocks: MovableBlockState[];
  plates: PlateStateExtended[];
  prisms: MirrorPrismState[];
  pylons: ConduitPylonState[];
  beams: BeamSegment[];
  beamDirtyKey: string;
  poweredPylons: Set<string>;
  pylonPulseTimers: Record<string, number>;
  hazards: HazardState[];
  checkpoints: CheckpointState[];
  collectibles: CollectibleState[];
  loreTablets: LoreTabletState[];
  portal: PortalState | null;
  enemies: EnemyState[];
  boss: BossState | null;
  player: PlayerState;
  playerGroundY: number | null;
  ridingPlatformId: string | null;
  wallCoyoteTimer: number;
  lastWallDir: -1 | 0 | 1;
  projectiles: ProjectileState[];
  particles: ParticleState[];
  particleCursor: number;
  floatingTexts: FloatingTextState[];
  textCursor: number;
  afterimages: AfterimageState[];
  afterimageCursor: number;
  shockwaves: ShockwaveState[];
  relicsThisRun: number;
  rewardedEnemyIds: Set<string>;
  checkpointScore: number;
  bossActiveForMusic: boolean;
  lastDeniedAt: number;
  lastEmptyPlateHintAt: number;
  assistBonusGranted: boolean;
}

function buildWorld(
  level: LevelDef,
  existingRelics: Record<string, boolean>,
  existingLore: Record<string, boolean>,
  assistActive: boolean,
  initialScore = 0,
): WorldSimulation {
  const maxHp = (getConfig('maxHealth') as number) + (assistActive ? 2 : 0);
  const maxEnergy = getConfig('maxEnergy') as number;

  const platforms: PlatformState[] = level.platforms.map((p) => ({
    ...p,
    ox: p.x,
    oy: p.y,
    vx: 0,
    vy: 0,
    openProgress: 0,
  }));

  const platformById = new Map<string, PlatformState>();
  for (const p of platforms) platformById.set(p.id, p);

  const playerH = 76;
  const startX = level.spawnX;
  const startY = snapEntityToPlatform(
    platforms,
    startX + 20,
    level.spawnY,
    playerH,
    'both',
  );

  const portalH = 124;
  const portalW = 76;
  const portalX = startX - 52;
  const portal: PortalState = {
    x: portalX,
    y: snapEntityToPlatform(
      platforms,
      portalX + portalW / 2,
      startY + playerH - portalH,
      portalH,
      'both',
    ),
    w: portalW,
    h: portalH,
    animState: makeAnim('idle'),
  };

  const blockW = getConfig('assetRuneBlockWidth') as number;
  const blockH = getConfig('assetRuneBlockHeight') as number;
  const blocks: MovableBlockState[] = level.blocks.map((b) => {
    const sy = snapEntityToPlatform(
      platforms,
      b.x + blockW / 2,
      b.y,
      blockH,
      b.timeline,
    );
    return {
      ...b,
      y: sy,
      w: blockW,
      h: blockH,
      vx: 0,
      vy: 0,
      ox: b.x,
      oy: sy,
    };
  });

  const plates: PlateStateExtended[] = level.plates.map((p) => ({
    ...p,
    y: snapEntityToPlatform(platforms, p.x + 48, p.y, 22, p.timeline),
    w: 96,
    h: 22,
    active: false,
    graceTimer: 0,
    animState: makeAnim('idle'),
  }));

  const prisms: MirrorPrismState[] = level.prisms.map((p) => ({
    ...p,
    y: snapEntityToPlatform(platforms, p.x + 39, p.y, 84, p.timeline),
    w: 78,
    h: 84,
    angleIndex: p.initialIndex,
    animState: makeAnim('idle'),
  }));

  const pylons: ConduitPylonState[] = level.pylons.map((p) => ({
    ...p,
    y: snapEntityToPlatform(platforms, p.x + 22, p.y, 92, p.timeline),
    w: 44,
    h: 92,
    powered: false,
    animState: makeAnim('idle'),
  }));

  const hazards: HazardState[] = level.hazards.map((h) => ({
    ...h,
    y: snapEntityToPlatform(platforms, h.x + h.w / 2, h.y, 38, h.timeline),
    h: 38,
    animState: makeAnim('idle'),
  }));

  const checkpoints: CheckpointState[] = level.checkpoints.map((cp) => {
    const sy = snapEntityToPlatform(platforms, cp.x + 21, cp.y, 100, 'both');
    return {
      ...cp,
      y: sy,
      w: 42,
      h: 100,
      lit: false,
      spawnX: cp.x,
      spawnY: sy + 100 - playerH,
      animState: makeAnim('idle'),
    };
  });

  const collectibles: CollectibleState[] = [
    ...level.relics.map((r, i) => ({
      id: r.id,
      kind: 'relic' as const,
      x: r.x,
      y: r.y,
      w: 44,
      h: 58,
      collected: Boolean(existingRelics[r.id]),
      alreadyRecovered: Boolean(existingRelics[r.id]),
      timeline: r.timeline,
      bobPhase: i * 1.3,
      animState: makeAnim('idle'),
    })),
    {
      id: `frag_${level.levelNumber}`,
      kind: 'fragment' as const,
      x: level.fragment.x - 42,
      y: level.fragment.y - 34,
      w: 84,
      h: 64,
      collected: false,
      timeline: 'both',
      bobPhase: 0.4,
      animState: makeAnim('idle'),
    },
  ];

  const loreTablets: LoreTabletState[] = level.lore.map((lt) => ({
    ...lt,
    y: snapEntityToPlatform(platforms, lt.x + 20, lt.y, 92, 'both'),
    w: 40,
    h: 92,
    read: Boolean(existingLore[lt.id]),
    animState: makeAnim('idle'),
  }));

  const enemies: EnemyState[] = level.enemies.map((e) => {
    const isWisp = e.kind === 'wisp';
    const isSentinel = e.kind === 'sentinel';
    const w = isWisp ? 60 : isSentinel ? 54 : 84;
    const h = isWisp ? 50 : isSentinel ? 104 : 44;
    const hp = isSentinel ? 5 : isWisp ? 2 : 3;
    const sy = isWisp
      ? e.y
      : snapEntityToPlatform(platforms, e.x + w / 2, e.y, h, e.timeline);
    return {
      ...e,
      y: sy,
      w,
      h,
      vx: isWisp ? 85 : isSentinel ? 65 : 115,
      vy: 0,
      hp,
      maxHp: hp,
      baseY: sy,
      facing: 'right',
      baseFacing: 'right',
      alive: true,
      dyingTimer: 0,
      state: 'patrol',
      stateTimer: 0,
      hurtFlash: 0,
      attackCooldown: isWisp ? 1.5 : 1.2,
      stunTimer: 0,
      turnPauseTimer: 0,
      hitId: -1,
      animState: makeAnim(isWisp ? 'idle' : 'walk'),
    };
  });

  let boss: BossState | null = null;
  if (level.boss) {
    const b = level.boss;
    const maxBossHp =
      b.kind === 'sovereign'
        ? (getConfig('bossHpSovereign') as number)
        : b.kind === 'sky'
          ? (getConfig('bossHpSky') as number)
          : (getConfig('bossHpPrism') as number);
    const bw =
      b.kind === 'sovereign'
        ? (getConfig('assetSovereignWidth') as number)
        : b.kind === 'sky'
          ? (getConfig('assetSkyBossWidth') as number)
          : (getConfig('assetPrismBossWidth') as number);
    const bh =
      b.kind === 'sovereign'
        ? (getConfig('assetSovereignHeight') as number)
        : b.kind === 'sky'
          ? (getConfig('assetSkyBossHeight') as number)
          : (getConfig('assetPrismBossHeight') as number);
    boss = {
      id: `boss_${b.kind}`,
      kind: b.kind,
      name: b.name,
      x: b.x,
      y: b.y,
      w: bw,
      h: bh,
      vx: 0,
      vy: 0,
      homeX: b.x,
      homeY: b.y,
      arenaMinX: b.arenaMinX,
      arenaMaxX: b.arenaMaxX,
      hp: maxBossHp,
      maxHp: maxBossHp,
      phase: 1,
      facing: 'left',
      baseFacing: 'left',
      active: false,
      defeated: false,
      dyingTimer: 0,
      state: 'idle',
      stateTimer: 1.2,
      attackPattern: 0,
      hurtFlash: 0,
      hitId: -1,
      shieldActive: false,
      shieldTimeline: 'past',
      telegraphKind: undefined,
      wardShatteredTimer: 0,
      animState: makeAnim('idle'),
    };
  }

  // Compact natural draped collar ribbon (6 nodes settling downward softly at rest)
  const scarfNodes = Array.from({length: 6}, (_, i) => ({
    x: startX + 16 - i * 0.6,
    y: startY + 24 + i * 4.4,
  }));

  const player: PlayerState = {
    x: startX,
    y: startY,
    w: 40,
    h: playerH,
    vx: 0,
    vy: 0,
    facing: 'right',
    hp: maxHp,
    maxHp,
    energy: maxEnergy,
    maxEnergy,
    grounded: true,
    wasGrounded: true,
    onWall: 0,
    jumpCount: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDir: 1,
    attackTimer: 0,
    attackCooldown: 0,
    attackCombo: 0,
    comboResetTimer: 0,
    attackId: 0,
    castTimer: 0,
    pulseCooldown: 0,
    invulnTimer: 0,
    hurtTimer: 0,
    deadTimer: 0,
    squashX: 1,
    squashY: 1,
    checkpointX: startX,
    checkpointY: startY,
    footstepTimer: 0,
    aetherWard: false,
    aetherSurgeTimer: 0,
    wardFlashTimer: 0,
    animState: makeAnim('idle'),
    scarf: scarfNodes,
  };

  // Pre-allocate ring buffers (zero GC churn during combat!)
  const particles: ParticleState[] = Array.from(
    {length: PARTICLE_POOL_MAX},
    () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      life: 0,
      maxLife: 1,
      color: '#fff',
      gravity: 0,
    }),
  );
  const floatingTexts: FloatingTextState[] = Array.from(
    {length: TEXT_POOL_MAX},
    () => ({
      x: 0,
      y: 0,
      vy: 0,
      text: '',
      color: '#fff',
      life: 0,
      maxLife: 1,
    }),
  );
  const afterimages: AfterimageState[] = Array.from(
    {length: AFTERIMAGE_POOL_MAX},
    () => ({
      x: 0,
      y: 0,
      w: 76,
      h: 92,
      facing: 'right',
      life: 0,
      maxLife: 0.22,
      color: '#22d3ee',
      animState: makeAnim('dash'),
    }),
  );

  return {
    level,
    time: 0,
    levelTimer: 0,
    timeline: level.initialTimeline,
    timelineBlend: level.initialTimeline === 'past' ? 1 : 0,
    timelineBlendFrom: level.initialTimeline === 'past' ? 1 : 0,
    timelineTransitionT: 1,
    shiftCooldown: 0,
    shiftFlashTimer: 0,
    hitStopTimer: 0,
    shakeTrauma: 0,
    camX: 0,
    camY: Math.max(0, level.height - 768),
    camZoom: 1,
    hintHighlightTimer: 0,
    nextProjId: 1,
    nextAttackId: 1,
    platforms,
    platformById,
    solidScratch: [],
    blocks,
    plates,
    prisms,
    pylons,
    beams: [],
    beamDirtyKey: '',
    poweredPylons: new Set<string>(),
    pylonPulseTimers: {},
    hazards,
    checkpoints,
    collectibles,
    loreTablets,
    portal,
    enemies,
    boss,
    player,
    playerGroundY: startY + playerH,
    ridingPlatformId: null,
    wallCoyoteTimer: 0,
    lastWallDir: 0,
    projectiles: [],
    particles,
    particleCursor: 0,
    floatingTexts,
    textCursor: 0,
    afterimages,
    afterimageCursor: 0,
    shockwaves: [],
    relicsThisRun: 0,
    rewardedEnemyIds: new Set<string>(),
    checkpointScore: initialScore,
    bossActiveForMusic: false,
    lastDeniedAt: 0,
    lastEmptyPlateHintAt: -10,
    assistBonusGranted: assistActive,
  };
}

function fillSolidPlatforms(world: WorldSimulation): SolidEntry[] {
  const out = world.solidScratch;
  out.length = 0;
  for (let i = 0; i < world.platforms.length; i++) {
    const p = world.platforms[i];
    if (p.kind === 'gate') {
      const rect = getGateCollisionRect(p);
      if (rect) {
        out.push({
          x: rect.x,
          y: rect.y,
          w: rect.w,
          h: rect.h,
          ref: p,
        });
      }
      continue;
    }
    if (p.timeline === 'both' || p.timeline === world.timeline) {
      out.push({x: p.x, y: p.y, w: p.w, h: p.h, ref: p});
    }
  }
  return out;
}

function findGroundBelow(
  solids: SolidEntry[],
  cx: number,
  feetY: number,
): number | null {
  let best: number | null = null;
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
    if (cx < s.x - 2 || cx > s.x + s.w + 2) continue;
    if (s.y >= feetY - 6 && (best === null || s.y < best)) {
      best = s.y;
    }
  }
  return best;
}

function spawnParticles(
  world: WorldSimulation,
  x: number,
  y: number,
  count: number,
  color: string,
  speed: number,
  gravity: number,
  capScale: number,
  size = 3.5,
) {
  const actualCount = Math.max(1, Math.round(count * capScale));
  const pool = world.particles;
  for (let i = 0; i < actualCount; i++) {
    const slot = pool[world.particleCursor];
    world.particleCursor = (world.particleCursor + 1) % PARTICLE_POOL_MAX;
    const ang = Math.random() * Math.PI * 2;
    const mag = (0.35 + Math.random() * 0.65) * speed;
    const maxLife = 0.26 + Math.random() * 0.32;
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(ang) * mag;
    slot.vy = Math.sin(ang) * mag - (gravity > 0 ? 55 : 0);
    slot.size = size * (0.6 + Math.random() * 0.65);
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.color = color;
    slot.gravity = gravity;
  }
}

function spawnFloatingText(
  world: WorldSimulation,
  x: number,
  y: number,
  text: string,
  color: string,
) {
  const slot = world.floatingTexts[world.textCursor];
  world.textCursor = (world.textCursor + 1) % TEXT_POOL_MAX;
  slot.x = x;
  slot.y = y;
  slot.vy = -48;
  slot.text = text;
  slot.color = color;
  slot.life = 1.0;
  slot.maxLife = 1.0;
}

function spawnAfterimage(world: WorldSimulation, p: PlayerState) {
  const slot = world.afterimages[world.afterimageCursor];
  world.afterimageCursor = (world.afterimageCursor + 1) % AFTERIMAGE_POOL_MAX;
  slot.x = p.x - 18;
  slot.y = p.y - 12;
  slot.w = getConfig('assetHeroWidth') as number;
  slot.h = getConfig('assetHeroHeight') as number;
  slot.facing = p.facing;
  slot.life = 0.2;
  slot.maxLife = 0.2;
  slot.color = THEME.present.accent;
  slot.animState.currentAction = p.animState.currentAction;
  slot.animState.currentFrame = p.animState.currentFrame;
  slot.animState.timer = p.animState.timer;
}

function updateLightBeamsIfDirty(world: WorldSimulation, solids: SolidEntry[]) {
  if (world.prisms.length === 0) return;
  let key = world.timeline;
  for (let i = 0; i < world.prisms.length; i++) {
    key += `:${world.prisms[i].angleIndex}`;
  }
  if (key === world.beamDirtyKey) return;
  world.beamDirtyKey = key;

  const beams: BeamSegment[] = [];
  const poweredPylons = world.poweredPylons;
  poweredPylons.clear();

  const activePrisms = world.prisms.filter(
    (p) => p.timeline === 'both' || p.timeline === world.timeline,
  );
  const activePylons = world.pylons.filter(
    (p) => p.timeline === 'both' || p.timeline === world.timeline,
  );

  for (const emitter of activePrisms) {
    if (!emitter.isEmitter) continue;
    let curX = emitter.x + emitter.w / 2;
    let curY = emitter.y + emitter.h * 0.48;
    let curAng = emitter.angles[emitter.angleIndex % emitter.angles.length] ?? 0;
    const visited = new Set<string>([emitter.id]);

    for (let bounce = 0; bounce < 5; bounce++) {
      const rad = (curAng * Math.PI) / 180;
      const dx = Math.cos(rad);
      const dy = Math.sin(rad);
      let bestDist = 920;
      let hitPrism: MirrorPrismState | null = null;
      let hitPylon: ConduitPylonState | null = null;

      for (const s of solids) {
        if (s.ref.kind === 'gate') continue;
        for (let d = 24; d < bestDist; d += 16) {
          const px = curX + dx * d;
          const py = curY + dy * d;
          if (px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.h) {
            bestDist = d;
            break;
          }
        }
      }

      for (const pr of activePrisms) {
        if (visited.has(pr.id)) continue;
        const pcx = pr.x + pr.w / 2;
        const pcy = pr.y + pr.h * 0.48;
        for (let d = 20; d < bestDist; d += 10) {
          const px = curX + dx * d;
          const py = curY + dy * d;
          if (Math.hypot(px - pcx, py - pcy) < 38) {
            bestDist = d;
            hitPrism = pr;
            hitPylon = null;
            break;
          }
        }
      }

      for (const py of activePylons) {
        const pcx = py.x + py.w / 2;
        const pcy = py.y + py.h * 0.42;
        for (let d = 20; d < bestDist; d += 10) {
          const rx = curX + dx * d;
          const ry = curY + dy * d;
          if (Math.hypot(rx - pcx, ry - pcy) < 44) {
            bestDist = d;
            hitPylon = py;
            hitPrism = null;
            break;
          }
        }
      }

      const endX = curX + dx * bestDist;
      const endY = curY + dy * bestDist;
      beams.push({
        x1: curX,
        y1: curY,
        x2: endX,
        y2: endY,
        powered: Boolean(hitPylon),
      });

      if (hitPylon) {
        poweredPylons.add(hitPylon.id);
        break;
      }
      if (hitPrism) {
        visited.add(hitPrism.id);
        curX = hitPrism.x + hitPrism.w / 2;
        curY = hitPrism.y + hitPrism.h * 0.48;
        curAng =
          hitPrism.angles[hitPrism.angleIndex % hitPrism.angles.length] ?? 0;
      } else {
        break;
      }
    }
  }
  world.beams = beams;
}

export default function App() {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  const spritesRef = useRef<SpritePack | null>(null);

  // Direct DOM refs for 60 FPS silky energy bar, numeric value & cooldown sweeps (zero React re-renders!)
  const energyFillRef = useRef<HTMLDivElement>(null);
  const energyTextRef = useRef<HTMLSpanElement>(null);
  const energyWrapRef = useRef<HTMLDivElement>(null);
  const tDashCdRef = useRef<HTMLDivElement>(null);
  const tPulseCdRef = useRef<HTMLDivElement>(null);
  const tShiftCdRef = useRef<HTMLDivElement>(null);
  const tDashBtnRef = useRef<HTMLButtonElement>(null);
  const tPulseBtnRef = useRef<HTMLButtonElement>(null);
  const tShiftBtnRef = useRef<HTMLButtonElement>(null);
  const dDashCdRef = useRef<HTMLDivElement>(null);
  const dPulseCdRef = useRef<HTMLDivElement>(null);
  const dShiftCdRef = useRef<HTMLDivElement>(null);
  const dStrikeCdRef = useRef<HTMLDivElement>(null);
  const dDashCdTextRef = useRef<HTMLSpanElement>(null);
  const dPulseCdTextRef = useRef<HTMLSpanElement>(null);
  const dShiftCdTextRef = useRef<HTMLSpanElement>(null);
  const dDashChipRef = useRef<HTMLDivElement>(null);
  const dPulseChipRef = useRef<HTMLDivElement>(null);
  const dShiftChipRef = useRef<HTMLDivElement>(null);

  // Live viewport dimensions + coalesced landscape-only orientation state
  const viewportRef = useRef({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });
  const committedCanvasSizeRef = useRef({bw: 0, bh: 0, dpr: 1});
  const isOrientationSettlingRef = useRef(false);
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false,
  );
  const isPortraitRef = useRef(isPortrait);
  isPortraitRef.current = isPortrait;

  // Adaptive Auto-Quality runtime governor (steps down smoothly if sustained FPS < 46)
  const adaptiveTierRef = useRef<EffectiveQuality>('high');
  const fpsEmaRef = useRef(16.6);
  const lowFpsAccumRef = useRef(0);

  const isMobile = useIsMobile();
  const touchRef = useRef<TouchState>(createTouchState());
  const showTouchControls = useTouchMode(touchRef);

  // --- PLAYGROUND SDK ---
  const {sdk, isReady} = usePlayground();

  // --- ASSETS ---
  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);
  const isPageVisible = usePageVisibility();

  // --- SAVE & SETTINGS ---
  const [saveData, setSaveData] = useState<SaveProgress>(() =>
    loadSaveProgress(),
  );
  const saveDataRef = useRef(saveData);
  saveDataRef.current = saveData;

  const persistSave = useCallback(
    (updater: (prev: SaveProgress) => SaveProgress) => {
      setSaveData((prev) => {
        const next = updater(prev);
        writeSaveProgress(next);
        return next;
      });
    },
    [],
  );

  // Effective Graphics Quality (synchronously derived — zero 1-frame stale readout!)
  const autoBaseQuality: EffectiveQuality = useMemo(() => {
    if (saveData.reducedMotion) return 'low';
    if (isMobile) return 'medium';
    return 'high';
  }, [saveData.reducedMotion, isMobile]);
  const [autoEffectiveTier, setAutoEffectiveTier] =
    useState<EffectiveQuality>(autoBaseQuality);
  const selectedQuality: GraphicsQuality = saveData.graphicsQuality ?? 'auto';
  const effectiveQuality: EffectiveQuality = resolveEffectiveGraphicsTier(
    selectedQuality,
    autoEffectiveTier,
  );
  const qualitySettingRef = useRef<GraphicsQuality>(selectedQuality);
  qualitySettingRef.current = selectedQuality;
  adaptiveTierRef.current = effectiveQuality;
  useEffect(() => {
    setAutoEffectiveTier(autoBaseQuality);
    lowFpsAccumRef.current = 0;
  }, [autoBaseQuality]);

  // --- UI OVERLAYS ---
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isRealmsOpen, setIsRealmsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLoreOpen, setIsLoreOpen] = useState(false);
  const [isNewGameConfirmOpen, setIsNewGameConfirmOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
  );
  const [settingsTab, setSettingsTab] = useState<
    'graphics' | 'audio' | 'controls' | 'accessibility'
  >('controls');
  const [showTouchPrefsOnPc, setShowTouchPrefsOnPc] = useState(false);
  const [controlsTab, setControlsTab] = useState<'bindings' | 'powers'>(
    'bindings',
  );
  const [inputMode, setInputMode] = useState<InputMode>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: coarse)').matches
      ? 'touch'
      : 'keyboard',
  );
  const inputModeRef = useRef<InputMode>(inputMode);
  inputModeRef.current = inputMode;
  const [sfxMuted, setSfxMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [assistOn, setAssistOn] = useState<boolean>(() =>
    Boolean(saveData.assistMode),
  );
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  const [loreToast, setLoreToast] = useState<{title: string; text: string} | null>(
    null,
  );
  const loreToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeTutorial, setActiveTutorial] = useState<TutorialCueDef | null>(
    null,
  );
  const [tutDoneFlash, setTutDoneFlash] = useState<string | null>(null);
  const tutFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [interactPrompt, setInteractPrompt] = useState<{
    label: string;
    kind: 'prism' | 'lore' | 'block';
    id: string;
  } | null>(null);

  // Synced compact HUD snapshot (strictly discrete updates — NEVER energy per frame!)
  const [hud, setHud] = useState({
    hp: getConfig('maxHealth') as number,
    maxHp: getConfig('maxHealth') as number,
    timeline: 'present' as Timeline,
    relics: 0,
    totalRelics: 3,
    timer: 0,
    bossMusic: false,
    dashReady: true,
    pulseReady: true,
    ward: false,
    surgeSec: 0,
    wardFlash: false,
    objective: 'Find Fragment',
  });
  const [levelSummary, setLevelSummary] = useState<{
    level: number;
    time: number;
    medal: MedalTier;
    relics: number;
  } | null>(null);

  // Smooth dual-timeline music crossfade weights + window focus duck/pause
  const [musicWeights, setMusicWeights] = useState({
    present: 1,
    past: 0,
    boss: 0,
  });
  const [isWindowFocused, setIsWindowFocused] = useState(true);
  useEffect(() => {
    const onBlur = () => setIsWindowFocused(false);
    const onFocus = () => setIsWindowFocused(true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  // Extra keyboard & gamepad tracking
  const keysRef = useRef<Record<string, boolean>>({});
  const keyEdgesRef = useRef({
    jump: false,
    strike: false,
    shift: false,
    dash: false,
    pulse: false,
    interact: false,
  });
  const prevKeysRef = useRef<Record<string, boolean>>({});
  const prevPadButtonsRef = useRef<Record<number, boolean>>({});
  const prevTouchTapsRef = useRef<Record<string, number>>({});
  const prevTouchJumpHeldRef = useRef(false);
  const mouseStrikeQueuedRef = useRef(false);
  const mouseDashQueuedRef = useRef(false);
  const smoothedStickRef = useRef(0);

  // Root-cause fix: coalesced resize / orientationchange / visualViewport / fullscreenchange
  // Waits ~120ms + 2 rAF frames for dimensions to stabilize before committing canvas backing-store resize
  // & auto-resuming simulation cleanly with ZERO setState storms or compositor stalls.
  useEffect(() => {
    let settleTimer = 0;
    let raf1 = 0;
    let raf2 = 0;
    let disposed = false;

    const readViewport = () => {
      const el = rootRef.current;
      const vv = window.visualViewport;
      const w = Math.max(
        1,
        Math.round(el?.clientWidth || vv?.width || window.innerWidth || 1280),
      );
      const h = Math.max(
        1,
        Math.round(el?.clientHeight || vv?.height || window.innerHeight || 720),
      );
      return {w, h};
    };

    const commitBackingStore = (w: number, h: number) => {
      // Ignore transient tiny/zero viewport measurements during fullscreen transitions
      if (w < 64 || h < 64) return;
      const canvas = canvasRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.max(1, Math.floor(w * dpr));
      const bh = Math.max(1, Math.floor(h * dpr));
      viewportRef.current = {w, h};
      if (!canvas) return;
      const needsRealloc = canvas.width !== bw || canvas.height !== bh;
      const prev = committedCanvasSizeRef.current;
      if (needsRealloc || prev.dpr !== dpr) {
        if (needsRealloc) {
          canvas.width = bw;
          canvas.height = bh;
        }
        committedCanvasSizeRef.current = {bw, bh, dpr};
        // Re-snap adaptive zoom smoothly without touching player state, timelineBlend, or timer!
        const wr = worldRef.current;
        if (wr) {
          wr.camZoom = computeAdaptiveZoom(
            w,
            h,
            Boolean(wr.boss && wr.boss.active && !wr.boss.defeated),
            saveDataRef.current.reducedMotion,
          );
        }
        // Immediately synchronously repaint so resizing/fullscreen NEVER flashes a blank dark canvas!
        if (needsRealloc && bw > 0 && bh > 0) {
          const ctx = canvas.getContext('2d');
          if (ctx) drawRef.current(ctx);
        }
      }
    };

    const clearStaleInputsOnRotate = () => {
      keysRef.current = {};
      prevKeysRef.current = {};
      prevPadButtonsRef.current = {};
      mouseStrikeQueuedRef.current = false;
      mouseDashQueuedRef.current = false;
      smoothedStickRef.current = 0;
      touchRef.current = createTouchState(touchRef.current.usingTouch);
    };

    const commitSettled = () => {
      if (disposed) return;
      const {w, h} = readViewport();
      const portraitNow = h > w;
      commitBackingStore(w, h);
      isOrientationSettlingRef.current = false;
      setIsPortrait((prev) => {
        if (prev !== portraitNow) {
          clearStaleInputsOnRotate();
        }
        return prev === portraitNow ? prev : portraitNow;
      });
    };

    const scheduleSettle = (immediatePortraitPause: boolean) => {
      if (disposed) return;
      const {w, h} = readViewport();
      const portraitNow = h > w;
      if (immediatePortraitPause || portraitNow) {
        isOrientationSettlingRef.current = true;
        clearStaleInputsOnRotate();
        if (portraitNow) {
          setIsPortrait((prev) => (prev ? prev : true));
        }
      }
      if (settleTimer) window.clearTimeout(settleTimer);
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      settleTimer = window.setTimeout(() => {
        if (disposed) return;
        raf1 = requestAnimationFrame(() => {
          if (disposed) return;
          raf2 = requestAnimationFrame(commitSettled);
        });
      }, 120);
    };

    // Initial synchronous commit (no flash on load)
    const init = readViewport();
    commitBackingStore(init.w, init.h);
    setIsPortrait(init.h > init.w);

    const onResize = () => scheduleSettle(false);
    const onOrientation = () => scheduleSettle(true);
    const onFullscreen = () => {
      setIsFullscreen(
        Boolean(
          document.fullscreenElement ||
            (document as Document & {webkitFullscreenElement?: Element}).webkitFullscreenElement,
        ),
      );
      // Pause physics/timer immediately, synchronously commit+repaint current frame, then settle cleanly
      isOrientationSettlingRef.current = true;
      const snap = readViewport();
      commitBackingStore(snap.w, snap.h);
      scheduleSettle(true);
    };

    const ro =
      typeof ResizeObserver !== 'undefined' && rootRef.current
        ? new ResizeObserver(() => scheduleSettle(false))
        : null;
    if (ro && rootRef.current) ro.observe(rootRef.current);

    window.addEventListener('resize', onResize, {passive: true});
    window.addEventListener('orientationchange', onOrientation, {passive: true});
    window.visualViewport?.addEventListener('resize', onResize, {passive: true});
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('webkitfullscreenchange', onFullscreen as EventListener);

    return () => {
      disposed = true;
      if (settleTimer) window.clearTimeout(settleTimer);
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientation);
      window.visualViewport?.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('webkitfullscreenchange', onFullscreen as EventListener);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element;
        webkitExitFullscreen?: () => Promise<void>;
      };
      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (typeof doc.exitFullscreen === 'function') {
          void doc.exitFullscreen().catch(() => {});
        } else if (typeof doc.webkitExitFullscreen === 'function') {
          void doc.webkitExitFullscreen();
        }
      } else {
        if (typeof el.requestFullscreen === 'function') {
          void el.requestFullscreen().catch(() => {});
        } else if (typeof el.webkitRequestFullscreen === 'function') {
          void el.webkitRequestFullscreen();
        }
        tryLockLandscape();
      }
      gameAudio.playCrispClick();
    } catch {
      // Graceful fallback when fullscreen API is unavailable
    }
  }, []);

  // Keep active input mode synced (Touch vs Keyboard; Gamepad updates inside loop)
  useEffect(() => {
    const next: InputMode = showTouchControls ? 'touch' : 'keyboard';
    if (inputModeRef.current !== 'gamepad' || showTouchControls) {
      inputModeRef.current = next;
      setInputMode((prev) => (prev === next ? prev : next));
    }
  }, [showTouchControls]);

  // Load distinctive Google Fonts
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (document.getElementById('echoes-aether-fonts')) return;
    const link = document.createElement('link');
    link.id = 'echoes-aether-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Cinzel:wght@700;900&display=swap';
    document.head.appendChild(link);
  }, []);

  // Init SpriteRenderers once
  if (!spritesRef.current) {
    spritesRef.current = createSpritePack();
  }

  // Eagerly pre-measure exact alpha bottom bounds for EVERY spritesheet once loaded!
  useEffect(() => {
    if (!assetsReady || !spritesRef.current) return;
    const sp = spritesRef.current;
    Object.values(sp).forEach((renderer) => renderer.warmCache(assets));
  }, [assetsReady, assets]);

  // World Simulation Ref
  const worldRef = useRef<WorldSimulation>(
    buildWorld(
      LEVELS[0],
      saveData.relicsFound,
      saveData.loreRead,
      Boolean(saveData.assistMode),
    ),
  );

  // Sync SFX volume
  useEffect(() => {
    const master = saveData.masterVolume ?? 0.9;
    const sfx = saveData.sfxVolume ?? 0.65;
    gameAudio.setVolume(clamp(master * sfx, 0, 1));
  }, [saveData.masterVolume, saveData.sfxVolume]);

  // Smoothly crossfade music track weights whenever timeline or boss state shifts
  const targetMusicTrack = hud.bossMusic
    ? 'boss'
    : hud.timeline === 'past'
      ? 'past'
      : 'present';
  useEffect(() => {
    const stepMs = 45;
    const fadeSpeed = 0.09;
    const id = window.setInterval(() => {
      setMusicWeights((prev) => {
        const tp = targetMusicTrack === 'present' ? 1 : 0;
        const tpa = targetMusicTrack === 'past' ? 1 : 0;
        const tb = targetMusicTrack === 'boss' ? 1 : 0;
        const np = Math.abs(prev.present - tp) < 0.02 ? tp : prev.present + (tp - prev.present) * fadeSpeed * 2;
        const npa = Math.abs(prev.past - tpa) < 0.02 ? tpa : prev.past + (tpa - prev.past) * fadeSpeed * 2;
        const nb = Math.abs(prev.boss - tb) < 0.02 ? tb : prev.boss + (tb - prev.boss) * fadeSpeed * 2;
        if (np === prev.present && npa === prev.past && nb === prev.boss) {
          window.clearInterval(id);
          return prev;
        }
        return {present: np, past: npa, boss: nb};
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [targetMusicTrack]);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = clamp(initialLevel, 1, LEVELS.length);
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  useEffect(() => {
    if (gameState.status === 'GAME_OVER') gameAudio.playDefeatMotif();
    if (gameState.status === 'VICTORY') gameAudio.playVictoryFanfare();
    if (gameState.status === 'LEVEL_COMPLETE') gameAudio.playLevelUpStinger();
  }, [gameState.status]);

  const isPausedOrModal =
    isPortrait ||
    isGameMenuOpen ||
    isHowToPlayOpen ||
    isSettingsOpen ||
    isLoreOpen ||
    isRealmsOpen ||
    isNewGameConfirmOpen;

  // Touch state reset on status / menu / portrait / sub-modal / touch-mode changes
  useTouchReset(touchRef, gameState.status, showTouchControls, isPausedOrModal);

  // Clear held keyboard/mouse/stick buffers on pause, modal open, or portrait rotation (no stuck inputs!)
  useEffect(() => {
    if (isPausedOrModal || gameState.status !== 'PLAYING') {
      keysRef.current = {};
      prevKeysRef.current = {};
      prevPadButtonsRef.current = {};
      mouseStrikeQueuedRef.current = false;
      mouseDashQueuedRef.current = false;
      smoothedStickRef.current = 0;
    }
  }, [isPausedOrModal, gameState.status]);

  const toggleAssistMode = useCallback(() => {
    const next = !assistOnRef.current;
    assistOnRef.current = next;
    setAssistOn(next);
    persistSave((p) => ({...p, assistMode: next}));
    const w = worldRef.current;
    const pl = w.player;
    const base = getConfig('maxHealth') as number;
    const nextMax = base + (next ? 2 : 0);
    pl.maxHp = nextMax;
    if (pl.hp > 0 && pl.deadTimer <= 0) {
      if (next && !w.assistBonusGranted) {
        w.assistBonusGranted = true;
        pl.hp = clamp(pl.hp + 2, 1, nextMax);
      } else {
        pl.hp = clamp(pl.hp, 1, nextMax);
      }
    }
    setHud((prev) => ({
      ...prev,
      hp: pl.hp,
      maxHp: pl.maxHp,
    }));
  }, [persistSave]);

  useEffect(() => {
    const canHandleBackKey = gameState.status !== 'START';
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY', value: canHandleBackKey},
        '*',
      );
    }
  }, [gameState.status]);

  const markTutorialDone = useCallback(
    (action: TutorialCueDef['action']) => {
      const done = saveDataRef.current.completedTutorials ?? {};
      const match = TUTORIAL_CUES.filter(
        (c) => c.action === action && !done[c.id],
      );
      if (match.length === 0) return;
      const onlyMatchActive = match.some(
        (m) => m.levelNumber === worldRef.current.level.levelNumber,
      );
      persistSave((prev) => {
        const nextMap = {...(prev.completedTutorials ?? {})};
        for (const c of match) nextMap[c.id] = true;
        return {...prev, completedTutorials: nextMap};
      });
      if (onlyMatchActive) {
        const doneCue = match[0];
        gameAudio.playConfirmSelect();
        setTutDoneFlash(doneCue.title);
        if (tutFlashTimerRef.current) clearTimeout(tutFlashTimerRef.current);
        tutFlashTimerRef.current = setTimeout(() => setTutDoneFlash(null), 1150);
      }
      setActiveTutorial((cur) => (cur?.action === action ? null : cur));
    },
    [persistSave],
  );

  const skipTutorials = useCallback(() => {
    persistSave((prev) => {
      const nextMap = {...(prev.completedTutorials ?? {})};
      for (const c of TUTORIAL_CUES) nextMap[c.id] = true;
      return {...prev, completedTutorials: nextMap};
    });
    setActiveTutorial(null);
    setTutDoneFlash(null);
  }, [persistSave]);

  const replayTutorials = useCallback(() => {
    persistSave((prev) => ({...prev, completedTutorials: {}}));
    gameAudio.playCrispClick();
  }, [persistSave]);

  // Immediate shake/rim pulse + muffled audio cue when pressing denied ability
  const pulseDeniedFeedback = useCallback(
    (which: 'dash' | 'pulse' | 'shift', reason: 'energy' | 'cooldown') => {
      const w = worldRef.current;
      const now = performance.now();
      if (now - w.lastDeniedAt > 150) {
        w.lastDeniedAt = now;
        gameAudio.playLowEnergy();
        if (reason === 'energy') {
          spawnFloatingText(
            w,
            w.player.x + w.player.w / 2,
            w.player.y - 14,
            'LOW ENERGY',
            '#fb7185',
          );
        }
      }
      const targets: Array<HTMLElement | null> =
        which === 'dash'
          ? [tDashBtnRef.current, dDashChipRef.current]
          : which === 'pulse'
            ? [tPulseBtnRef.current, dPulseChipRef.current]
            : [tShiftBtnRef.current, dShiftChipRef.current];
      for (const el of targets) {
        if (!el) continue;
        el.style.borderColor = '#fb7185';
        el.style.transform = 'translateX(-3px)';
        window.setTimeout(() => {
          if (el) el.style.transform = 'translateX(3px)';
        }, 55);
        window.setTimeout(() => {
          if (el) {
            el.style.transform = '';
            el.style.borderColor = '';
          }
        }, 120);
      }
      if (reason === 'energy' && energyWrapRef.current) {
        const ew = energyWrapRef.current;
        ew.style.borderColor = '#fb7185';
        window.setTimeout(() => {
          if (ew) ew.style.borderColor = '';
        }, 180);
      }
    },
    [],
  );

  // Keyboard listener for platformer/action bindings + Escape menu toggle
  useEffect(() => {
    const isFormControl = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      return (
        el.tagName === 'INPUT' ||
        el.tagName === 'TEXTAREA' ||
        el.tagName === 'SELECT' ||
        el.isContentEditable
      );
    };
    const isAnyModalOpen = () =>
      Boolean(
        isNewGameConfirmOpen ||
          isHowToPlayOpen ||
          isSettingsOpen ||
          isLoreOpen ||
          isRealmsOpen ||
          document.querySelector(
            '[data-overlay-container], [data-playground-modal="true"]',
          ),
      );

    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const code = e.code;
      const key = e.key;
      const targetIsInput =
        isFormControl(e.target) || isFormControl(document.activeElement);

      // Always allow Escape (and P when not typing in an input) to close modals / pause cleanly
      if (
        (key === 'Escape' ||
          code === 'Escape' ||
          (!targetIsInput && (key === 'p' || key === 'P'))) &&
        !e.repeat
      ) {
        if (isNewGameConfirmOpen) {
          setIsNewGameConfirmOpen(false);
          return;
        }
        if (isHowToPlayOpen) {
          setIsHowToPlayOpen(false);
          return;
        }
        if (isSettingsOpen) {
          setIsSettingsOpen(false);
          return;
        }
        if (isLoreOpen) {
          setIsLoreOpen(false);
          return;
        }
        if (isRealmsOpen) {
          setIsRealmsOpen(false);
          return;
        }
        if (gameStateRef.current.status === 'PLAYING') {
          setIsGameMenuOpen((prev) => !prev);
          return;
        }
      }

      // Never intercept Arrow/Space/Enter or feed gameplay keys while focused on sliders/form controls or modals
      if (
        targetIsInput ||
        isAnyModalOpen() ||
        gameStateRef.current.status !== 'PLAYING'
      ) {
        return;
      }

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(key) ||
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
      ) {
        e.preventDefault();
      }
      if (inputModeRef.current !== 'keyboard') {
        inputModeRef.current = 'keyboard';
        setInputMode('keyboard');
      }
      keysRef.current[code] = true;
      keysRef.current[key.toLowerCase()] = true;
    };
    const up = (e: KeyboardEvent) => {
      if (isFormControl(e.target) || isFormControl(document.activeElement)) {
        return;
      }
      keysRef.current[e.code] = false;
      keysRef.current[e.key.toLowerCase()] = false;
    };
    const blur = () => {
      keysRef.current = {};
      prevKeysRef.current = {};
    };
    const onVis = () => {
      if (document.hidden) blur();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [isHowToPlayOpen, isSettingsOpen, isLoreOpen, isRealmsOpen, isNewGameConfirmOpen]);

  // --- Centralized Run Start / Reset ---
  const startRun = useCallback(
    (levelNum: number, score: number) => {
      tryLockLandscape();
      clearPlatformRenderCache();
      const clampedLvl = clamp(levelNum, 1, LEVELS.length);
      const lvl = LEVELS[clampedLvl - 1];
      const assistActive = assistOnRef.current;
      const w = buildWorld(
        lvl,
        saveDataRef.current.relicsFound,
        saveDataRef.current.loreRead,
        assistActive,
        score,
      );
      const {w: vw, h: vh} = viewportRef.current;
      w.camZoom = computeAdaptiveZoom(
        vw,
        vh,
        false,
        saveDataRef.current.reducedMotion,
      );
      const viewW = vw / w.camZoom;
      const viewH = vh / w.camZoom;
      w.camX = clamp(
        w.player.x - viewW * 0.28,
        0,
        Math.max(0, w.level.width - viewW),
      );
      w.camY = clamp(
        w.player.y - viewH * 0.56,
        0,
        Math.max(0, w.level.height - viewH),
      );
      worldRef.current = w;
      levelStartScoreRef.current = score;
      prevLevelRef.current = clampedLvl;
      runWonRef.current = false;
      // Immediately persist last played realm so Continue Journey restores cleanly
      persistSave((prev) => ({
        ...prev,
        lastPlayedLevel: clampedLvl,
      }));
      keysRef.current = {};
      prevKeysRef.current = {};
      prevPadButtonsRef.current = {};
      smoothedStickRef.current = 0;
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsRealmsOpen(false);
      setIsSettingsOpen(false);
      setIsLoreOpen(false);
      setLoreToast(null);
      setActiveTutorial(null);
      setTutDoneFlash(null);
      setInteractPrompt(null);
      setLevelSummary(null);
      setMusicWeights({
        present: lvl.initialTimeline === 'present' ? 1 : 0,
        past: lvl.initialTimeline === 'past' ? 1 : 0,
        boss: 0,
      });
      setHud({
        hp: w.player.maxHp,
        maxHp: w.player.maxHp,
        timeline: lvl.initialTimeline,
        relics: lvl.relics.filter((r) => saveDataRef.current.relicsFound[r.id])
          .length,
        totalRelics: lvl.relics.length,
        timer: 0,
        bossMusic: false,
        dashReady: true,
        pulseReady: true,
        ward: false,
        surgeSec: 0,
        wardFlash: false,
        objective: lvl.boss
          ? 'Reach Boss'
          : lvl.plates.length > 0 || lvl.pylons.length > 0
            ? 'Unseal Gate'
            : 'Claim Fragment',
      });
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: clampedLvl,
        score,
      }));
      if (sdk) {
        sdk.startGame();
      }
    },
    [sdk, persistSave],
  );

  // Respawn safely at the most recent lit checkpoint on the CURRENT level (NEVER bounce to Level 1 on death!)
  const respawnAtCheckpoint = useCallback(() => {
    const w = worldRef.current;
    const anyLit = w.checkpoints.some((cp) => cp.lit);
    if (!anyLit) {
      startRun(gameStateRef.current.level, w.checkpointScore);
      return;
    }
    const p = w.player;
    p.x = p.checkpointX;
    p.y = p.checkpointY;
    p.vx = 0;
    p.vy = 0;
    p.hp = p.maxHp;
    p.energy = p.maxEnergy;
    p.grounded = true;
    p.wasGrounded = true;
    p.onWall = 0;
    p.jumpCount = 0;
    p.coyoteTimer = 0;
    p.jumpBufferTimer = 0;
    p.deadTimer = 0;
    p.hurtTimer = 0;
    p.invulnTimer = 1.6;
    p.attackTimer = 0;
    p.attackCooldown = 0;
    p.attackCombo = 0;
    p.comboResetTimer = 0;
    p.castTimer = 0;
    p.dashTimer = 0;
    p.dashCooldown = 0;
    p.pulseCooldown = 0;
    p.footstepTimer = 0;
    p.squashX = 1;
    p.squashY = 1;
    resetTransientRealmBuffs(p);
    p.animState = makeAnim('idle');
    for (let i = 0; i < p.scarf.length; i++) {
      p.scarf[i].x = p.x + p.w / 2 + (p.facing === 'right' ? -4 : 4);
      p.scarf[i].y = p.y + 24 + i * 4.4;
    }
    // Clear active projectiles, lingering shockwaves, and reset undefeated boss encounter cleanly
    w.projectiles.length = 0;
    w.shockwaves.length = 0;
    w.hitStopTimer = 0;
    w.shakeTrauma = 0;
    w.shiftCooldown = 0;
    w.shiftFlashTimer = 0;
    w.beamDirtyKey = '';
    w.pylonPulseTimers = {};
    w.ridingPlatformId = null;
    w.wallCoyoteTimer = 0;
    w.lastWallDir = 0;
    // Recompute beams, pressure plates, and gate states immediately from live physical positions
    updateLightBeamsIfDirty(w, fillSolidPlatforms(w));
    const poweredPylonGates = new Set<string>();
    for (const py of w.pylons) {
      py.beamPowered = w.poweredPylons.has(py.id);
      py.pulseRemaining = 0;
      py.powered = py.beamPowered;
      py.animState.currentAction = py.powered ? 'other' : 'idle';
      if (py.powered) poweredPylonGates.add(py.targetGateId);
    }
    reconcilePlatesAndGatesOnRespawn(
      w.plates,
      w.platforms,
      p,
      w.blocks,
      w.timeline,
      poweredPylonGates,
    );
    for (const pl of w.plates) {
      pl.animState.currentAction = pl.active ? 'other' : 'idle';
    }
    if (w.boss && !w.boss.defeated) {
      w.boss.active = false;
      w.boss.hp = w.boss.maxHp;
      w.boss.phase = 1;
      w.boss.shieldActive = false;
      w.boss.x = w.boss.homeX;
      w.boss.y = w.boss.homeY;
      w.boss.state = 'idle';
      w.boss.stateTimer = 1.2;
      w.boss.attackPattern = 0;
      w.boss.hurtFlash = 0;
      w.boss.hitId = -1;
      w.boss.dyingTimer = 0;
      w.boss.telegraphKind = undefined;
      w.boss.wardShatteredTimer = 0;
      w.boss.animState = makeAnim('idle');
      w.bossActiveForMusic = false;
    }
    keysRef.current = {};
    prevKeysRef.current = {};
    prevPadButtonsRef.current = {};
    prevTouchTapsRef.current = {};
    prevTouchJumpHeldRef.current = false;
    mouseStrikeQueuedRef.current = false;
    mouseDashQueuedRef.current = false;
    touchRef.current = createTouchState(touchRef.current.usingTouch);
    smoothedStickRef.current = 0;
    setMusicWeights({
      present: w.timeline === 'present' ? 1 : 0,
      past: w.timeline === 'past' ? 1 : 0,
      boss: 0,
    });
    setHud((prev) => ({
      ...prev,
      hp: p.maxHp,
      maxHp: p.maxHp,
      bossMusic: false,
      dashReady: true,
      pulseReady: true,
      ward: false,
      surgeSec: 0,
      wardFlash: false,
    }));
    setGameState((prev) => ({...prev, status: 'PLAYING'}));
    gameAudio.playConfirmSelect();
  }, [startRun]);

  const initGame = useCallback(() => {
    if (gameStateRef.current.status === 'GAME_OVER') {
      respawnAtCheckpoint();
      return;
    }
    if (persistenceEnabled && !runWonRef.current) {
      const targetLvl = clamp(
        saveDataRef.current.lastPlayedLevel ?? gameStateRef.current.level,
        1,
        LEVELS.length,
      );
      startRun(targetLvl, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, respawnAtCheckpoint, persistenceEnabled]);

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  const quitToMenu = useCallback(() => {
    clearPlatformRenderCache();
    setIsGameMenuOpen(false);
    setIsHowToPlayOpen(false);
    setIsRealmsOpen(false);
    setIsSettingsOpen(false);
    setIsLoreOpen(false);
    setLoreToast(null);
    setActiveTutorial(null);
    setTutDoneFlash(null);
    setInteractPrompt(null);
    setLevelSummary(null);
    worldRef.current = buildWorld(
      LEVELS[0],
      saveDataRef.current.relicsFound,
      saveDataRef.current.loreRead,
      assistOnRef.current,
    );
    setMusicWeights({present: 1, past: 0, boss: 0});
    setGameState((prev) => ({...prev, status: 'START'}));
  }, []);

  const triggerInteract = useCallback(() => {
    if (gameStateRef.current.status !== 'PLAYING' || isPortraitRef.current) return;
    const w = worldRef.current;
    const p = w.player;
    if (p.deadTimer > 0 || p.hp <= 0) return;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    const radiusBoost = assistOnRef.current ? 1.25 : 1.0;

    for (const pr of w.prisms) {
      if (pr.isEmitter || pr.angles.length <= 1) continue;
      if (pr.timeline !== 'both' && pr.timeline !== w.timeline) continue;
      const dist = Math.hypot(pr.x + pr.w / 2 - px, pr.y + pr.h / 2 - py);
      if (dist <= PRISM_INTERACT_RADIUS * radiusBoost) {
        pr.angleIndex = (pr.angleIndex + 1) % pr.angles.length;
        w.beamDirtyKey = ''; // Force light beam re-trace immediately
        gameAudio.playConfirmSelect();
        markTutorialDone('prism');
        spawnParticles(w, pr.x + pr.w / 2, pr.y + pr.h / 2, 10, '#fcd34d', 150, 0, 1, 3);
        spawnFloatingText(w, pr.x + pr.w / 2, pr.y - 8, 'ROTATED', '#fcd34d');
        return;
      }
    }

    for (const lt of w.loreTablets) {
      const dist = Math.hypot(lt.x + lt.w / 2 - px, lt.y + lt.h / 2 - py);
      if (dist <= LORE_INTERACT_RADIUS * radiusBoost) {
        markTutorialDone('interact');
        if (!lt.read) {
          lt.read = true;
          const pts = getConfig('scorePerLore') as number;
          w.checkpointScore += pts;
          levelStartScoreRef.current += pts;
          setGameState((prev) => ({...prev, score: prev.score + pts}));
          spawnFloatingText(w, lt.x + lt.w / 2, lt.y - 12, `+${pts}`, '#fcd34d');
          persistSave((prev) => ({
            ...prev,
            loreRead: {...prev.loreRead, [lt.id]: true},
          }));
        }
        gameAudio.playPowerupChime();
        setLoreToast({title: lt.title, text: lt.text});
        if (loreToastTimerRef.current) clearTimeout(loreToastTimerRef.current);
        loreToastTimerRef.current = setTimeout(() => setLoreToast(null), 5400);
        return;
      }
    }

    // Shared single-source-of-truth reset guard (matches UI prompt 100%!)
    const blk = findInteractableBlock(
      px,
      py,
      w.blocks,
      w.plates,
      w.timeline,
      radiusBoost,
    );
    if (blk) {
      const plateRes = resetBlockToSpawn(
        blk,
        p,
        w.level.width,
        w.plates,
        w.blocks,
        w.timeline,
      );
      w.beamDirtyKey = '';
      for (const pl of w.plates) {
        pl.animState.currentAction = pl.active ? 'other' : 'idle';
      }
      if (plateRes.newlyDeactivated.length > 0) {
        for (const id of plateRes.newlyDeactivated) {
          const pl = w.plates.find((item) => item.id === id);
          if (pl) {
            spawnFloatingText(w, pl.x + pl.w / 2, pl.y - 16, 'SEALED', '#f59e0b');
          }
        }
      }
      gameAudio.playConfirmSelect();
      spawnParticles(w, blk.ox + blk.w / 2, blk.oy + blk.h / 2, 12, '#67e8f9', 160, 0, 1, 3);
      spawnFloatingText(w, blk.ox + blk.w / 2, blk.oy - 10, 'RESET', '#67e8f9');
      return;
    }
  }, [persistSave, markTutorialDone]);

  const triggerHint = useCallback(() => {
    const w = worldRef.current;
    w.hintHighlightTimer = 4.5;
    gameAudio.playCrispClick();
    setLoreToast({
      title: `Hint · ${w.level.name}`,
      text: w.level.hintText,
    });
    if (loreToastTimerRef.current) clearTimeout(loreToastTimerRef.current);
    loreToastTimerRef.current = setTimeout(() => setLoreToast(null), 5200);
  }, []);

  useEffect(() => {
    return () => {
      if (loreToastTimerRef.current) clearTimeout(loreToastTimerRef.current);
      if (tutFlashTimerRef.current) clearTimeout(tutFlashTimerRef.current);
    };
  }, []);

  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start for ?autoplay screenshots
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      assetsReady &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame, assetsReady]);

  // --- Echo Shift (ZERO energy cost! 0.18s anti-spam cooldown, instant momentum-preserving swap) ---
  const performEchoShift = (w: WorldSimulation, pScale: number) => {
    if (w.player.deadTimer > 0 || w.player.hp <= 0) return;
    if (w.shiftCooldown > 0) {
      pulseDeniedFeedback('shift', 'cooldown');
      return;
    }
    const nextTimeline: Timeline =
      w.timeline === 'present' ? 'past' : 'present';
    w.timelineBlendFrom = w.timelineBlend;
    w.timelineTransitionT = 0;
    w.timeline = nextTimeline;
    w.beamDirtyKey = '';
    w.shiftCooldown = getConfig('echoShiftCooldown') as number;
    w.shiftFlashTimer = 0.18;
    w.ridingPlatformId = null;
    w.hitStopTimer = Math.max(w.hitStopTimer, 0.016);
    w.shakeTrauma = Math.min(1, w.shakeTrauma + 0.12);
    gameAudio.playArcadeLaser();
    markTutorialDone('shift');
    if (w.level.levelNumber === 2 && !w.player.grounded) {
      markTutorialDone('chain');
    }

    const p = w.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    const {w: vw, h: vh} = viewportRef.current;

    w.shockwaves.push({
      x: pcx,
      y: pcy,
      radius: 24,
      maxRadius: (Math.max(vw, vh) / Math.max(0.45, w.camZoom)) * 0.95,
      life: 0.34,
      maxLife: 0.34,
      toTimeline: nextTimeline,
    });

    const color =
      nextTimeline === 'present' ? THEME.present.accent : THEME.past.accent;
    spawnParticles(w, pcx, pcy, 14, color, 260, 0, pScale, 3.6);

    // Anti-crush safety check preserves momentum cleanly, never pushes past locked gates,
    // also clears timeline-dependent monolith blocks, and clamps inside world bounds.
    const preShiftCx = p.x + p.w / 2;
    const solids = fillSolidPlatforms(w);
    for (let iter = 0; iter < 6; iter++) {
      let overlapping = false;
      for (const s of solids) {
        if (rectOverlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) {
          overlapping = true;
          if (s.ref.kind === 'gate') {
            // Never push player vertically into ceiling caps/floors or rightward past a locked gate.
            const gateCx = s.x + s.w / 2;
            p.x = preShiftCx <= gateCx ? s.x - p.w - 1 : s.x + s.w + 1;
            continue;
          }
          const pushUp = p.y + p.h - s.y;
          const pushDown = s.y + s.h - p.y;
          const pushLeft = p.x + p.w - s.x;
          const pushRight = s.x + s.w - p.x;
          const m = Math.min(pushUp, pushDown, pushLeft, pushRight);
          if (m === pushUp) p.y = s.y - p.h - 1;
          else if (m === pushDown) p.y = s.y + s.h + 1;
          else if (m === pushLeft) p.x = s.x - p.w - 1;
          else p.x = s.x + s.w + 1;
        }
      }
      for (const blk of w.blocks) {
        if (blk.timeline !== 'both' && blk.timeline !== w.timeline) continue;
        if (rectOverlap(p.x, p.y, p.w, p.h, blk.x, blk.y, blk.w, blk.h)) {
          overlapping = true;
          const pushUp = p.y + p.h - blk.y;
          const pushLeft = p.x + p.w - blk.x;
          const pushRight = blk.x + blk.w - p.x;
          const m = Math.min(pushUp, pushLeft, pushRight);
          if (m === pushUp) p.y = blk.y - p.h - 1;
          else if (m === pushLeft) p.x = blk.x - p.w - 1;
          else p.x = blk.x + blk.w + 1;
        }
      }
      p.x = clamp(p.x, 8, w.level.width - p.w - 8);
      p.y = Math.max(8, p.y);
      if (!overlapping) break;
    }

    // Immediately re-evaluate plate occupancy after timeline shift (never carry stale timers)
    stepPressurePlates(w.plates, p, w.blocks, w.timeline, 0);
    for (const pl of w.plates) {
      pl.animState.currentAction = pl.active ? 'other' : 'idle';
    }

    // Disrupt nearby Rift Sentinels
    for (const en of w.enemies) {
      if (!en.alive || en.kind !== 'sentinel') continue;
      if (Math.hypot(en.x + en.w / 2 - pcx, en.y + en.h / 2 - pcy) < 340) {
        en.stunTimer = 2.0;
        spawnFloatingText(w, en.x + en.w / 2, en.y - 12, 'DISRUPTED!', color);
      }
    }

    // Shatter Boss timeline ward shield
    if (w.boss && w.boss.active && !w.boss.defeated && w.boss.shieldActive) {
      if (w.boss.shieldTimeline !== nextTimeline) {
        const shatterDur = w.boss.kind === 'sovereign' ? 1.35 : 0.85;
        w.boss.shieldActive = false;
        w.boss.state = 'hurt';
        w.boss.stateTimer = shatterDur;
        w.boss.wardShatteredTimer = shatterDur;
        w.boss.telegraphKind = undefined;
        resetAnim(w.boss.animState, 'hurt');
        w.shakeTrauma = Math.min(1, w.shakeTrauma + 0.42);
        gameAudio.playSwordClash();
        spawnFloatingText(
          w,
          w.boss.x + w.boss.w / 2,
          w.boss.y - 18,
          'WARD SHATTERED!',
          color,
        );
      }
    }
  };

  const damagePlayer = (
    w: WorldSimulation,
    amount: number,
    knockDir: number,
    pScale: number,
    fromBoss = false,
    isBottomlessPit = false,
  ) => {
    const p = w.player;
    if (p.invulnTimer > 0 || p.dashTimer > 0 || p.deadTimer > 0) return;
    // Realm-only Aether Ward absorbs the next non-pit damaging hit cleanly!
    if (!isBottomlessPit && consumeAetherWard(p, {isBottomlessPit})) {
      p.invulnTimer = assistOnRef.current ? 1.35 : 0.95;
      p.wardFlashTimer = 0.45;
      p.hurtTimer = 0;
      p.vx = knockDir * 185;
      p.vy = -215;
      p.grounded = false;
      w.shakeTrauma = Math.min(1, w.shakeTrauma + 0.24);
      w.hitStopTimer = 0.032;
      w.shockwaves.push({
        x: p.x + p.w / 2,
        y: p.y + p.h / 2,
        radius: 20,
        maxRadius: 120,
        life: 0.32,
        maxLife: 0.32,
        toTimeline: 'past',
      });
      gameAudio.playSwordClash();
      gameAudio.playTone({type: 'sine', freq: 920, freqTo: 420, dur: 0.24, gain: 0.09});
      spawnParticles(w, p.x + p.w / 2, p.y + p.h / 2, 18, '#fde68a', 260, 120, pScale, 3.6);
      spawnFloatingText(w, p.x + p.w / 2, p.y - 14, 'WARD ABSORBED HIT!', '#fde68a');
      setHud((prev) => ({...prev, ward: false, wardFlash: true}));
      return;
    }
    const effectiveDmg = assistOnRef.current ? Math.max(1, Math.floor(amount * 0.6)) : amount;
    p.hp = Math.max(0, p.hp - effectiveDmg);
    const baseInvuln = getConfig('invulnDuration') as number;
    p.invulnTimer = assistOnRef.current ? baseInvuln * 1.45 : baseInvuln;
    p.hurtTimer = 0.24;
    // Immediately clear active attack/cast arcs so no detached crescent ever lingers
    p.attackTimer = 0;
    p.castTimer = 0;
    // Avoid bouncing player straight from boss contact directly onto an active spike hazard
    let knockVx = knockDir * 270;
    if (fromBoss && knockDir !== 0) {
      const pCx = p.x + p.w / 2;
      const intoSpike = w.hazards.some(
        (hz) =>
          (hz.timeline === 'both' || hz.timeline === w.timeline) &&
          ((knockDir > 0 && hz.x <= pCx + 130 && hz.x + hz.w >= pCx + 36) ||
            (knockDir < 0 && hz.x + hz.w >= pCx - 130 && hz.x <= pCx - 36)),
      );
      if (intoSpike) {
        knockVx = knockDir * 75;
      }
    }
    p.vx = knockVx;
    p.vy = -335;
    p.grounded = false;
    w.shakeTrauma = Math.min(1, w.shakeTrauma + 0.42);
    w.hitStopTimer = 0.044;
    gameAudio.playShieldBlock();
    spawnParticles(w, p.x + p.w / 2, p.y + p.h / 2, 12, THEME.danger, 220, 420, pScale, 3.5);
    if (p.hp <= 0) {
      p.deadTimer = 0.7;
      w.shockwaves.length = 0;
      p.animState = makeAnim('death');
      gameAudio.playDefeatMotif();
    } else {
      p.animState = makeAnim('hurt');
    }
  };

  const fireAetherPulse = (w: WorldSimulation, pScale: number) => {
    const p = w.player;
    const cost = getConfig('pulseCost') as number;
    if (p.pulseCooldown > 0) {
      pulseDeniedFeedback('pulse', 'cooldown');
      return false;
    }
    if (p.energy < cost) {
      pulseDeniedFeedback('pulse', 'energy');
      return false;
    }
    p.energy -= cost;
    const surgeCdMult = p.aetherSurgeTimer > 0 ? RELIC_SURGE_CD_MULT : 1.0;
    p.pulseCooldown = (getConfig('pulseCooldown') as number) * surgeCdMult;
    p.castTimer = 0.24;
    p.animState = makeAnim('cast_spell');
    markTutorialDone('pulse');

    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h * 0.46;
    const dir = p.facing === 'right' ? 1 : -1;
    const sx = pcx + dir * 28;
    const sy = pcy;

    // Immediate close-range AoE shockwave burst (pushes back foes & breaks shields!)
    w.shockwaves.push({
      x: pcx,
      y: pcy,
      radius: 22,
      maxRadius: 210,
      life: 0.28,
      maxLife: 0.28,
      toTimeline: 'present',
    });
    for (const en of w.enemies) {
      if (!en.alive) continue;
      if (en.timeline !== 'both' && en.timeline !== w.timeline) continue;
      const ecx = en.x + en.w / 2;
      const ecy = en.y + en.h / 2;
      const dist = Math.hypot(ecx - pcx, ecy - pcy);
      if (dist <= 210) {
        const pushDir = ecx >= pcx ? 1 : -1;
        // Armored Rift Sentinels brace against shockwaves instead of sliding far backward
        const pushDist = en.kind === 'sentinel' ? 12 : 34;
        en.x = clamp(en.x + pushDir * pushDist, en.patrolMinX, Math.max(en.patrolMinX, en.patrolMaxX - en.w));
        en.stunTimer = Math.max(en.stunTimer, 1.35);
        en.hurtFlash = 0.16;
        if (en.kind === 'sentinel') {
          gameAudio.playSwordClash();
          spawnParticles(w, ecx, ecy, 12, '#67e8f9', 230, 80, pScale, 3.2);
          spawnFloatingText(w, ecx, en.y - 12, 'SHIELD BROKEN!', '#67e8f9');
        }
      }
    }

    w.projectiles.push({
      id: w.nextProjId++,
      owner: 'player',
      x: sx,
      y: sy,
      vx: dir * 680,
      vy: 0,
      radius: 20,
      damage: getConfig('pulseDamage') as number,
      ttl: 1.5,
      color: THEME.present.accent,
      animState: makeAnim('idle'),
    });
    spawnParticles(w, sx, sy, 12, THEME.present.accentSoft, 220, 0, pScale, 3.2);
    gameAudio.playPowerupChime();
    return true;
  };

  // --- Core Update Loop (60 Hz fixed timestep, ref-cached, zero GC churn) ---
  const update = (dt: number) => {
    const w = worldRef.current;
    const sprites = spritesRef.current;
    if (!w || !sprites) return;

    w.time += dt;

    // Gentle title screen ambient animation cross-fading timelines smoothly every ~7s
    if (gameStateRef.current.status === 'START') {
      const wantPast = Math.floor(w.time / 7) % 2 === 1;
      const targetBlend = wantPast ? 1 : 0;
      w.timeline = wantPast ? 'past' : 'present';
      w.timelineBlend = approach(w.timelineBlend, targetBlend, 1.8, dt);
      w.camX = (w.camX + dt * 32) % 24000;
      return;
    }

    // Automatically pause simulation & timers in Portrait OR during orientation transition settling!
    if (
      isPortraitRef.current ||
      isOrientationSettlingRef.current ||
      gameStateRef.current.status !== 'PLAYING' ||
      isGameMenuOpen ||
      isHowToPlayOpen ||
      isSettingsOpen ||
      isLoreOpen ||
      isRealmsOpen ||
      isNewGameConfirmOpen
    ) {
      return;
    }

    if (w.hitStopTimer > 0) {
      w.hitStopTimer -= dt;
      return;
    }

    const q = adaptiveTierRef.current;
    const pScale = q === 'low' ? 0.45 : q === 'medium' ? 0.72 : 1.0;
    const assistActive = assistOnRef.current;
    const usingTouch = touchRef.current.usingTouch;

    w.levelTimer += dt;
    // Smooth visual timeline cross-fade (~0.28s ease-out cubic) while collisions stay instant!
    const targetBlend = w.timeline === 'past' ? 1 : 0;
    if (w.timelineTransitionT < 1) {
      const dur = saveDataRef.current.reducedMotion ? 0.08 : 0.28;
      w.timelineTransitionT = Math.min(1, w.timelineTransitionT + dt / dur);
      const easeOut = 1 - Math.pow(1 - w.timelineTransitionT, 3);
      w.timelineBlend =
        w.timelineBlendFrom + (targetBlend - w.timelineBlendFrom) * easeOut;
    } else {
      w.timelineBlend = targetBlend;
    }
    if (w.shiftCooldown > 0) w.shiftCooldown = Math.max(0, w.shiftCooldown - dt);
    if (w.shiftFlashTimer > 0) w.shiftFlashTimer = Math.max(0, w.shiftFlashTimer - dt);
    if (w.hintHighlightTimer > 0) w.hintHighlightTimer -= dt;
    w.shakeTrauma = Math.max(0, w.shakeTrauma - dt * 1.9);

    // Optional Gamepad API polling
    let padAxis = 0;
    let padJumpHeld = false;
    let padJumpEdge = false;
    let padStrikeEdge = false;
    let padDashEdge = false;
    let padShiftEdge = false;
    let padPulseEdge = false;
    let padInteractEdge = false;
    try {
      const pads = navigator.getGamepads?.();
      const pad = pads ? Array.from(pads).find((gp) => gp && gp.connected) : null;
      if (pad) {
        const ax = pad.axes[0] ?? 0;
        if (Math.abs(ax) > 0.18) padAxis = clamp(ax, -1, 1);
        if (pad.buttons[14]?.pressed) padAxis = -1;
        if (pad.buttons[15]?.pressed) padAxis = 1;
        const btn = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
        const edge = (idx: number) => {
          const cur = btn(idx);
          const prev = Boolean(prevPadButtonsRef.current[idx]);
          prevPadButtonsRef.current[idx] = cur;
          return cur && !prev;
        };
        padJumpHeld = btn(0);
        padJumpEdge = edge(0);
        padDashEdge = edge(1);
        padStrikeEdge = edge(2);
        padShiftEdge = edge(3);
        const rbEdge = edge(5);
        const lbEdge = edge(4);
        padPulseEdge = rbEdge || lbEdge;
        const ltEdge = edge(6);
        const rtEdge = edge(7);
        padInteractEdge = ltEdge || rtEdge;
        if (
          Math.abs(padAxis) > 0.25 ||
          padJumpEdge ||
          padStrikeEdge ||
          padDashEdge ||
          padShiftEdge ||
          padPulseEdge ||
          padInteractEdge
        ) {
          if (inputModeRef.current !== 'gamepad') {
            inputModeRef.current = 'gamepad';
            setInputMode('gamepad');
          }
        }
        if (edge(9)) {
          setIsGameMenuOpen((m) => !m);
          return;
        }
      }
    } catch {
      // Ignore gamepad permission errors
    }

    // Unified inputs (Keyboard + Touch + Gamepad — keyboard NEVER gated!)
    const k = keysRef.current;
    const pk = prevKeysRef.current;
    const t = touchRef.current;
    const pt = prevTouchTapsRef.current;

    const kbLeft = Boolean(k['ArrowLeft'] || k['KeyA'] || k['a']);
    const kbRight = Boolean(k['ArrowRight'] || k['KeyD'] || k['d']);
    const kbJump = Boolean(k['Space'] || k['ArrowUp'] || k['KeyW'] || k['w'] || k[' ']);
    const kbStrike = Boolean(k['KeyJ'] || k['KeyZ'] || k['j'] || k['z']);
    const kbShift = Boolean(
      k['KeyE'] || k['KeyQ'] || k['ShiftLeft'] || k['ShiftRight'] || k['e'] || k['q'],
    );
    const kbDash = Boolean(k['KeyK'] || k['KeyX'] || k['k'] || k['x']);
    const kbPulse = Boolean(
      k['KeyU'] || k['KeyL'] || k['KeyC'] || k['u'] || k['l'] || k['c'],
    );
    const kbInteract = Boolean(k['KeyF'] || k['f']);

    const tJumpHeld = Boolean(t.held['jump']);
    const tJumpEdge = (t.taps['jump'] ?? 0) !== (pt['jump'] ?? 0);
    const tStrikeEdge = (t.taps['strike'] ?? 0) !== (pt['strike'] ?? 0);
    const tShiftEdge = (t.taps['shift'] ?? 0) !== (pt['shift'] ?? 0);
    const tDashEdge = (t.taps['dash'] ?? 0) !== (pt['dash'] ?? 0);
    const tPulseEdge = (t.taps['pulse'] ?? 0) !== (pt['pulse'] ?? 0);

    const edges = keyEdgesRef.current;
    edges.jump = (kbJump && !pk['jump']) || tJumpEdge || padJumpEdge;
    edges.strike =
      (kbStrike && !pk['strike']) || tStrikeEdge || mouseStrikeQueuedRef.current || padStrikeEdge;
    edges.shift = (kbShift && !pk['shift']) || tShiftEdge || padShiftEdge;
    edges.dash =
      (kbDash && !pk['dash']) || tDashEdge || mouseDashQueuedRef.current || padDashEdge;
    edges.pulse = (kbPulse && !pk['pulse']) || tPulseEdge || padPulseEdge;
    edges.interact = (kbInteract && !pk['interact']) || padInteractEdge;
    mouseStrikeQueuedRef.current = false;
    mouseDashQueuedRef.current = false;

    const jumpReleased =
      (!kbJump && pk['jump']) || (!tJumpHeld && prevTouchJumpHeldRef.current);

    pk['jump'] = kbJump || padJumpHeld;
    pk['strike'] = kbStrike;
    pk['shift'] = kbShift;
    pk['dash'] = kbDash;
    pk['pulse'] = kbPulse;
    pk['interact'] = kbInteract;
    pt['jump'] = t.taps['jump'] ?? 0;
    pt['strike'] = t.taps['strike'] ?? 0;
    pt['shift'] = t.taps['shift'] ?? 0;
    pt['dash'] = t.taps['dash'] ?? 0;
    pt['pulse'] = t.taps['pulse'] ?? 0;
    prevTouchJumpHeldRef.current = tJumpHeld;

    const kbAxis = (kbRight ? 1 : 0) - (kbLeft ? 1 : 0);
    const rawStick = t.stickActive
      ? shapeAxis(
          t.stickX,
          getConfig('touchDeadZone') as number,
          getConfig('touchSteerExpo') as number,
        )
      : Math.abs(padAxis) > 0.1
        ? padAxis
        : kbAxis;
    smoothedStickRef.current = approach(
      smoothedStickRef.current,
      rawStick,
      rawStick === 0
        ? (getConfig('steerReturnRate') as number)
        : (getConfig('steerRate') as number),
      dt,
    );
    const moveAxis =
      Math.abs(rawStick) > 0.05
        ? rawStick
        : Math.abs(smoothedStickRef.current) > 0.08
          ? smoothedStickRef.current
          : 0;
    if (Math.abs(moveAxis) > 0.25) markTutorialDone('move');

    // --- Death State Guard (block Shift, Interact, collectibles, and movement while dying) ---
    const p = w.player;
    if (p.deadTimer > 0) {
      p.deadTimer -= dt;
      sprites.hero.stepState(p.animState, dt);
      if (p.deadTimer <= 0) {
        const hasLitCp = w.checkpoints.some((cp) => cp.lit);
        const safeScore = computeScoreOnDeath(
          gameStateRef.current.score,
          w.checkpointScore,
          hasLitCp,
        );
        setGameState((prev) => ({...prev, score: safeScore, status: 'GAME_OVER'}));
      }
      return;
    }

    if (edges.shift) performEchoShift(w, pScale);
    if (edges.interact) triggerInteract();

    // Update moving platforms (horizontal lifts use smooth cosine ease + readable endpoint dwell!)
    for (let i = 0; i < w.platforms.length; i++) {
      const plat = w.platforms[i];
      if (plat.kind === 'moving' && plat.moveRange && plat.moveSpeed) {
        const oldX = plat.x;
        const oldY = plat.y;
        const offset = computeMovingPlatformOffset(plat, w.time);
        if (plat.moveAxis === 'x') plat.x = plat.ox + offset;
        else plat.y = plat.oy + offset;
        plat.vx = dt > 0 ? (plat.x - oldX) / dt : 0;
        plat.vy = dt > 0 ? (plat.y - oldY) / dt : 0;
      }
    }

    // --- Update Player ---
    // Keep player grounded flush on BOTH ascending and descending moving platforms
    // (prevents coyote/landing-thud flicker on descents AND horizontal edge-snag on ascents!)
    if (p.grounded && w.ridingPlatformId) {
      const ridePlat = w.platformById.get(w.ridingPlatformId);
      if (
        ridePlat &&
        (ridePlat.timeline === 'both' || ridePlat.timeline === w.timeline)
      ) {
        if (ridePlat.vy !== 0) {
          p.y = Math.max(0, p.y + ridePlat.vy * dt);
        }
        if (ridePlat.vx !== 0) {
          p.x = clamp(p.x + ridePlat.vx * dt, 8, w.level.width - p.w - 8);
        }
      }
    }
    p.squashX = approach(p.squashX, 1, 16, dt);
    p.squashY = approach(p.squashY, 1, 16, dt);
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hurtTimer > 0) p.hurtTimer -= dt;
    if (p.aetherSurgeTimer > 0) p.aetherSurgeTimer = Math.max(0, p.aetherSurgeTimer - dt);
    if ((p.wardFlashTimer ?? 0) > 0) {
      p.wardFlashTimer = Math.max(0, (p.wardFlashTimer ?? 0) - dt);
    }
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.pulseCooldown > 0) p.pulseCooldown = Math.max(0, p.pulseCooldown - dt);
    if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);
    if (p.castTimer > 0) p.castTimer = Math.max(0, p.castTimer - dt);
    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) p.attackCombo = 0;
    }

    const regenRate =
      (getConfig('energyRegenRate') as number) +
      (assistActive ? 4 : 0) +
      (p.aetherSurgeTimer > 0 ? RELIC_SURGE_ENERGY_REGEN_BONUS : 0);
    p.hp = clamp(Number.isFinite(p.hp) ? p.hp : 0, 0, p.maxHp);
    p.energy = clamp(
      (Number.isFinite(p.energy) ? p.energy : 0) + regenRate * dt,
      0,
      p.maxEnergy,
    );

    const maxSpeed = getConfig('playerMaxSpeedX') as number;
    const accel = p.grounded
      ? (getConfig('groundAccel') as number)
      : (getConfig('airAccel') as number);
    const decel = p.grounded
      ? (getConfig('groundDecel') as number)
      : (getConfig('airDecel') as number);
    const skidDecel = getConfig('skidDecel') as number;
    const skidThresh = getConfig('skidThreshold') as number;
    const coyoteWindow = usingTouch
      ? 0.16
      : (getConfig('coyoteTimeGracePeriod') as number);
    const jumpBufWindow = usingTouch
      ? 0.16
      : (getConfig('jumpBufferPeriod') as number);

    if (p.grounded) {
      p.coyoteTimer = 0;
      p.jumpCount = 0;
    } else {
      p.coyoteTimer += dt;
    }
    if (edges.jump) p.jumpBufferTimer = jumpBufWindow;
    else if (p.jumpBufferTimer > 0) p.jumpBufferTimer -= dt;

    // Phase Dash (15 energy cost + 0.62s cooldown)
    const dashCost = getConfig('dashCost') as number;
    if (edges.dash) {
      if (p.dashTimer <= 0) {
        if (p.dashCooldown > 0) {
          pulseDeniedFeedback('dash', 'cooldown');
        } else if (p.energy < dashCost) {
          pulseDeniedFeedback('dash', 'energy');
        } else {
          p.energy -= dashCost;
          const surgeCdMult = p.aetherSurgeTimer > 0 ? RELIC_SURGE_CD_MULT : 1.0;
          p.dashTimer = getConfig('dashDuration') as number;
          p.dashCooldown = (getConfig('dashCooldown') as number) * surgeCdMult;
          p.dashDir =
            Math.abs(moveAxis) > 0.15
              ? moveAxis > 0
                ? 1
                : -1
              : p.facing === 'right'
                ? 1
                : -1;
          p.facing = p.dashDir > 0 ? 'right' : 'left';
          p.vy = 0;
          p.squashX = 1.26;
          p.squashY = 0.78;
          p.animState.currentAction = 'dash';
          p.animState.currentFrame = 0;
          p.animState.timer = 0;
          markTutorialDone('dash');
          gameAudio.playArcadeLaser();
          spawnParticles(w, p.x + p.w / 2, p.y + p.h / 2, 9, THEME.present.accent, 210, 0, pScale, 3);
        }
      }
    }

    // Aether Pulse (35 energy cost + 1.1s cooldown)
    if (edges.pulse && p.castTimer <= 0) {
      fireAetherPulse(w, pScale);
    }

    // 3-Hit Energy Blade Combo (0 cost! Restores energy on hit!)
    if (edges.strike && p.attackCooldown <= 0 && p.hurtTimer <= 0) {
      p.attackCombo = (p.attackCombo % 3) + 1;
      p.attackTimer = 0.2;
      p.attackCooldown = p.attackCombo === 3 ? 0.28 : 0.18;
      p.comboResetTimer = 0.78;
      p.attackId = w.nextAttackId++;
      p.animState.currentAction = 'sword_attack';
      p.animState.currentFrame = 0;
      p.animState.timer = 0;
      p.vx += (p.facing === 'right' ? 1 : -1) * (p.attackCombo === 3 ? 130 : 90);
      markTutorialDone('strike');
      gameAudio.playSwordClash();
      if (p.attackCombo === 3) {
        gameAudio.playTone({type: 'triangle', freq: 620, freqTo: 980, dur: 0.14, gain: 0.05});
      }
    }

    // Horizontal Velocity
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDir * (getConfig('dashSpeed') as number);
      p.vy = 0;
      if (q !== 'low' && Math.random() < 0.72) {
        spawnAfterimage(w, p);
      }
    } else if (p.hurtTimer <= 0) {
      if (Math.abs(moveAxis) > 0.08) {
        const desiredDir = Math.sign(moveAxis);
        p.facing = desiredDir > 0 ? 'right' : 'left';
        const isSkidding =
          p.grounded &&
          Math.abs(p.vx) > skidThresh &&
          Math.sign(p.vx) !== desiredDir;
        p.vx += desiredDir * (isSkidding ? skidDecel : accel) * dt;
        const cap = maxSpeed * Math.min(1, Math.abs(moveAxis) + 0.15);
        p.vx = clamp(p.vx, -cap, cap);
      } else {
        if (Math.abs(p.vx) <= decel * dt) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * decel * dt;
      }
    }

    // Jump / Wall-Kick / Double-Jump (includes wall-coyote grace for clean directional kicks)
    const doubleJumpAllowed = Boolean(getConfig('doubleJumpEnabled'));
    if (p.jumpBufferTimer > 0) {
      const canGroundJump =
        p.grounded || (p.coyoteTimer < coyoteWindow && p.jumpCount === 0);
      const effectiveWallDir: -1 | 0 | 1 =
        p.onWall !== 0
          ? p.onWall
          : w.wallCoyoteTimer > 0
            ? w.lastWallDir
            : 0;
      if (canGroundJump) {
        p.vy = getConfig('playerJumpForce') as number;
        p.grounded = false;
        w.ridingPlatformId = null;
        p.jumpCount = 1;
        p.jumpBufferTimer = 0;
        p.squashX = 0.82;
        p.squashY = 1.24;
        markTutorialDone('jump');
        gameAudio.playRetroJump();
        spawnParticles(w, p.x + p.w / 2, p.y + p.h, 6, '#e0f2fe', 110, 260, pScale, 2.8);
      } else if (effectiveWallDir !== 0) {
        p.vx = -effectiveWallDir * (getConfig('wallKickVx') as number);
        p.vy = getConfig('wallKickVy') as number;
        p.facing = effectiveWallDir > 0 ? 'left' : 'right';
        w.ridingPlatformId = null;
        w.wallCoyoteTimer = 0;
        w.lastWallDir = 0;
        p.jumpCount = 1;
        p.jumpBufferTimer = 0;
        p.squashX = 0.8;
        p.squashY = 1.22;
        markTutorialDone('jump');
        gameAudio.playRetroJump();
        gameAudio.playTone({type: 'triangle', freq: 290, freqTo: 180, dur: 0.06, gain: 0.04});
        spawnParticles(w, effectiveWallDir > 0 ? p.x + p.w : p.x, p.y + p.h / 2, 7, '#67e8f9', 140, 200, pScale, 3);
      } else if (doubleJumpAllowed && p.jumpCount < 2) {
        p.vy = getConfig('playerDoubleJumpForce') as number;
        p.jumpCount = 2;
        p.jumpBufferTimer = 0;
        p.squashX = 0.78;
        p.squashY = 1.22;
        resetAnim(p.animState, 'jump');
        markTutorialDone('jump');
        gameAudio.playRetroJump();
        gameAudio.playTone({type: 'sine', freq: 540, freqTo: 880, dur: 0.11, gain: 0.05});
        spawnParticles(w, p.x + p.w / 2, p.y + p.h, 9, '#67e8f9', 170, 0, pScale, 3);
      }
    }

    if (jumpReleased && p.vy < -160) p.vy *= 0.52;

    if (p.dashTimer <= 0) {
      let grav = getConfig('gravityFalling') as number;
      if (p.vy < 0) {
        grav =
          Math.abs(p.vy) < (getConfig('apexThreshold') as number)
            ? (getConfig('gravityApex') as number)
            : (getConfig('gravityRising') as number);
      }
      p.vy += grav * dt;
      if (p.onWall !== 0 && p.vy > (getConfig('wallSlideMaxSpeed') as number)) {
        p.vy = getConfig('wallSlideMaxSpeed') as number;
      }
      p.vy = Math.min(p.vy, getConfig('maxFallSpeed') as number);
    }

    // Separate X / Y AABB collision resolution
    const solids = fillSolidPlatforms(w);
    p.onWall = 0;
    p.x += p.vx * dt;
    p.x = clamp(p.x, 8, w.level.width - p.w - 8);

    // Push movable Rune Monoliths smoothly (with center-relative dir & world bounds clamp)
    for (const blk of w.blocks) {
      if (blk.timeline !== 'both' && blk.timeline !== w.timeline) continue;
      if (rectOverlap(p.x, p.y, p.w, p.h, blk.x, blk.y, blk.w, blk.h)) {
        if (p.y + p.h > blk.y + 12 && p.y < blk.y + blk.h - 6) {
          const pushDir =
            Math.abs(p.vx) >= 1
              ? p.vx > 0
                ? 1
                : -1
              : p.x + p.w / 2 < blk.x + blk.w / 2
                ? 1
                : -1;
          if (Math.abs(p.vx) >= 1) {
            blk.x += p.vx * dt * 0.72;
            markTutorialDone('block');
          }
          blk.x = clamp(blk.x, 8, w.level.width - blk.w - 8);
          for (const s of solids) {
            if (rectOverlap(blk.x, blk.y, blk.w, blk.h, s.x, s.y, s.w, s.h)) {
              blk.x = pushDir > 0 ? s.x - blk.w : s.x + s.w;
            }
          }
          p.x = pushDir > 0 ? blk.x - p.w : blk.x + blk.w;
        }
      }
    }

    for (const s of solids) {
      if (rectOverlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) {
        // Ignore sub-3px floor lips across adjacent platforms so running across seams never snags
        if (s.ref.kind !== 'wall' && s.ref.kind !== 'gate' && p.y + p.h - s.y <= 3) {
          continue;
        }
        if (p.vx > 0) {
          p.x = s.x - p.w;
          p.vx = 0;
          if (!p.grounded) p.onWall = 1;
        } else if (p.vx < 0) {
          p.x = s.x + s.w;
          p.vx = 0;
          if (!p.grounded) p.onWall = -1;
        }
      }
    }

    p.wasGrounded = p.grounded;
    p.grounded = false;
    const prevRidingId = w.ridingPlatformId;
    w.ridingPlatformId = null;
    p.y += p.vy * dt;
    if (p.y < 0) {
      p.y = 0;
      if (p.vy < 0) p.vy = 0;
    }

    const cornerThresh = getConfig('cornerCorrectionThreshold') as number;
    for (const s of solids) {
      if (rectOverlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) {
        if (p.vy >= 0) {
          p.y = s.y - p.h;
          p.vy = 0;
          p.grounded = true;
          if (s.ref.kind === 'moving') {
            // Horizontal carry already applied at start of frame when riding; apply only on first landing frame
            if (prevRidingId !== s.ref.id && s.ref.vx !== 0) {
              p.x = clamp(p.x + s.ref.vx * dt, 8, w.level.width - p.w - 8);
            }
            w.ridingPlatformId = s.ref.id;
          }
        } else {
          const overlapLeft = p.x + p.w - s.x;
          const overlapRight = s.x + s.w - p.x;
          if (overlapLeft > 0 && overlapLeft < cornerThresh) {
            p.x -= overlapLeft;
          } else if (overlapRight > 0 && overlapRight < cornerThresh) {
            p.x += overlapRight;
          } else {
            p.y = s.y + s.h;
            p.vy = 0;
          }
        }
      }
    }

    // Stand on top of Movable Rune Monoliths
    for (const blk of w.blocks) {
      if (blk.timeline !== 'both' && blk.timeline !== w.timeline) continue;
      if (rectOverlap(p.x, p.y, p.w, p.h, blk.x, blk.y, blk.w, blk.h)) {
        if (p.vy >= 0 && p.y + p.h - p.vy * dt <= blk.y + 18) {
          p.y = blk.y - p.h;
          p.vy = 0;
          p.grounded = true;
        }
      }
    }

    // Compute exact ground surface below Guardian for dynamic contact shadow
    // Track wall-coyote grace window (cleared when grounded)
    if (p.grounded) {
      w.wallCoyoteTimer = 0;
      w.lastWallDir = 0;
    } else if (p.onWall !== 0) {
      w.lastWallDir = p.onWall;
      w.wallCoyoteTimer = 0.12;
    } else if (w.wallCoyoteTimer > 0) {
      w.wallCoyoteTimer = Math.max(0, w.wallCoyoteTimer - dt);
    }

    w.playerGroundY = p.grounded
      ? p.y + p.h
      : findGroundBelow(solids, p.x + p.w / 2, p.y + p.h);

    if (p.grounded && !p.wasGrounded) {
      p.squashX = 1.2;
      p.squashY = 0.82;
      gameAudio.playJumpLandingThud();
    }
    if (p.grounded && Math.abs(p.vx) > 90) {
      p.footstepTimer -= dt;
      if (p.footstepTimer <= 0) {
        p.footstepTimer = 0.28;
        gameAudio.playFootstepStone();
      }
    }

    // Block gravity + moving-platform carry + pit safety reset (respects active timeline!)
    for (const blk of w.blocks) {
      if (blk.timeline !== 'both' && blk.timeline !== w.timeline) continue;
      // Check if block rests directly on a moving platform so it rides smoothly in X & Y
      for (const s of solids) {
        if (s.ref.kind !== 'moving') continue;
        const onTop =
          blk.x + blk.w > s.x + 2 &&
          blk.x < s.x + s.w - 2 &&
          Math.abs(blk.y + blk.h - s.y) <= 6;
        if (onTop) {
          blk.x = clamp(blk.x + s.ref.vx * dt, 8, w.level.width - blk.w - 8);
          blk.y = s.y - blk.h;
          blk.vy = 0;
          break;
        }
      }
      blk.vy = Math.min(blk.vy + 1800 * dt, 780);
      blk.y += blk.vy * dt;
      for (const s of solids) {
        if (rectOverlap(blk.x, blk.y, blk.w, blk.h, s.x, s.y, s.w, s.h)) {
          if (blk.vy >= 0) {
            blk.y = s.y - blk.h;
            blk.vy = 0;
          }
        }
      }
      if (blk.y > w.level.height + 160) {
        resetBlockToSpawn(
          blk,
          p,
          w.level.width,
          w.plates,
          w.blocks,
          w.timeline,
        );
        w.beamDirtyKey = '';
      }
    }

    // Pit fall -> safe respawn at nearest lit checkpoint (NEVER absorbed by Aether Ward)
    if (p.y > w.level.height + 130) {
      damagePlayer(w, 1, 0, pScale, false, true);
      if (p.hp > 0) {
        p.x = p.checkpointX;
        p.y = p.checkpointY - 12;
        p.vx = 0;
        p.vy = 0;
        w.ridingPlatformId = null;
        w.wallCoyoteTimer = 0;
        w.lastWallDir = 0;
      }
    }

    // Pressure Plates (clean finite hold-plate state machine; monolith plates ignore player weight!)
    const plateRes = stepPressurePlates(w.plates, p, w.blocks, w.timeline, dt);
    const activeGates = plateRes.activeGates;
    if (
      plateRes.playerOnEmptyBlockPlate.length > 0 &&
      w.time - w.lastEmptyPlateHintAt > 2.6
    ) {
      w.lastEmptyPlateHintAt = w.time;
      const hintPlate = w.plates.find((item) => item.id === plateRes.playerOnEmptyBlockPlate[0]);
      if (hintPlate) {
        spawnFloatingText(
          w,
          hintPlate.x + hintPlate.w / 2,
          hintPlate.y - 26,
          'Needs Rune Monolith',
          '#f5cf84',
        );
      }
    }
    for (const pl of w.plates) {
      if (plateRes.newlyActivated.includes(pl.id)) {
        gameAudio.playConfirmSelect();
      } else if (plateRes.newlyDeactivated.includes(pl.id)) {
        gameAudio.playTone({type: 'triangle', freq: 130, freqTo: 82, dur: 0.16, gain: 0.06});
      }
      pl.animState.currentAction = pl.active ? 'other' : 'idle';
      sprites.plate.stepState(pl.animState, dt);
    }

    // Dirty-flagged Light Beams + finite Aether Pulse resonance timers
    updateLightBeamsIfDirty(w, solids);
    for (const py of w.pylons) {
      const rawPulse = w.pylonPulseTimers[py.id] ?? 0;
      const clampedPulse = Number.isFinite(rawPulse)
        ? Math.min(PYLON_PULSE_DURATION, Math.max(0, rawPulse - dt))
        : 0;
      w.pylonPulseTimers[py.id] = clampedPulse;
      const beamLit = w.poweredPylons.has(py.id);
      const nowPow = beamLit || clampedPulse > 0;
      if (nowPow && !py.powered) {
        gameAudio.playPowerupChime();
        spawnFloatingText(
          w,
          py.x + py.w / 2,
          py.y - 16,
          beamLit ? 'BEAM LOCKED!' : 'BYPASS (4.5s)',
          beamLit ? '#34d399' : '#fcd34d',
        );
      }
      py.beamPowered = beamLit;
      py.pulseRemaining = clampedPulse;
      py.powered = nowPow;
      py.animState.currentAction = py.powered ? 'other' : 'idle';
      sprites.pylon.stepState(py.animState, dt);
      if (py.powered) activeGates.add(py.targetGateId);
    }

    for (const plat of w.platforms) {
      if (plat.kind === 'gate') {
        const wasOpen = isGateOpen(plat);
        const startedOpening = stepGateState(
          plat,
          activeGates.has(plat.id),
          p,
          w.blocks,
          w.timeline,
          w.level.width,
          dt,
        );
        const nowOpen = isGateOpen(plat);
        if (startedOpening) {
          gameAudio.playTone({type: 'triangle', freq: 110, freqTo: 65, dur: 0.28, gain: 0.08});
        }
        // Strictly mutually exclusive SEALED / UNSEALED feedback synced 1:1 to collision truth!
        if (!wasOpen && nowOpen) {
          spawnFloatingText(w, plat.x + plat.w / 2, plat.y - 26, 'UNSEALED', '#6ee7b7');
        } else if (wasOpen && !nowOpen) {
          spawnFloatingText(w, plat.x + plat.w / 2, plat.y - 26, 'SEALED', '#f5cf84');
        }
      }
    }

    // Checkpoints (never allow an earlier lantern to overwrite a further active checkpoint backward)
    for (const cp of w.checkpoints) {
      if (
        !cp.lit &&
        rectOverlap(p.x, p.y, p.w, p.h, cp.x - 24, cp.y, cp.w + 48, cp.h)
      ) {
        cp.lit = true;
        if (cp.spawnX >= p.checkpointX) {
          p.checkpointX = cp.spawnX;
          p.checkpointY = cp.spawnY;
          p.hp = p.maxHp;
          w.checkpointScore = gameStateRef.current.score;
          spawnFloatingText(w, cp.x + cp.w / 2, cp.y - 8, 'CHECKPOINT', '#67e8f9');
        } else {
          spawnFloatingText(w, cp.x + cp.w / 2, cp.y - 8, 'LANTERN LIT', '#67e8f9');
        }
        markTutorialDone('checkpoint');
        gameAudio.playPowerupChime();
        spawnParticles(w, cp.x + cp.w / 2, cp.y + 24, 14, '#67e8f9', 180, -40, pScale, 3.2);
      }
      setAnim(cp.animState, cp.lit ? 'other' : 'idle');
      sprites.lantern.stepState(cp.animState, dt);
    }

    // Hazards
    for (const hz of w.hazards) {
      if (hz.timeline === 'both' || hz.timeline === w.timeline) {
        if (
          rectOverlap(
            p.x + 4, p.y + 8, p.w - 8, p.h - 10, hz.x + 4, hz.y + 8, hz.w - 8, hz.h - 8,
          )
        ) {
          damagePlayer(w, 1, p.facing === 'right' ? -1 : 1, pScale);
        }
      }
      sprites.thorns.stepState(hz.animState, dt);
    }

    // Collectibles
    const pickupPad = assistActive ? 16 : 6;
    const bossBlockingFragment = Boolean(w.boss && !w.boss.defeated);
    for (const col of w.collectibles) {
      if (col.collected) continue;
      if (col.kind === 'fragment') sprites.fragment.stepState(col.animState, dt);
      else sprites.relic.stepState(col.animState, dt);
      if (col.timeline !== 'both' && col.timeline !== w.timeline) continue;
      if (
        rectOverlap(
          p.x, p.y, p.w, p.h,
          col.x - pickupPad, col.y - pickupPad, col.w + pickupPad * 2, col.h + pickupPad * 2,
        )
      ) {
        if (col.kind === 'fragment' && bossBlockingFragment) continue;
        col.collected = true;
        if (col.kind === 'relic') {
          col.alreadyRecovered = true;
          const pts = getConfig('scorePerRelic') as number;
          const reward = applyRelicPickup(p);
          w.relicsThisRun += 1;
          w.checkpointScore += pts;
          levelStartScoreRef.current += pts;
          markTutorialDone('interact');
          setGameState((prev) => ({...prev, score: prev.score + pts}));
          gameAudio.playCoinPickup();
          gameAudio.playPowerupChime();
          spawnParticles(w, col.x + col.w / 2, col.y + col.h / 2, 18, '#fcd34d', 230, 110, pScale, 3.8);
          spawnFloatingText(
            w,
            col.x + col.w / 2,
            col.y - 10,
            `RELIC +${pts} · ${reward.shortLabel}`,
            reward.kind === 'heal' ? '#86efac' : reward.kind === 'ward' ? '#fde68a' : '#fef08a',
          );
          const catalogEntry = RELIC_CATALOG.find((rc) => rc.id === col.id);
          setLoreToast({
            title: catalogEntry ? `${catalogEntry.name} · ${reward.shortLabel}` : `Sun Relic · ${reward.shortLabel}`,
            text: reward.toastText,
          });
          if (loreToastTimerRef.current) clearTimeout(loreToastTimerRef.current);
          loreToastTimerRef.current = setTimeout(() => setLoreToast(null), 3200);
          setHud((prev) => ({
            ...prev,
            hp: p.hp,
            maxHp: p.maxHp,
            ward: p.aetherWard,
            surgeSec: Math.ceil(p.aetherSurgeTimer),
          }));
          persistSave((prev) => ({
            ...prev,
            relicsFound: {...prev.relicsFound, [col.id]: true},
          }));
        } else {
          resetTransientRealmBuffs(p);
          const pts = getConfig('scorePerFragment') as number;
          const lvlNum = w.level.levelNumber;
          const runTime =
            Number.isFinite(w.levelTimer) && w.levelTimer > 0
              ? w.levelTimer
              : 0.01;
          const medal = computeMedal(lvlNum, runTime);
          const nextScore = gameStateRef.current.score + pts;
          persistSave((prev) => {
            const rawBest = prev.bestTimes[lvlNum];
            const validBest =
              typeof rawBest === 'number' && Number.isFinite(rawBest) && rawBest > 0
                ? rawBest
                : undefined;
            const prevMedal = prev.medals[lvlNum];
            const nextUnlocked = Math.min(LEVELS.length, Math.max(prev.unlockedLevel, lvlNum + 1));
            return {
              ...prev,
              unlockedLevel: nextUnlocked,
              lastPlayedLevel: Math.min(LEVELS.length, lvlNum + 1),
              completedLevels: {
                ...(prev.completedLevels ?? {}),
                [lvlNum]: true,
              },
              bestTimes: {
                ...prev.bestTimes,
                [lvlNum]: validBest ? Math.min(validBest, runTime) : runTime,
              },
              medals: {
                ...prev.medals,
                [lvlNum]: medalRank(medal) > medalRank(prevMedal) ? medal : prevMedal ?? medal,
              },
            };
          });
          setLevelSummary({
            level: lvlNum,
            time: runTime,
            medal,
            relics: w.collectibles.filter(
              (c) => c.kind === 'relic' && (c.collected || saveDataRef.current.relicsFound[c.id]),
            ).length,
          });
          if (lvlNum >= LEVELS.length) {
            setGameState((prev) => ({...prev, score: nextScore, status: 'VICTORY'}));
          } else {
            setGameState((prev) => ({...prev, score: nextScore, status: 'LEVEL_COMPLETE'}));
          }
          return;
        }
      }
    }

    // Contextual interact prompts & sequential tutorial cues (100% parity with triggerInteract!)
    let prompt: {label: string; kind: 'prism' | 'lore' | 'block'; id: string} | null = null;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    const interactBoost = assistActive ? 1.25 : 1.0;
    for (const pr of w.prisms) {
      sprites.prismProp.stepState(pr.animState, dt);
      if (
        !pr.isEmitter &&
        pr.angles.length > 1 &&
        (pr.timeline === 'both' || pr.timeline === w.timeline)
      ) {
        if (Math.hypot(pr.x + pr.w / 2 - pcx, pr.y + pr.h / 2 - pcy) <= PRISM_INTERACT_RADIUS * interactBoost) {
          prompt = {
            label: usingTouch ? 'Tap to Rotate Prism' : 'F · Rotate Prism',
            kind: 'prism',
            id: pr.id,
          };
        }
      }
    }
    for (const lt of w.loreTablets) {
      sprites.lore.stepState(lt.animState, dt);
      if (!prompt && Math.hypot(lt.x + lt.w / 2 - pcx, lt.y + lt.h / 2 - pcy) <= LORE_INTERACT_RADIUS * interactBoost) {
        prompt = {
          label: usingTouch ? 'Tap to Read Tablet' : 'F · Read Tablet',
          kind: 'lore',
          id: lt.id,
        };
      }
    }
    if (!prompt) {
      const resettableBlk = findInteractableBlock(
        pcx,
        pcy,
        w.blocks,
        w.plates,
        w.timeline,
        interactBoost,
      );
      if (resettableBlk) {
        prompt = {
          label: usingTouch ? 'Tap to Reset Monolith' : 'F · Reset Monolith',
          kind: 'block',
          id: resettableBlk.id,
        };
      }
    }
    if (w.portal) {
      sprites.portal.stepState(w.portal.animState, dt);
    }
    setInteractPrompt((prev) =>
      prev?.id === prompt?.id && prev?.label === prompt?.label ? prev : prompt,
    );

    if (w.level.levelNumber === 2 && p.x > 1490) {
      markTutorialDone('chain');
    }
    const doneTuts = saveDataRef.current.completedTutorials ?? {};
    const nearbyTut =
      TUTORIAL_CUES.find(
        (c) =>
          c.levelNumber === w.level.levelNumber &&
          !doneTuts[c.id] &&
          Math.hypot(c.x - pcx, c.y - pcy) <= c.radius,
      ) ?? null;
    setActiveTutorial((prev) => (prev?.id === nearbyTut?.id ? prev : nearbyTut));

    // Melee Attack Hitbox
    const attackHitbox =
      p.attackTimer > 0.04
        ? {
            x: p.facing === 'right' ? p.x + p.w - 6 : p.x - 70,
            y: p.y + 4,
            w: 76,
            h: p.h - 4,
            dmg:
              (getConfig('playerAttackDamage') as number) +
              (p.attackCombo === 3 ? 1 : 0),
          }
        : null;

    // --- Update Enemies ---
    const strikeEnergyGain = getConfig('strikeEnergyGain') as number;
    const enemySpeedScale = assistActive ? 0.85 : 1.0;
    for (const en of w.enemies) {
      if (!en.alive) {
        if (en.dyingTimer > 0) {
          en.dyingTimer -= dt;
          const r = en.kind === 'wisp' ? sprites.wisp : en.kind === 'sentinel' ? sprites.sentinel : sprites.stalker;
          r.stepState(en.animState, dt);
        }
        continue;
      }

      const active = en.timeline === 'both' || en.timeline === w.timeline;
      if (en.hurtFlash > 0) en.hurtFlash -= dt;
      if (en.stunTimer > 0) en.stunTimer -= dt;
      if (en.attackCooldown > 0) en.attackCooldown -= dt;

      if (active) {
        const distX = p.x + p.w / 2 - (en.x + en.w / 2);
        const distY = p.y + p.h / 2 - (en.y + en.h / 2);
        const dist = Math.hypot(distX, distY);
        const playerDir: 'left' | 'right' = distX >= 0 ? 'right' : 'left';
        const sentinelAggro =
          en.kind === 'sentinel' &&
          Math.abs(distX) < 340 &&
          Math.abs(distY) < 130;

        if ((en.turnPauseTimer ?? 0) > 0) {
          en.turnPauseTimer = Math.max(0, (en.turnPauseTimer ?? 0) - dt);
        }

        if (en.stunTimer > 0) {
          if (en.hurtFlash <= 0) {
            setAnim(en.animState, 'idle');
          }
        } else {
          if (en.state === 'patrol') {
            if (sentinelAggro) {
              // Armored Rift Sentinel holds ground / advances deliberately toward player
              // (NEVER turns its back and walks away during attackCooldown!)
              if (en.facing !== playerDir) {
                const tp = en.turnPauseTimer ?? 0;
                if (tp <= 0) {
                  en.turnPauseTimer = 0.36;
                } else if (tp <= 0.05) {
                  en.facing = playerDir;
                  en.vx = (playerDir === 'right' ? 1 : -1) * Math.abs(en.vx || 65);
                  en.turnPauseTimer = 0;
                }
                if (en.hurtFlash <= 0) setAnim(en.animState, 'idle');
              } else {
                const desiredDir = playerDir === 'right' ? 1 : -1;
                if (Math.abs(distX) > 96) {
                  en.vx = desiredDir * 58;
                  en.x = clamp(
                    en.x + en.vx * enemySpeedScale * dt,
                    en.patrolMinX,
                    Math.max(en.patrolMinX, en.patrolMaxX - en.w),
                  );
                  if (en.hurtFlash <= 0) setAnim(en.animState, 'walk');
                } else {
                  if (en.hurtFlash <= 0) setAnim(en.animState, 'idle');
                }
              }
              if (dist < 185 && en.attackCooldown <= 0 && en.facing === playerDir) {
                en.state = 'telegraph';
                en.stateTimer = 0.55;
              }
            } else if ((en.turnPauseTimer ?? 0) > 0 && en.kind !== 'wisp') {
              // Brief readable idle pause before turning around at patrol edges
              if (en.hurtFlash <= 0) setAnim(en.animState, 'idle');
              if ((en.turnPauseTimer ?? 0) <= 0.05) {
                en.turnPauseTimer = 0;
              }
            } else {
              en.x += en.vx * enemySpeedScale * dt;
              if (en.x <= en.patrolMinX) {
                en.x = en.patrolMinX;
                en.vx = Math.abs(en.vx || 65);
                if (en.kind !== 'wisp') en.turnPauseTimer = 0.4;
              } else if (en.x + en.w >= en.patrolMaxX) {
                en.x = en.patrolMaxX - en.w;
                en.vx = -Math.abs(en.vx || 65);
                if (en.kind !== 'wisp') en.turnPauseTimer = 0.4;
              }
              if (en.kind === 'wisp') {
                en.y = en.baseY + Math.sin(w.time * 2.6 + en.patrolMinX) * 18;
              }
              en.facing = en.vx >= 0 ? 'right' : 'left';
              setAnim(
                en.animState,
                en.hurtFlash > 0 ? 'hurt' : en.kind === 'wisp' ? 'idle' : 'walk',
              );

              if (dist < (en.kind === 'wisp' ? 300 : 185) && en.attackCooldown <= 0) {
                en.state = 'telegraph';
                en.stateTimer =
                  en.kind === 'wisp' ? 0.58 : en.kind === 'sentinel' ? 0.55 : 0.42;
                en.facing = playerDir;
              }
            }
          } else if (en.state === 'telegraph') {
            if (en.hurtFlash <= 0) {
              setAnim(en.animState, 'idle');
            }
            en.stateTimer -= dt;
            if (en.stateTimer <= 0) {
              en.state = 'attack';
              en.stateTimer = 0.35;
              en.animState.currentAction = 'attack';
              en.animState.currentFrame = 0;
              en.animState.timer = 0;
              if (en.kind === 'wisp') {
                const ang = Math.atan2(distY, distX);
                w.projectiles.push({
                  id: w.nextProjId++,
                  owner: 'enemy',
                  x: en.x + en.w / 2,
                  y: en.y + en.h / 2,
                  vx: Math.cos(ang) * 265 * enemySpeedScale,
                  vy: Math.sin(ang) * 265 * enemySpeedScale,
                  radius: 10,
                  damage: 1,
                  ttl: 2.2,
                  color: '#f43f5e',
                  animState: makeAnim('idle'),
                });
              } else if (en.kind === 'stalker') {
                en.x += (distX >= 0 ? 1 : -1) * 22;
              }
            }
          } else if (en.state === 'attack') {
            en.stateTimer -= dt;
            if (en.kind === 'stalker') {
              en.x += (en.facing === 'right' ? 1 : -1) * 250 * enemySpeedScale * dt;
              en.x = clamp(en.x, en.patrolMinX, Math.max(en.patrolMinX, en.patrolMaxX - en.w));
            }
            if (en.stateTimer <= 0) {
              en.state = 'patrol';
              en.attackCooldown = en.kind === 'sentinel' ? 1.25 : 1.45;
              // Keep facing player right after attacking so Sentinel never snaps away!
              if (en.kind === 'sentinel') {
                en.vx = (en.facing === 'right' ? 1 : -1) * Math.abs(en.vx || 65);
              }
            }
          }
        }

        if (
          attackHitbox &&
          en.hitId !== p.attackId &&
          rectOverlap(
            attackHitbox.x, attackHitbox.y, attackHitbox.w, attackHitbox.h,
            en.x, en.y, en.w, en.h,
          )
        ) {
          en.hitId = p.attackId;
          const hittingFrontShield =
            en.kind === 'sentinel' &&
            en.stunTimer <= 0 &&
            ((en.facing === 'left' && p.x + p.w / 2 < en.x + en.w / 2) ||
              (en.facing === 'right' && p.x + p.w / 2 > en.x + en.w / 2));
          if (hittingFrontShield) {
            gameAudio.playShieldBlock();
            spawnParticles(
              w,
              en.x + (p.x < en.x ? 6 : en.w - 6),
              en.y + en.h * 0.48,
              7,
              '#e2e8f0',
              170,
              120,
              pScale,
              2.6,
            );
            p.vx = (p.x < en.x ? -1 : 1) * 140;
            spawnFloatingText(w, en.x + en.w / 2, en.y - 10, 'GUARDED', '#cbd5e1');
          } else {
            en.hp -= attackHitbox.dmg;
            en.hurtFlash = 0.14;
            if (en.hp > 0 && en.state !== 'attack') resetAnim(en.animState, 'hurt');
            w.hitStopTimer = 0.04;
            w.shakeTrauma = Math.min(1, w.shakeTrauma + 0.14);
            p.energy = Math.min(p.maxEnergy, p.energy + strikeEnergyGain);
            spawnFloatingText(w, en.x + en.w / 2, en.y - 12, `+${strikeEnergyGain} ⚡`, '#67e8f9');
            gameAudio.playMeleePunch();
            spawnParticles(w, en.x + en.w / 2, en.y + en.h / 2, 8, '#67e8f9', 180, 120, pScale, 3);
            if (en.hp <= 0) {
              en.alive = false;
              en.dyingTimer = 0.55;
              resetAnim(en.animState, 'death');
              const awarded = tryAwardEnemyKill(
                w.rewardedEnemyIds,
                en.id,
                getConfig('scorePerEnemy') as number,
              );
              if (awarded > 0) {
                setGameState((prev) => ({...prev, score: prev.score + awarded}));
                spawnFloatingText(w, en.x + en.w / 2, en.y - 26, `+${awarded}`, '#fcd34d');
              }
              gameAudio.playChiptuneExplosion();
            }
          }
        }

        if (
          en.alive &&
          rectOverlap(
            p.x + 4, p.y + 4, p.w - 8, p.h - 8,
            en.x + 6, en.y + 6, en.w - 12, en.h - 12,
          )
        ) {
          damagePlayer(w, 1, p.x < en.x ? -1 : 1, pScale);
        }
      }

      const r = en.kind === 'wisp' ? sprites.wisp : en.kind === 'sentinel' ? sprites.sentinel : sprites.stalker;
      r.stepState(en.animState, dt);
    }

    // --- Update Boss Encounter ---
    const boss = w.boss;
    const finalizeBossDefeat = (target: BossState) => {
      if (target.defeated) return;
      const bcx = target.x + target.w / 2;
      const bcy = target.y + target.h / 2;
      target.defeated = true;
      target.active = false;
      target.dyingTimer = 1.1;
      target.animState.currentAction = 'death';
      target.animState.currentFrame = 0;
      target.animState.timer = 0;
      w.bossActiveForMusic = false;
      w.shakeTrauma = 1;
      // Clear any lingering enemy projectiles immediately on victory
      w.projectiles = w.projectiles.filter((proj) => proj.owner === 'player');
      const awarded = tryAwardEnemyKill(
        w.rewardedEnemyIds,
        target.id,
        getConfig('scorePerBoss') as number,
      );
      if (awarded > 0) {
        w.checkpointScore += awarded;
        setGameState((prev) => ({...prev, score: prev.score + awarded}));
      }
      gameAudio.playChiptuneExplosion();
      spawnParticles(w, bcx, bcy, 32, '#fcd34d', 360, 80, pScale, 4.5);
      spawnFloatingText(
        w,
        bcx,
        bcy - 24,
        awarded > 0 ? `VANQUISHED +${awarded}` : 'VANQUISHED',
        '#fcd34d',
      );
      const frag = w.collectibles.find((c) => c.kind === 'fragment');
      if (frag) {
        spawnParticles(w, frag.x + frag.w / 2, frag.y + frag.h / 2, 20, '#67e8f9', 260, 0, pScale, 4);
        spawnFloatingText(w, frag.x + frag.w / 2, frag.y - 18, 'FRAGMENT UNSEALED!', '#67e8f9');
      }
    };
    if (boss) {
      if (!boss.active && !boss.defeated && p.x > boss.arenaMinX - 80) {
        boss.active = true;
        w.bossActiveForMusic = true;
        spawnFloatingText(w, boss.x + boss.w / 2, boss.y - 30, boss.name, '#fcd34d');
      }
      if (boss.defeated) {
        if (boss.dyingTimer > 0) {
          boss.dyingTimer -= dt;
          const br =
            boss.kind === 'sovereign'
              ? sprites.sovereignBoss
              : boss.kind === 'sky'
                ? sprites.skyColossusBoss
                : sprites.prismBoss;
          br.stepState(boss.animState, dt);
        }
      } else if (boss.active) {
        if (boss.hurtFlash > 0) boss.hurtFlash -= dt;
        if ((boss.wardShatteredTimer ?? 0) > 0) {
          boss.wardShatteredTimer = Math.max(0, (boss.wardShatteredTimer ?? 0) - dt);
        }
        const isSovereign = boss.kind === 'sovereign';
        const phaseSpeedMult = isSovereign
          ? boss.phase === 3
            ? 1.14
            : 1.0
          : boss.phase === 3
            ? 1.24
            : 1.0;
        const speedMult = (assistActive ? 0.85 : 1.0) * phaseSpeedMult;
        const bcx = boss.x + boss.w / 2;
        const bcy = boss.y + boss.h / 2;
        boss.facing = p.x + p.w / 2 < bcx ? 'left' : 'right';

        if (boss.hp > 0) {
          const hpPct = boss.hp / boss.maxHp;
          if (hpPct < 0.35 && boss.phase < 3) {
            boss.phase = 3;
            boss.shieldActive = true;
            boss.shieldTimeline = w.timeline;
            if (isSovereign) {
              // Clean breather on phase transition so ward + attack never overlap
              boss.state = 'idle';
              boss.stateTimer = 0.95;
              boss.telegraphKind = undefined;
              spawnFloatingText(w, bcx, boss.y - 34, 'PHASE 3', '#fcd34d');
            }
          } else if (hpPct < 0.68 && boss.phase < 2) {
            boss.phase = 2;
            boss.shieldActive = true;
            boss.shieldTimeline = w.timeline;
            if (isSovereign) {
              boss.state = 'idle';
              boss.stateTimer = 0.9;
              boss.telegraphKind = undefined;
              spawnFloatingText(w, bcx, boss.y - 34, 'PHASE 2', '#fcd34d');
            }
          }

          if (boss.state === 'idle' || boss.state === 'recover') {
            const hoverAmp = isSovereign ? SOVEREIGN_HOVER_AMPLITUDE : 28;
            boss.y = boss.homeY + Math.sin(w.time * 2.1) * hoverAmp;
            // During recovery, Sovereign drifts gently back toward arena center instead of pinching edges
            if (isSovereign && boss.state === 'recover') {
              const arenaCenterX = clampSovereignArenaX(
                (boss.arenaMinX + boss.arenaMaxX - boss.w) / 2,
                boss.w,
                boss.arenaMinX,
                boss.arenaMaxX,
              );
              boss.x = approach(boss.x, arenaCenterX, 0.95, dt);
            }
            boss.stateTimer -= dt;
            if (boss.stateTimer <= 0) {
              boss.state = 'telegraph';
              boss.attackPattern = (boss.attackPattern + 1) % 3;
              const isCleave = boss.attackPattern === 1;
              boss.telegraphKind = isCleave ? 'cleave' : 'volley';
              boss.stateTimer = isSovereign
                ? isCleave
                  ? 0.68
                  : 0.66
                : 0.6;
            }
            setAnim(boss.animState, boss.hurtFlash > 0 ? 'hurt' : 'idle');
          } else if (boss.state === 'telegraph') {
            boss.stateTimer -= dt;
            if (boss.stateTimer <= 0) {
              const isCleave = boss.attackPattern === 1;
              boss.state = isCleave ? 'attack' : 'cast';
              boss.stateTimer = 0.65;
              boss.animState.currentAction = isCleave ? 'attack' : 'cast_spell';
              boss.animState.currentFrame = 0;
              boss.animState.timer = 0;
              // Sovereign separates Cleave Lunge and Projectile Volley cleanly (no simultaneous overlap!)
              if (!isSovereign || !isCleave) {
                const baseAng = Math.atan2(p.y + p.h / 2 - bcy, p.x + p.w / 2 - bcx);
                const shots = isSovereign
                  ? boss.phase === 3
                    ? 5
                    : boss.phase === 2
                      ? 4
                      : 3
                  : 3;
                const spread = isSovereign ? 0.28 : 0.24;
                const baseSpd = isSovereign
                  ? boss.phase === 3
                    ? 345
                    : boss.phase === 2
                      ? 325
                      : 305
                  : 315;
                for (let i = 0; i < shots; i++) {
                  const offset = (i - (shots - 1) / 2) * spread;
                  const spd = baseSpd * speedMult;
                  w.projectiles.push({
                    id: w.nextProjId++,
                    owner: 'enemy',
                    x: bcx,
                    y: bcy,
                    vx: Math.cos(baseAng + offset) * spd,
                    vy: Math.sin(baseAng + offset) * spd,
                    radius: isSovereign ? 14 : 13,
                    damage: 1,
                    ttl: 3.2,
                    color: isSovereign ? '#fbbf24' : '#f43f5e',
                    animState: makeAnim('idle'),
                  });
                }
                gameAudio.playArcadeLaser();
              } else {
                gameAudio.playSwordClash();
              }
            }
          } else if (boss.state === 'attack' || boss.state === 'cast') {
            boss.stateTimer -= dt;
            if (boss.state === 'attack') {
              if (isSovereign) {
                const rawTargetX =
                  p.x < bcx ? boss.arenaMinX + 260 : boss.arenaMaxX - boss.w - 220;
                const targetX = clampSovereignArenaX(
                  rawTargetX,
                  boss.w,
                  boss.arenaMinX,
                  boss.arenaMaxX,
                );
                const nextX = approach(boss.x, targetX, 1.15 * speedMult, dt);
                const maxStep = 260 * speedMult * dt;
                boss.x = clampSovereignArenaX(
                  boss.x + clamp(nextX - boss.x, -maxStep, maxStep),
                  boss.w,
                  boss.arenaMinX,
                  boss.arenaMaxX,
                );
              } else {
                const targetX = clamp(
                  p.x < bcx ? boss.arenaMinX + 120 : boss.arenaMaxX - 180,
                  boss.arenaMinX,
                  boss.arenaMaxX - boss.w,
                );
                boss.x = approach(boss.x, targetX, 1.8 * speedMult, dt);
              }
            }
            if (boss.stateTimer <= 0) {
              boss.state = 'recover';
              boss.telegraphKind = undefined;
              boss.stateTimer = isSovereign
                ? boss.phase === 3
                  ? 1.15
                  : 1.35
                : 1.35;
            }
          } else if (boss.state === 'hurt') {
            setAnim(boss.animState, 'hurt');
            // Gently drift toward arena center while stunned so counterattacking stays clear of edge spikes
            if (isSovereign) {
              const arenaCenterX = clampSovereignArenaX(
                (boss.arenaMinX + boss.arenaMaxX - boss.w) / 2,
                boss.w,
                boss.arenaMinX,
                boss.arenaMaxX,
              );
              boss.x = approach(boss.x, arenaCenterX, 0.75, dt);
            }
            boss.stateTimer -= dt;
            if (boss.stateTimer <= 0) {
              boss.state = 'idle';
              boss.stateTimer = isSovereign ? 0.95 : 0.8;
              boss.telegraphKind = undefined;
              setAnim(boss.animState, 'idle');
            }
          }

          if (
            attackHitbox &&
            boss.hitId !== p.attackId &&
            rectOverlap(
              attackHitbox.x, attackHitbox.y, attackHitbox.w, attackHitbox.h,
              boss.x + 24, boss.y + 20, boss.w - 48, boss.h - (isSovereign ? 16 : 28),
            )
          ) {
            boss.hitId = p.attackId;
            if (boss.shieldActive && boss.shieldTimeline === w.timeline) {
              gameAudio.playShieldBlock();
              spawnParticles(w, bcx, bcy, 9, THEME.past.accent, 210, 60, pScale, 3);
              spawnFloatingText(w, bcx, boss.y - 10, 'SHIFT TIMELINE!', THEME.past.accent);
            } else {
              boss.hp -= attackHitbox.dmg;
              boss.hurtFlash = 0.14;
              if (boss.hp > 0 && (boss.state === 'idle' || boss.state === 'recover')) {
                resetAnim(boss.animState, 'hurt');
              }
              w.hitStopTimer = 0.045;
              w.shakeTrauma = Math.min(1, w.shakeTrauma + 0.2);
              p.energy = Math.min(p.maxEnergy, p.energy + strikeEnergyGain);
              gameAudio.playMeleePunch();
              spawnParticles(w, bcx, bcy, 12, '#fcd34d', 240, 120, pScale, 3.8);
            }
          }

          if (
            isBossBodyContactHazardActive(boss) &&
            rectOverlap(
              p.x + 6,
              p.y + 6,
              p.w - 12,
              p.h - 12,
              boss.x + (isSovereign ? 46 : 36),
              boss.y + (isSovereign ? 38 : 28),
              boss.w - (isSovereign ? 92 : 72),
              boss.h - (isSovereign ? 60 : 44),
            )
          ) {
            damagePlayer(w, 1, p.x < bcx ? -1 : 1, pScale, true);
          }
        }

        if (boss.hp <= 0) {
          finalizeBossDefeat(boss);
        }

        const br =
          boss.kind === 'sovereign'
            ? sprites.sovereignBoss
            : boss.kind === 'sky'
              ? sprites.skyColossusBoss
              : sprites.prismBoss;
        br.stepState(boss.animState, dt);
      }
    }

    // --- Update Projectiles ---
    for (let i = w.projectiles.length - 1; i >= 0; i--) {
      const pr = w.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.ttl -= dt;
      sprites.orb.stepState(pr.animState, dt);
      let remove = pr.ttl <= 0;

      // Block projectiles cleanly against solid terrain walls and closed gates (no shooting through walls!)
      if (!remove) {
        for (const s of solids) {
          if (
            rectOverlap(
              pr.x - pr.radius * 0.65,
              pr.y - pr.radius * 0.65,
              pr.radius * 1.3,
              pr.radius * 1.3,
              s.x,
              s.y,
              s.w,
              s.h,
            )
          ) {
            remove = true;
            spawnParticles(w, pr.x, pr.y, 5, pr.color, 110, 0, pScale, 2.4);
            break;
          }
        }
      }
      if (remove) {
        w.projectiles.splice(i, 1);
        continue;
      }

      if (pr.owner === 'player') {
        // Aether Pulse orb resonates nearby conduit pylons temporarily (4.5s)
        for (const py of w.pylons) {
          if (py.timeline !== 'both' && py.timeline !== w.timeline) continue;
          if (
            rectOverlap(
              pr.x - pr.radius,
              pr.y - pr.radius,
              pr.radius * 2,
              pr.radius * 2,
              py.x - 10,
              py.y - 10,
              py.w + 20,
              py.h + 20,
            )
          ) {
            w.pylonPulseTimers[py.id] = PYLON_PULSE_DURATION;
            spawnParticles(w, py.x + py.w / 2, py.y + py.h * 0.4, 12, '#34d399', 180, 0, pScale, 3);
            remove = true;
            break;
          }
        }
        if (remove) {
          w.projectiles.splice(i, 1);
          continue;
        }
        for (const en of w.enemies) {
          if (!en.alive) continue;
          if (en.timeline !== 'both' && en.timeline !== w.timeline) continue;
          if (
            rectOverlap(
              pr.x - pr.radius, pr.y - pr.radius, pr.radius * 2, pr.radius * 2,
              en.x, en.y, en.w, en.h,
            )
          ) {
            en.hp -= pr.damage;
            en.hurtFlash = 0.14;
            en.stunTimer = 0.9;
            if (en.hp > 0) resetAnim(en.animState, 'hurt');
            const orbKnock = en.kind === 'sentinel' ? 10 : 24;
            en.x = clamp(en.x + (pr.vx >= 0 ? 1 : -1) * orbKnock, en.patrolMinX, Math.max(en.patrolMinX, en.patrolMaxX - en.w));
            remove = true;
            gameAudio.playMeleePunch();
            spawnParticles(w, pr.x, pr.y, 10, '#67e8f9', 180, 0, pScale, 3);
            if (en.hp <= 0) {
              en.alive = false;
              en.dyingTimer = 0.55;
              en.animState.currentAction = 'death';
              en.animState.currentFrame = 0;
              en.animState.timer = 0;
              const awarded = tryAwardEnemyKill(
                w.rewardedEnemyIds,
                en.id,
                getConfig('scorePerEnemy') as number,
              );
              if (awarded > 0) {
                setGameState((prev) => ({...prev, score: prev.score + awarded}));
                spawnFloatingText(w, en.x + en.w / 2, en.y - 26, `+${awarded}`, '#fcd34d');
              }
              gameAudio.playChiptuneExplosion();
            }
            break;
          }
        }
        if (
          !remove &&
          boss &&
          boss.active &&
          !boss.defeated &&
          rectOverlap(
            pr.x - pr.radius,
            pr.y - pr.radius,
            pr.radius * 2,
            pr.radius * 2,
            boss.x + 20,
            boss.y + 18,
            boss.w - 40,
            boss.kind === 'sovereign' ? boss.h - 10 : boss.h - 24,
          )
        ) {
          remove = true;
          if (boss.shieldActive && boss.shieldTimeline === w.timeline) {
            const shatterDur = boss.kind === 'sovereign' ? 1.35 : 0.85;
            boss.shieldActive = false;
            boss.state = 'hurt';
            boss.stateTimer = shatterDur;
            boss.wardShatteredTimer = shatterDur;
            boss.telegraphKind = undefined;
            resetAnim(boss.animState, 'hurt');
            spawnFloatingText(w, boss.x + boss.w / 2, boss.y - 12, 'WARD SHATTERED!', '#67e8f9');
            gameAudio.playSwordClash();
          } else {
            boss.hp -= pr.damage;
            boss.hurtFlash = 0.14;
            if (boss.hp > 0 && (boss.state === 'idle' || boss.state === 'recover')) {
              resetAnim(boss.animState, 'hurt');
            }
            gameAudio.playMeleePunch();
            spawnParticles(w, pr.x, pr.y, 12, '#67e8f9', 200, 0, pScale, 3.5);
            if (boss.hp <= 0) {
              w.projectiles.splice(i, 1);
              finalizeBossDefeat(boss);
              break;
            }
          }
        }
      } else {
        if (
          rectOverlap(
            pr.x - pr.radius, pr.y - pr.radius, pr.radius * 2, pr.radius * 2,
            p.x + 4, p.y + 4, p.w - 8, p.h - 8,
          )
        ) {
          damagePlayer(w, pr.damage, pr.vx >= 0 ? 1 : -1, pScale);
          remove = true;
        }
      }
      if (remove) w.projectiles.splice(i, 1);
    }

    // Player animation state (resets frame cleanly on transitions so non-looping states never skip!)
    const nextHeroAction =
      p.hurtTimer > 0
        ? 'hurt'
        : p.dashTimer > 0
          ? 'dash'
          : p.attackTimer > 0
            ? 'sword_attack'
            : p.castTimer > 0
              ? 'cast_spell'
              : !p.grounded && p.onWall !== 0
                ? 'climb_wall'
                : !p.grounded
                  ? 'jump'
                  : Math.abs(p.vx) > 28
                    ? 'run'
                    : 'idle';
    setAnim(p.animState, nextHeroAction);
    sprites.hero.stepState(p.animState, dt);

    // Natural collar-anchored scarf physics: gravity droop at rest, trailing smoothly when moving/dashing
    const facingSign = p.facing === 'right' ? 1 : -1;
    const anchorX = p.x + p.w / 2 - facingSign * 4;
    const anchorY = p.y + 24;
    const segLen = 4.6;
    if (p.scarf.length > 0) {
      p.scarf[0].x = anchorX;
      p.scarf[0].y = anchorY;
      const moveRatio = Math.min(1.5, Math.abs(p.vx) / 260);
      const trailWindX = -p.vx * 0.028 - (moveRatio > 0.15 ? facingSign * 2.4 * moveRatio : facingSign * 0.45);
      const flutterScale = moveRatio > 0.15 || !p.grounded ? 1.55 : 0.35;
      for (let i = 1; i < p.scarf.length; i++) {
        const prev = p.scarf[i - 1];
        const cur = p.scarf[i];
        const sway = Math.sin(w.time * 6.2 + i * 0.9) * flutterScale;
        const targetX = prev.x + trailWindX + (moveRatio > 0.15 ? sway * 0.3 : 0);
        const targetY = prev.y + 4.2 - Math.min(3.1, Math.abs(p.vx) * 0.008) + p.vy * -0.002 + sway * 0.28;
        cur.x = approach(cur.x, targetX, 14, dt);
        cur.y = approach(cur.y, targetY, 14, dt);
        // Enforce tight cloth segment constraint so scarf never stretches or detaches!
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const dist = Math.hypot(dx, dy);
        if (dist > segLen) {
          const inv = segLen / dist;
          cur.x = prev.x + dx * inv;
          cur.y = prev.y + dy * inv;
        }
      }
    }

    // Update pooled FX (zero splice/shift allocations!)
    for (let i = 0; i < w.particles.length; i++) {
      const pt = w.particles[i];
      if (pt.life <= 0) continue;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.life -= dt;
    }
    for (let i = 0; i < w.floatingTexts.length; i++) {
      const ft = w.floatingTexts[i];
      if (ft.life <= 0) continue;
      ft.y += ft.vy * dt;
      ft.life -= dt;
    }
    for (let i = 0; i < w.afterimages.length; i++) {
      const ai = w.afterimages[i];
      if (ai.life > 0) ai.life -= dt;
    }
    for (let i = w.shockwaves.length - 1; i >= 0; i--) {
      const sw = w.shockwaves[i];
      sw.life -= dt;
      const prog = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = sw.maxRadius * prog;
      if (sw.life <= 0) w.shockwaves.splice(i, 1);
    }

    // Landscape-optimized adaptive zoom & smooth damped look-ahead camera
    const {w: vw, h: vh} = viewportRef.current;
    const targetZoom = computeAdaptiveZoom(
      vw,
      vh,
      Boolean(w.boss && w.boss.active && !w.boss.defeated),
      saveDataRef.current.reducedMotion,
    );
    w.camZoom = approach(w.camZoom, targetZoom, 4.5, dt);
    const viewW = vw / w.camZoom;
    const viewH = vh / w.camZoom;

    const lookAhead = (p.facing === 'right' ? 1 : -1) * 145;
    const maxCamX = Math.max(0, w.level.width - viewW);
    const rawTargetCamX = clamp(p.x + p.w / 2 - viewW / 2 + lookAhead, 0, maxCamX);
    // Soft horizontal deadzone prevents micro-drift jitter during tiny idling adjustments
    const camDx = rawTargetCamX - w.camX;
    const targetCamX = Math.abs(camDx) < 6 ? w.camX : rawTargetCamX;
    const minCamY = viewH > w.level.height ? -(viewH - w.level.height) * 0.5 : 0;
    const maxCamY = Math.max(minCamY, w.level.height - viewH);
    const targetCamY = clamp(p.y + p.h / 2 - viewH * 0.56, minCamY, maxCamY);
    w.camX = approach(w.camX, targetCamX, 6.8, dt);
    w.camY = approach(w.camY, targetCamY, 5.2, dt);

    // Direct 60 FPS DOM-ref updates for silky Energy Bar, numeric readout & Ability Cooldown sweeps (ZERO React re-render!)
    const energyPct = clamp((p.energy / p.maxEnergy) * 100, 0, 100);
    const pulseCost = getConfig('pulseCost') as number;
    const pulseReadyNow = p.energy >= pulseCost && p.pulseCooldown <= 0;
    const dashReadyNow = p.energy >= dashCost && p.dashCooldown <= 0;
    if (energyFillRef.current) {
      energyFillRef.current.style.width = `${energyPct}%`;
    }
    if (energyTextRef.current) {
      energyTextRef.current.textContent = `${Math.floor(p.energy)}/${p.maxEnergy}`;
    }
    const activeCdScale = p.aetherSurgeTimer > 0 ? RELIC_SURGE_CD_MULT : 1.0;
    const dashCdPct = clamp((p.dashCooldown / ((getConfig('dashCooldown') as number) * activeCdScale)) * 100, 0, 100);
    const pulseCdPct = clamp((p.pulseCooldown / ((getConfig('pulseCooldown') as number) * activeCdScale)) * 100, 0, 100);
    const shiftCdPct = clamp((w.shiftCooldown / (getConfig('echoShiftCooldown') as number)) * 100, 0, 100);
    const strikeCdPct = clamp((p.attackCooldown / 0.28) * 100, 0, 100);
    if (tDashCdRef.current) tDashCdRef.current.style.height = `${dashCdPct}%`;
    if (tPulseCdRef.current) tPulseCdRef.current.style.height = `${pulseCdPct}%`;
    if (tShiftCdRef.current) tShiftCdRef.current.style.height = `${shiftCdPct}%`;
    if (dDashCdRef.current) dDashCdRef.current.style.height = `${dashCdPct}%`;
    if (dPulseCdRef.current) dPulseCdRef.current.style.height = `${pulseCdPct}%`;
    if (dShiftCdRef.current) dShiftCdRef.current.style.height = `${shiftCdPct}%`;
    if (dStrikeCdRef.current) dStrikeCdRef.current.style.height = `${strikeCdPct}%`;
    if (dDashCdTextRef.current) {
      dDashCdTextRef.current.textContent =
        p.dashCooldown > 0.05 ? `${p.dashCooldown.toFixed(1)}s` : `${dashCost}`;
    }
    if (dPulseCdTextRef.current) {
      dPulseCdTextRef.current.textContent =
        p.pulseCooldown > 0.05 ? `${p.pulseCooldown.toFixed(1)}s` : `${pulseCost}`;
    }
    if (dShiftCdTextRef.current) {
      dShiftCdTextRef.current.textContent =
        w.shiftCooldown > 0.05 ? `${w.shiftCooldown.toFixed(1)}s` : 'FREE';
    }

    // React HUD updates ONLY on discrete changes (HP, timeline, relics, whole second, ready toggles, objective!)
    const roundedTime = Math.floor(w.levelTimer);
    let foundRelics = 0;
    const savedRelics = saveDataRef.current.relicsFound;
    for (let i = 0; i < w.level.relics.length; i++) {
      if (savedRelics[w.level.relics[i].id]) foundRelics++;
    }
    const hasSealedUnpassedGate = w.platforms.some(
      (pl) => pl.kind === 'gate' && !isGateOpen(pl) && p.x <= pl.x + pl.w,
    );
    const objectiveNow =
      w.boss && !w.boss.defeated
        ? w.boss.active
          ? `Defeat ${w.boss.name}`
          : hasSealedUnpassedGate
            ? w.pylons.length > 0
              ? 'Align Light Beam'
              : 'Unseal Gate'
            : 'Reach Guardian'
        : hasSealedUnpassedGate
          ? w.pylons.length > 0
            ? 'Align Light Beam'
            : 'Unseal Gate'
          : 'Claim Fragment';
    const surgeSecNow = p.aetherSurgeTimer > 0 ? Math.ceil(p.aetherSurgeTimer) : 0;
    const wardFlashNow = (p.wardFlashTimer ?? 0) > 0;
    setHud((prev) => {
      if (
        prev.hp === p.hp &&
        prev.maxHp === p.maxHp &&
        prev.timeline === w.timeline &&
        prev.relics === foundRelics &&
        prev.timer === roundedTime &&
        prev.bossMusic === w.bossActiveForMusic &&
        prev.dashReady === dashReadyNow &&
        prev.pulseReady === pulseReadyNow &&
        prev.ward === p.aetherWard &&
        prev.surgeSec === surgeSecNow &&
        prev.wardFlash === wardFlashNow &&
        prev.objective === objectiveNow
      ) {
        return prev;
      }
      return {
        hp: p.hp,
        maxHp: p.maxHp,
        timeline: w.timeline,
        relics: foundRelics,
        totalRelics: w.level.relics.length,
        timer: roundedTime,
        bossMusic: w.bossActiveForMusic,
        dashReady: dashReadyNow,
        pulseReady: pulseReadyNow,
        ward: p.aetherWard,
        surgeSec: surgeSecNow,
        wardFlash: wardFlashNow,
        objective: objectiveNow,
      };
    });
  };

  // --- DPR-Aware Fullscreen Draw Frame (ZERO synchronous backing-store reallocations inside draw!) ---
  const draw = (ctx: CanvasRenderingContext2D) => {
    const {w: vw, h: vh} = viewportRef.current;
    const safeW = Math.max(200, Math.floor(vw));
    const safeH = Math.max(200, Math.floor(vh));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Lazily size canvas once it mounts after assetsReady (default HTML canvas is 300x150, NOT 0x0!)
    if (
      committedCanvasSizeRef.current.bw === 0 ||
      committedCanvasSizeRef.current.bh === 0
    ) {
      const bw = Math.max(1, Math.floor(safeW * dpr));
      const bh = Math.max(1, Math.floor(safeH * dpr));
      if (ctx.canvas.width !== bw || ctx.canvas.height !== bh) {
        ctx.canvas.width = bw;
        ctx.canvas.height = bh;
      }
      committedCanvasSizeRef.current = {bw, bh, dpr};
    }
    if (ctx.canvas.width <= 0 || ctx.canvas.height <= 0) return;
    const sx = ctx.canvas.width / safeW;
    const sy = ctx.canvas.height / safeH;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    const w = worldRef.current;
    const sprites = spritesRef.current;
    if (!w || !sprites) return;

    const shakeOn =
      saveDataRef.current.screenShake && !saveDataRef.current.reducedMotion;
    const shakeMag = shakeOn ? w.shakeTrauma * w.shakeTrauma * 12 : 0;
    const shakeX = shakeMag ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag ? (Math.random() * 2 - 1) * shakeMag : 0;

    renderWorld({
      ctx,
      viewportW: safeW,
      viewportH: safeH,
      zoom: w.camZoom,
      camX: w.camX,
      camY: w.camY,
      time: w.time,
      timeline: w.timeline,
      timelineBlend: w.timelineBlend,
      level: w.level,
      assets,
      sprites,
      platforms: w.platforms,
      platformById: w.platformById,
      blocks: w.blocks,
      plates: w.plates,
      prisms: w.prisms,
      pylons: w.pylons,
      beams: w.beams,
      hazards: w.hazards,
      checkpoints: w.checkpoints,
      collectibles: w.collectibles,
      loreTablets: w.loreTablets,
      portal: w.portal,
      enemies: w.enemies,
      boss: w.boss,
      player: w.player,
      playerGroundY: w.playerGroundY,
      projectiles: w.projectiles,
      particles: w.particles,
      floatingTexts: w.floatingTexts,
      afterimages: w.afterimages,
      shockwaves: w.shockwaves,
      shiftFlashTimer: w.shiftFlashTimer,
      hintHighlightTimer: w.hintHighlightTimer,
      shakeX,
      shakeY,
      reducedMotion: saveDataRef.current.reducedMotion,
      highContrast: saveDataRef.current.highContrastOutlines,
      quality: adaptiveTierRef.current,
      ambientOnly: gameStateRef.current.status === 'START',
      inHeaderOffset: 48,
      isTouchMode: showTouchControls,
    });
  };

  // Ref-cached loop (ZERO reactive deps) + Adaptive Auto FPS governor
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  const drawCanvasFrame = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) drawRef.current(ctx);
  }, []);

  useEffect(() => {
    if (!isPageVisible || !assetsReady) return;
    stepperRef.current = createFixedStepper(getConfig('stepMs') as number, 4);
    let raf = 0;
    let lastTs = 0;
    let clampedClock = 1;
    let highFpsAccum = 0;
    const loop = (time: number) => {
      const frameMs = lastTs > 0 ? Math.min(50, Math.max(0, time - lastTs)) : 0;
      clampedClock += frameMs;
      if (lastTs > 0) {
        // Rolling EMA for sustained FPS adaptive quality scaling when 'auto' is selected
        if (
          qualitySettingRef.current === 'auto' &&
          gameStateRef.current.status === 'PLAYING' &&
          !isPortraitRef.current
        ) {
          fpsEmaRef.current = fpsEmaRef.current * 0.92 + frameMs * 0.08;
          if (fpsEmaRef.current > 21.8) {
            highFpsAccum = 0;
            lowFpsAccumRef.current += frameMs;
            if (lowFpsAccumRef.current > 1800) {
              lowFpsAccumRef.current = 0;
              if (adaptiveTierRef.current === 'high') {
                adaptiveTierRef.current = 'medium';
                setAutoEffectiveTier('medium');
              } else if (adaptiveTierRef.current === 'medium') {
                adaptiveTierRef.current = 'low';
                setAutoEffectiveTier('low');
              }
            }
          } else if (fpsEmaRef.current < 17.5) {
            lowFpsAccumRef.current = Math.max(0, lowFpsAccumRef.current - frameMs * 0.5);
            highFpsAccum += frameMs;
            if (highFpsAccum > 4000) {
              highFpsAccum = 0;
              if (adaptiveTierRef.current === 'low') {
                adaptiveTierRef.current = 'medium';
                setAutoEffectiveTier('medium');
              } else if (adaptiveTierRef.current === 'medium' && !saveDataRef.current.reducedMotion && !isMobile) {
                adaptiveTierRef.current = 'high';
                setAutoEffectiveTier('high');
              }
            }
          } else {
            lowFpsAccumRef.current = Math.max(0, lowFpsAccumRef.current - frameMs * 0.5);
          }
        }
      }
      lastTs = time;
      stepperRef.current?.(clampedClock, (dt) => updateRef.current(dt));
      drawCanvasFrame();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [assetsReady, drawCanvasFrame, isPageVisible, isMobile]);

  // Computed audio volumes (ducked in sub-modals, paused cleanly on portrait rotate or window blur!)
  const inSubModalDuck =
    isSettingsOpen || isLoreOpen || isHowToPlayOpen || isRealmsOpen;
  const baseMusicVol =
    (saveData.masterVolume ?? 0.9) *
    (saveData.musicVolume ?? 0.28) *
    (inSubModalDuck ? 0.42 : 1);
  const isMusicActive =
    gameState.status === 'PLAYING' &&
    !isGameMenuOpen &&
    !isPortrait &&
    isWindowFocused;

  const totalRelicsFound = Object.keys(saveData.relicsFound).length;
  const totalLoreFound = Object.keys(saveData.loreRead).length;
  const ctrlSize = saveData.controlSize ?? 1.0;
  const ctrlOpacity = saveData.controlOpacity ?? 0.72;
  const ctrlPreset: ControlLayoutPreset = saveData.controlPreset ?? 'balanced';
  const ctrlOffsetX = saveData.controlOffsetX ?? 0;
  const ctrlOffsetY = saveData.controlOffsetY ?? 0;
  const hapticsOn = saveData.haptics !== false;
  const dashCost = getConfig('dashCost') as number;
  const pulseCost = getConfig('pulseCost') as number;

  // Layout preset base spacing + fine offsets (ALWAYS preserves >= 32px left/right and >= 28px bottom!)
  const presetGapX = ctrlPreset === 'compact' ? 0 : ctrlPreset === 'wide' ? 18 : 8;
  const presetGapY = ctrlPreset === 'compact' ? 0 : ctrlPreset === 'wide' ? 14 : 6;
  const safeLeftPx = 32 + presetGapX + ctrlOffsetX;
  const safeRightPx = 32 + presetGapX + ctrlOffsetX;
  const safeBottomCss = `calc(${28 + presetGapY + ctrlOffsetY}px + env(safe-area-inset-bottom, 0px))`;

  const smallBtnPx = Math.max(48, Math.round(50 * ctrlSize));
  const strikeBtnPx = Math.max(54, Math.round(58 * ctrlSize));
  const jumpBtnPx = Math.max(60, Math.round(68 * ctrlSize));

  const hasSavedProgress =
    saveData.unlockedLevel > 1 ||
    totalRelicsFound > 0 ||
    totalLoreFound > 0 ||
    Object.keys(saveData.bestTimes).length > 0;

  const continueRealmNum = clamp(
    saveData.lastPlayedLevel ?? saveData.unlockedLevel,
    1,
    clamp(saveData.unlockedLevel, 1, LEVELS.length),
  );

  const completedLevelsMap = saveData.completedLevels ?? {};
  const completedCount = LEVELS.filter(
    (l) => Boolean(completedLevelsMap[l.levelNumber]),
  ).length;
  const allComplete =
    completedCount >= LEVELS.length ||
    (Boolean(completedLevelsMap[LEVELS.length]) &&
      saveData.unlockedLevel >= LEVELS.length);

  const confirmStartNewGame = useCallback(() => {
    setIsNewGameConfirmOpen(false);
    const fresh: SaveProgress = {
      ...DEFAULT_SAVE,
      graphicsQuality: saveDataRef.current.graphicsQuality,
      masterVolume: saveDataRef.current.masterVolume,
      musicVolume: saveDataRef.current.musicVolume,
      sfxVolume: saveDataRef.current.sfxVolume,
      controlSize: saveDataRef.current.controlSize,
      controlOpacity: saveDataRef.current.controlOpacity,
      controlPreset: saveDataRef.current.controlPreset,
      controlOffsetX: saveDataRef.current.controlOffsetX,
      controlOffsetY: saveDataRef.current.controlOffsetY,
      haptics: saveDataRef.current.haptics,
      reducedMotion: saveDataRef.current.reducedMotion,
      screenShake: saveDataRef.current.screenShake,
      highContrastOutlines: saveDataRef.current.highContrastOutlines,
      assistMode: saveDataRef.current.assistMode,
    };
    writeSaveProgress(fresh);
    setSaveData(fresh);
    saveDataRef.current = fresh;
    startRun(1, 0);
  }, [startRun]);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 overflow-hidden touch-none bg-[#070c16] text-amber-50 select-none"
      style={{fontFamily: THEME.fontUI}}>
      {/* Loading Screen */}
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0a0f16] gap-3">
          <div
            className="text-2xl sm:text-3xl font-bold tracking-[0.18em] text-[#ede4cf]"
            style={{fontFamily: THEME.fontDisplay}}>
            ECHOES OF AETHER
          </div>
          <OrnamentDivider />
          <div className="text-[11px] tracking-[0.26em] uppercase text-[#c9a25e]/85 animate-pulse">
            Aligning Timelines
          </div>
        </div>
      )}

      {/* Dual-Timeline + Boss Smooth Crossfaded Music */}
      <BackgroundMusic
        url={AUDIO_TRACKS.present}
        isPlaying={isMusicActive && musicWeights.present > 0.01}
        isMuted={musicMuted}
        volume={clamp(baseMusicVol * musicWeights.present, 0, 1)}
      />
      <BackgroundMusic
        url={AUDIO_TRACKS.past}
        isPlaying={isMusicActive && musicWeights.past > 0.01}
        isMuted={musicMuted}
        volume={clamp(baseMusicVol * musicWeights.past, 0, 1)}
      />
      <BackgroundMusic
        url={AUDIO_TRACKS.boss}
        isPlaying={isMusicActive && musicWeights.boss > 0.01}
        isMuted={musicMuted}
        volume={clamp(baseMusicVol * musicWeights.boss, 0, 1)}
      />

      {/* TRUE FULLSCREEN 100vw x 100dvh EDGE-TO-EDGE CANVAS */}
      {assetsReady && (
        <canvas
          ref={canvasRef}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse') return;
            if (
              gameStateRef.current.status !== 'PLAYING' ||
              isPausedOrModal
            ) {
              return;
            }
            if (e.button === 0) mouseStrikeQueuedRef.current = true;
            if (e.button === 2) mouseDashQueuedRef.current = true;
          }}
          className="absolute inset-0 w-full h-full block"
        />
      )}

      {/* LANDSCAPE-ONLY ROTATE YOUR DEVICE OVERLAY */}
      {isPortrait && gameState.status !== 'VICTORY' && (
        <div
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center p-6 text-center bg-black/80 backdrop-blur-md"
          style={{fontFamily: THEME.fontUI}}>
          <div
            className="max-w-xs flex flex-col items-center gap-4 rounded-xl border border-[#c9a25e]/55 p-6 shadow-2xl"
            style={{backgroundColor: 'rgba(9, 13, 21, 0.96)'}}>
            <svg
              width="64"
              height="64"
              viewBox="0 0 64 64"
              fill="none"
              className="text-[#e0be79]"
              aria-hidden="true">
              <rect
                x="18"
                y="8"
                width="28"
                height="48"
                rx="4"
                stroke="currentColor"
                strokeWidth="2.2"
                fill="rgba(201,162,94,0.12)"
              />
              <circle cx="32" cy="49" r="2" fill="currentColor" />
              <path
                d="M49 20 C56 26 56 38 49 44"
                stroke="#f8f4ea"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M46 42 L49 45 L53 42"
                stroke="#f8f4ea"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="space-y-1.5">
              <h2
                className="text-lg font-bold tracking-[0.12em] text-[#f8f4ea] uppercase"
                style={{fontFamily: THEME.fontDisplay}}>
                Rotate Your Device
              </h2>
              <p className="text-xs text-[#d8cfbe] leading-relaxed">
                Echoes of Aether plays in landscape mode. Your progress and timers are paused safely.
              </p>
            </div>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="min-h-[44px] px-5 py-2 rounded-lg bg-[#dfc07f] hover:bg-[#ebd096] border border-[#f5dfa8] text-[#141009] font-bold text-xs tracking-[0.12em] uppercase flex items-center gap-1.5 shadow-lg transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
              <Maximize2 size={14} />
              Enter Fullscreen
            </button>
          </div>
        </div>
      )}

      {/* HIGH-CONTRAST DARK-GLASS TOP HUD (<= 48px landscape, zero overflow at 360px) */}
      {gameState.status === 'PLAYING' && !isPortrait && (
        <header
          className="absolute top-0 inset-x-0 z-20 w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 bg-[#080d16]/90 backdrop-blur-sm border-b border-[#c9a25e]/34 shadow-[0_4px_18px_rgba(0,0,0,0.45)]"
          style={{
            paddingTop: 'max(4px, env(safe-area-inset-top, 0px))',
            paddingBottom: '4px',
            paddingLeft: 'max(8px, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(8px, env(safe-area-inset-right, 0px))',
          }}>
          {/* Top-Left Cluster: HP pips, Aether Energy bar (15/35 markers), Timeline badge */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <div
              title="Health"
              className={`h-7 flex items-center gap-1.5 px-2 rounded-md whitespace-nowrap shadow-inner transition-colors ${
                hud.wardFlash
                  ? 'bg-[#36280e]/95 border border-[#fde047]'
                  : 'bg-[#111824]/95 border border-[#d6606c]/50'
              }`}>
              <Heart size={11} className="text-[#e06370] shrink-0" fill="currentColor" />
              <div className="flex items-center gap-0.5">
                {Array.from({length: hud.maxHp}).map((_, i) => (
                  <span
                    key={i}
                    className={`inline-block w-1.5 h-3 rounded-[1px] transition-colors ${
                      i < hud.hp ? 'bg-[#d95866]' : 'bg-[#2a303b]'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11px] font-bold text-[#f7eae8] tabular-nums">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>

            <div
              ref={energyWrapRef}
              title="Aether Energy (Dash: 15 · Pulse: 35)"
              className="h-7 flex items-center gap-1.5 px-2 rounded-md bg-[#111824]/95 border border-[#56b8b0]/52 whitespace-nowrap shadow-inner transition-colors">
              <Zap size={11} className="text-[#69cbc4] shrink-0" fill="currentColor" />
              <div className="relative w-14 sm:w-20 h-2.5 rounded-[2px] bg-[#1a222f] overflow-hidden border border-[#2b3648]">
                <div
                  ref={energyFillRef}
                  className="h-full bg-gradient-to-r from-[#4bada6] via-[#84cec8] to-[#dec085]"
                  style={{width: '100%'}}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#090d14]/95"
                  style={{left: '15%'}}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#090d14]/95"
                  style={{left: '35%'}}
                />
              </div>
              <span
                ref={energyTextRef}
                className="max-[400px]:hidden text-[11px] font-bold text-[#e6f2f0] tabular-nums min-w-[44px] text-right">
                100/100
              </span>
            </div>

            <span
              className={`h-7 inline-flex items-center gap-1 px-2 rounded-md text-[10px] sm:text-[11px] font-bold tracking-[0.12em] uppercase border whitespace-nowrap ${
                hud.timeline === 'present'
                  ? 'bg-[#0e2629]/95 border-[#65c4bc]/68 text-[#d4f2ef]'
                  : 'bg-[#2a1d11]/95 border-[#d8ab5e]/72 text-[#f6dec0]'
              }`}>
              {hud.timeline === 'present' ? (
                <GlyphSun size={11} />
              ) : (
                <GlyphMoon size={11} />
              )}
              <span>{hud.timeline === 'present' ? 'PRESENT' : 'PAST'}</span>
            </span>

            {hud.ward && (
              <span
                title="Aether Ward: absorbs the next damaging hit this realm"
                className="h-7 inline-flex items-center gap-1 px-1.5 sm:px-2 rounded-md bg-[#2b220e]/95 border border-[#f5d27a]/85 text-[#fdeca8] text-[10px] font-bold tracking-wider uppercase whitespace-nowrap shadow-[0_0_12px_rgba(245,210,122,0.22)]">
                <Shield size={11} className="text-[#f7df99] shrink-0" fill="currentColor" fillOpacity={0.28} />
                <span>WARD</span>
              </span>
            )}

            {hud.surgeSec > 0 && (
              <span
                title="Aether Surge: +12/s energy regen and -25% Dash/Pulse cooldown"
                className="h-7 inline-flex items-center gap-1 px-1.5 sm:px-2 rounded-md bg-[#2d1f0d]/95 border border-[#fbbf24]/85 text-[#fef08a] text-[10px] font-bold tracking-wider tabular-nums whitespace-nowrap shadow-[0_0_12px_rgba(251,191,36,0.25)]">
                <Sparkles size={11} className="text-[#fde047] shrink-0" />
                <span>{hud.surgeSec}s</span>
              </span>
            )}
          </div>

          {/* Top-Center: High-Contrast Realm Name & Objective Pill */}
          <div className="max-[640px]:hidden h-7 flex items-center gap-2 px-3 rounded-md bg-[#0b111b]/94 border border-[#c9a25e]/45 text-[11px] sm:text-xs min-w-0 shadow-md">
            <span
              className="font-bold tracking-wider text-[#ebd29a] whitespace-nowrap"
              style={{fontFamily: THEME.fontDisplay}}>
              {REALM_NAMES[gameState.level - 1]}
            </span>
            <span className="text-[#c9a25e]/55">·</span>
            <span className="text-[#f0eadc] font-semibold truncate">
              {hud.objective}
            </span>
          </div>

          {/* Top-Right Cluster: Uniform-height compact dark-glass utility bar */}
          <div className="flex flex-wrap items-center gap-1 min-w-0 text-[10px] sm:text-xs">
            <div className="h-7 flex items-center gap-1 px-1.5 rounded-md bg-[#111824]/95 border border-[#c9a25e]/38">
              <span
                title="Relics Collected"
                className="inline-flex items-center gap-1 pr-1.5 border-r border-[#c9a25e]/22 text-[#f2dba6] font-bold whitespace-nowrap tabular-nums">
                <span className="text-[#d6b26c]">
                  <GlyphGem size={11} />
                </span>
                <span className="max-[760px]:hidden text-[10px] font-medium text-[#cfc2a3]">
                  Relics
                </span>
                <span>
                  {hud.relics}/{hud.totalRelics}
                </span>
              </span>

              <span
                title="Elapsed Time"
                className="max-[400px]:hidden inline-flex items-center gap-1 pl-0.5 text-[#eae2d0] font-semibold whitespace-nowrap tabular-nums">
                <Clock size={11} className="text-[#b8b09c] shrink-0" />
                {formatTime(hud.timer)}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={triggerHint}
                title="Show Hint"
                aria-label="Hint"
                className="h-7 w-7 rounded-md flex items-center justify-center bg-[#111824]/95 hover:bg-[#1c2636] border border-[#c9a25e]/36 text-[#e0be79] shrink-0 transition-colors">
                <HelpCircle size={13} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsSettingsOpen(false);
                  setIsHowToPlayOpen(false);
                  setIsLoreOpen(true);
                }}
                title="Relics & Lore Journal"
                aria-label="Journal"
                className="max-[400px]:hidden h-7 w-7 rounded-md flex items-center justify-center bg-[#111824]/95 hover:bg-[#1c2636] border border-[#c9a25e]/36 text-[#e0be79] shrink-0 transition-colors">
                <BookOpen size={13} />
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                className="max-[480px]:hidden h-7 w-7 rounded-md flex items-center justify-center bg-[#111824]/95 hover:bg-[#1c2636] border border-[#c9a25e]/36 text-[#e8e1d2] shrink-0 transition-colors">
                {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsSettingsOpen(false);
                  setIsHowToPlayOpen(false);
                  setIsLoreOpen(false);
                  setIsGameMenuOpen(true);
                }}
                aria-label="Pause Menu"
                className="shrink-0 h-7 flex items-center gap-1 px-2.5 rounded-md bg-[#1a2230]/95 hover:bg-[#243044] border border-[#c9a25e]/55 text-[#f4ecda] text-[10px] sm:text-xs font-bold tracking-[0.08em] uppercase whitespace-nowrap transition-colors">
                <Menu size={12} />
                <span className="max-[480px]:hidden">Menu</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Contextual In-World Interact Prompt Plaque (lower-center band: ZERO overlap with top HUD or Boss Health Bar!) */}
      {interactPrompt &&
        gameState.status === 'PLAYING' &&
        !isGameMenuOpen &&
        !isPortrait && (
          <button
            type="button"
            onClick={triggerInteract}
            style={
              showTouchControls
                ? {bottom: 'calc(164px + env(safe-area-inset-bottom, 0px))'}
                : undefined
            }
            className={`absolute left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-md bg-[#0a0e16]/[0.94] backdrop-blur-sm border border-[#e0be79]/80 text-[#f8f4ea] text-[11px] font-bold tracking-wider shadow-[0_8px_28px_rgba(0,0,0,0.72)] hover:bg-[#151d2b] active:scale-95 transition whitespace-nowrap ${
              showTouchControls ? '' : 'bottom-[62px]'
            }`}>
            {interactPrompt.label}
          </button>
        )}

      {/* Tutorial Step Completion Subtle Checkmark Flash (clears boss bar when active!) */}
      {tutDoneFlash &&
        gameState.status === 'PLAYING' &&
        !isGameMenuOpen &&
        !isPortrait && (
          <div
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 rounded-md bg-[#0b1a14]/[0.92] backdrop-blur-sm border border-[#72bf92]/75 px-3 py-1 shadow-[0_8px_24px_rgba(0,0,0,0.62)] ${
              hud.bossMusic ? 'top-[106px]' : 'top-[48px]'
            }`}>
            <Check size={12} className="text-[#9ee0b4]" />
            <span className="text-[11px] font-semibold tracking-wide text-[#eef8f1] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
              {tutDoneFlash}
            </span>
          </div>
        )}

      {/* Tasteful Diegetic In-World Tutorial Plaque (clears boss bar when active!) */}
      {activeTutorial &&
        !tutDoneFlash &&
        !interactPrompt &&
        !loreToast &&
        gameState.status === 'PLAYING' &&
        !isGameMenuOpen &&
        !isPortrait && (
          <div
            className={`absolute left-1/2 -translate-x-1/2 z-20 max-w-[calc(100vw-24px)] flex items-center gap-2 rounded-md bg-[#0a0e16]/[0.91] backdrop-blur-sm border border-[#c9a25e]/62 pl-2.5 pr-1.5 py-1 shadow-[0_8px_28px_rgba(0,0,0,0.68)] ${
              hud.bossMusic ? 'top-[106px]' : 'top-[48px]'
            }`}>
            <span className="text-[#e8c67e] shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              {activeTutorial.action === 'jump' ? (
                <GlyphJump size={13} />
              ) : activeTutorial.action === 'strike' ? (
                <GlyphSword size={13} />
              ) : activeTutorial.action === 'dash' ? (
                <GlyphDash size={13} />
              ) : activeTutorial.action === 'pulse' ? (
                <GlyphPulse size={13} />
              ) : activeTutorial.action === 'shift' || activeTutorial.action === 'chain' ? (
                <GlyphShift size={13} />
              ) : (
                <Sparkles size={12} />
              )}
            </span>
            <span className="px-1.5 py-0.5 rounded-[3px] bg-[#241d11] border border-[#e0be79]/75 text-[10px] font-bold tracking-wider text-[#fce9bd] uppercase whitespace-nowrap shadow-inner">
              {inputMode === 'touch'
                ? activeTutorial.touchHint
                : inputMode === 'gamepad'
                  ? (activeTutorial.padHint ?? activeTutorial.keyHint)
                  : activeTutorial.keyHint}
            </span>
            <span className="text-[11px] font-semibold text-[#f8f4ea] whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] truncate">
              {activeTutorial.title}
              {activeTutorial.cue ? (
                <span className="text-[#e4dac4] font-medium hidden sm:inline">
                  {' '}· {activeTutorial.cue}
                </span>
              ) : null}
            </span>
            <button
              type="button"
              onClick={skipTutorials}
              title="Skip hints"
              aria-label="Skip tutorial hints"
              className="w-5 h-5 rounded flex items-center justify-center text-[#c8bfaa] hover:text-[#f8f4ea] hover:bg-[#1e2736] shrink-0 transition-colors">
              <X size={10} />
            </button>
          </div>
        )}

      {/* Refined Lore / Hint Toast (clears boss bar when active!) */}
      {loreToast &&
        gameState.status === 'PLAYING' &&
        !isGameMenuOpen &&
        !isPortrait && (
          <div
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 w-[min(90vw,430px)] rounded-lg bg-[#0a0e16]/[0.92] backdrop-blur-sm border border-[#c9a25e]/62 px-4 py-2.5 shadow-[0_10px_32px_rgba(0,0,0,0.72)] ${
              hud.bossMusic ? 'top-[106px]' : 'top-[48px]'
            }`}>
            <div
              className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#f2d594]"
              style={{fontFamily: THEME.fontDisplay}}>
              {loreToast.title}
            </div>
            <div className="text-xs font-medium text-[#f8f4ea] leading-snug mt-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
              {loreToast.text}
            </div>
          </div>
        )}

      {/* HIGH-CONTRAST DARK-GLASS DESKTOP ABILITY STRIP (strictly PC/keyboard/gamepad only!) */}
      {!showTouchControls &&
        gameState.status === 'PLAYING' &&
        !isGameMenuOpen &&
        !isPortrait && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2 py-1.5 rounded-xl bg-[#080d16]/90 backdrop-blur-sm border border-[#c9a25e]/38 shadow-[0_8px_28px_rgba(0,0,0,0.55)]">
            {/* Strike */}
            <div className="relative overflow-hidden flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#56b8b0]/48 bg-[#121c24]/95 text-[10px] font-bold text-[#eef6f5]">
              <div
                ref={dStrikeCdRef}
                className="absolute inset-x-0 bottom-0 bg-[#56b8b0]/32 pointer-events-none"
                style={{height: '0%'}}
              />
              <span className="relative text-[#74cbc4]"><GlyphSword size={12} /></span>
              <kbd className="relative px-1 py-0.5 rounded-[3px] bg-[#1e2936] border border-[#c9a25e]/55 text-[9px] text-[#f0d394] leading-none">
                {inputMode === 'gamepad' ? 'X' : 'J'}
              </kbd>
              <span className="relative tracking-wide">STRIKE</span>
              <span className="relative px-1 py-0.5 rounded bg-[#21382c] text-[9px] text-[#9ee0b4] leading-none">+14</span>
            </div>
            {/* Echo Shift */}
            <div
              ref={dShiftChipRef}
              className="relative overflow-hidden flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#c9a25e]/58 bg-[#1b1712]/95 text-[10px] font-bold text-[#f7efe0] transition-transform">
              <div
                ref={dShiftCdRef}
                className="absolute inset-x-0 bottom-0 bg-[#c9a25e]/36 pointer-events-none"
                style={{height: '0%'}}
              />
              <span className="relative text-[#e0b86c]"><GlyphShift size={12} /></span>
              <kbd className="relative px-1 py-0.5 rounded-[3px] bg-[#2a2217] border border-[#c9a25e]/60 text-[9px] text-[#f5dba2] leading-none">
                {inputMode === 'gamepad' ? 'Y' : 'E'}
              </kbd>
              <span className="relative tracking-wide">SHIFT</span>
              <span ref={dShiftCdTextRef} className="relative px-1 py-0.5 rounded bg-[#2b2216] text-[9px] text-[#f0d290] leading-none tabular-nums">FREE</span>
            </div>
            {/* Dash */}
            <div
              ref={dDashChipRef}
              className={`relative overflow-hidden flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[10px] font-bold transition-transform ${
                hud.dashReady
                  ? 'border-[#b4a0cc]/58 bg-[#181426]/95 text-[#ede6f7]'
                  : 'border-[#2f3542] bg-[#0e121b]/80 text-[#7d8491]'
              }`}>
              <div
                ref={dDashCdRef}
                className="absolute inset-x-0 bottom-0 bg-[#8e78a8]/38 pointer-events-none"
                style={{height: '0%'}}
              />
              <span className="relative"><GlyphDash size={12} /></span>
              <kbd className="relative px-1 py-0.5 rounded-[3px] bg-[#231d33] border border-[#9e8bb8]/55 text-[9px] text-[#e6d8f8] leading-none">
                {inputMode === 'gamepad' ? 'B' : 'K'}
              </kbd>
              <span className="relative tracking-wide">DASH</span>
              <span ref={dDashCdTextRef} className="relative px-1 py-0.5 rounded bg-[#221c30] text-[9px] text-[#d4c2eb] leading-none tabular-nums">{dashCost}</span>
            </div>
            {/* Aether Pulse */}
            <div
              ref={dPulseChipRef}
              className={`relative overflow-hidden flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[10px] font-bold transition-transform ${
                hud.pulseReady
                  ? 'border-[#56b8b0]/60 bg-[#102026]/95 text-[#e4f4f2]'
                  : 'border-[#2f3542] bg-[#0e121b]/80 text-[#7d8491]'
              }`}>
              <div
                ref={dPulseCdRef}
                className="absolute inset-x-0 bottom-0 bg-[#56b8b0]/38 pointer-events-none"
                style={{height: '0%'}}
              />
              <span className="relative"><GlyphPulse size={12} /></span>
              <kbd className="relative px-1 py-0.5 rounded-[3px] bg-[#162930] border border-[#56b8b0]/55 text-[9px] text-[#c2ece8] leading-none">
                {inputMode === 'gamepad' ? 'RB' : 'L'}
              </kbd>
              <span className="relative tracking-wide">PULSE</span>
              <span ref={dPulseCdTextRef} className="relative px-1 py-0.5 rounded bg-[#14252b] text-[9px] text-[#aee0dc] leading-none tabular-nums">{pulseCost}</span>
            </div>
            {/* Jump */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#5e9b76]/48 bg-[#121f1a]/95 text-[10px] font-bold text-[#e2f0e6]">
              <span className="text-[#86c99e]"><GlyphJump size={12} /></span>
              <kbd className="px-1 py-0.5 rounded-[3px] bg-[#1a2b22] border border-[#5e9b76]/55 text-[9px] text-[#cfead8] leading-none">
                {inputMode === 'gamepad' ? 'A' : 'SPC'}
              </kbd>
              <span className="tracking-wide">JUMP</span>
              <span className="px-1 py-0.5 rounded bg-[#18281f] text-[9px] text-[#a0d6b2] leading-none">×2</span>
            </div>
          </div>
        )}

      {/* REFINED ERGONOMIC LANDSCAPE MULTITOUCH CONTROLS (obsidian leather-glass + tarnished gold, strictly hidden on PC!) */}
      {showTouchControls &&
        !isPortrait &&
        gameState.status === 'PLAYING' &&
        !isGameMenuOpen &&
        !isHowToPlayOpen &&
        !isSettingsOpen &&
        !isLoreOpen &&
        !isRealmsOpen &&
        !isNewGameConfirmOpen && (
          <div className="absolute inset-0 z-30 pointer-events-none">
            <FloatingStick
              touch={touchRef}
              radius={getConfig('stickRadiusPx') as number}
              axis="x"
              scale={ctrlSize}
              opacity={ctrlOpacity}
              haptics={hapticsOn}
              className="w-[calc(50%-48px)] max-w-[230px] h-[44%] max-h-[190px] min-h-[120px]"
              style={{
                left: `calc(${safeLeftPx}px + env(safe-area-inset-left, 0px))`,
                bottom: safeBottomCss,
              }}
            />

            <div
              className="absolute flex flex-col items-end gap-2 max-w-[calc(50%-40px)]"
              style={{
                right: `calc(${safeRightPx}px + env(safe-area-inset-right, 0px))`,
                bottom: safeBottomCss,
              }}>
              {/* Secondary Arc */}
              <div className="flex items-end justify-end gap-2 pr-1">
                <TapButton
                  buttonRef={tDashBtnRef}
                  touch={touchRef}
                  name="dash"
                  baseOpacity={
                    hud.dashReady
                      ? ctrlOpacity
                      : Math.max(0.26, ctrlOpacity * 0.5)
                  }
                  haptics={hapticsOn}
                  style={{width: `${smallBtnPx}px`, height: `${smallBtnPx}px`}}
                  className={`rounded-full border shadow-[0_4px_14px_rgba(0,0,0,0.58)] text-[9px] font-semibold tracking-wider shrink-0 leading-none ${
                    hud.dashReady
                      ? 'border-[#b4a0cc]/65 bg-[#191523]/82 text-[#e6dff0]'
                      : 'border-[#3a3f4a]/70 bg-[#10141c]/70 text-[#7d828c]'
                  }`}>
                  <div
                    ref={tDashCdRef}
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#070a0f]/75"
                    style={{height: '0%'}}
                  />
                  <span className="relative mb-0.5"><GlyphDash size={15} /></span>
                  <span className="relative">DASH</span>
                  <span className="relative text-[8px] opacity-80 mt-0.5">{dashCost}</span>
                </TapButton>
                <TapButton
                  buttonRef={tPulseBtnRef}
                  touch={touchRef}
                  name="pulse"
                  baseOpacity={
                    hud.pulseReady
                      ? ctrlOpacity
                      : Math.max(0.26, ctrlOpacity * 0.5)
                  }
                  haptics={hapticsOn}
                  style={{
                    width: `${smallBtnPx}px`,
                    height: `${smallBtnPx}px`,
                    marginBottom: '6px',
                  }}
                  className={`rounded-full border shadow-[0_4px_14px_rgba(0,0,0,0.58)] text-[9px] font-semibold tracking-wider shrink-0 leading-none ${
                    hud.pulseReady
                      ? 'border-[#56b8b0]/75 bg-[#112023]/82 text-[#dceae8]'
                      : 'border-[#3a3f4a]/70 bg-[#10141c]/70 text-[#7d828c]'
                  }`}>
                  <div
                    ref={tPulseCdRef}
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#070a0f]/75"
                    style={{height: '0%'}}
                  />
                  <span className="relative mb-0.5"><GlyphPulse size={15} /></span>
                  <span className="relative">PULSE</span>
                  <span className="relative text-[8px] opacity-80 mt-0.5">{pulseCost}</span>
                </TapButton>
                <TapButton
                  buttonRef={tShiftBtnRef}
                  touch={touchRef}
                  name="shift"
                  baseOpacity={ctrlOpacity}
                  haptics={hapticsOn}
                  style={{width: `${smallBtnPx}px`, height: `${smallBtnPx}px`}}
                  className="rounded-full border border-[#c9a25e]/78 bg-[#201911]/82 text-[#efe2c4] shadow-[0_4px_14px_rgba(0,0,0,0.58)] text-[9px] font-semibold tracking-wider shrink-0 leading-none">
                  <div
                    ref={tShiftCdRef}
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#070a0f]/75"
                    style={{height: '0%'}}
                  />
                  <span className="relative mb-0.5"><GlyphShift size={15} /></span>
                  <span className="relative">SHIFT</span>
                  <span className="relative text-[8px] text-[#c9a25e] mt-0.5">FREE</span>
                </TapButton>
              </div>

              {/* Primary Bottom Arc */}
              <div className="flex items-end justify-end gap-3">
                <TapButton
                  touch={touchRef}
                  name="strike"
                  baseOpacity={ctrlOpacity}
                  haptics={hapticsOn}
                  style={{
                    width: `${strikeBtnPx}px`,
                    height: `${strikeBtnPx}px`,
                  }}
                  className="rounded-full border-[1.5px] border-[#c9a25e]/72 bg-[#121c22]/84 text-[#ede4cf] shadow-[0_5px_18px_rgba(0,0,0,0.62)] text-[10px] font-semibold tracking-wider shrink-0 leading-none">
                  <span className="mb-0.5 text-[#7ec2bc]"><GlyphSword size={18} /></span>
                  <span>STRIKE</span>
                  <span className="text-[8px] text-[#7ab592] mt-0.5">+14</span>
                </TapButton>
                <HoldButton
                  touch={touchRef}
                  name="jump"
                  baseOpacity={ctrlOpacity}
                  haptics={hapticsOn}
                  style={{width: `${jumpBtnPx}px`, height: `${jumpBtnPx}px`}}
                  className="rounded-full border-[1.5px] border-[#dec085]/78 bg-[#15201c]/84 text-[#ede4cf] shadow-[0_5px_18px_rgba(0,0,0,0.62)] text-[11px] font-semibold tracking-wider shrink-0 flex flex-col items-center justify-center leading-none">
                  <span className="mb-0.5 text-[#88bd9c]"><GlyphJump size={21} /></span>
                  <span>JUMP</span>
                </HoldButton>
              </div>
            </div>
          </div>
        )}

      {/* START / TITLE SCREEN (high-contrast obsidian-slate dark-fantasy panel) */}
      {gameState.status === 'START' &&
        !autoStartPending &&
        assetsReady &&
        !isPortrait &&
        !isRealmsOpen &&
        !isLoreOpen &&
        !isHowToPlayOpen &&
        !isSettingsOpen &&
        !isNewGameConfirmOpen && (
          <MenuOverlay
            tone="neutral"
            zIndex={40}
            backdropClassName="bg-black/60 backdrop-blur-[2px]">
            <div
              className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center backdrop-blur-md border border-[#c9a25e]/55 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_24px_64px_rgba(0,0,0,0.82)]"
              style={{backgroundColor: 'rgba(10, 14, 22, 0.95)'}}>
              <div className="flex flex-col items-center text-center gap-1">
                <div className="[@media(max-height:450px)]:hidden text-[10px] font-bold tracking-[0.28em] uppercase text-[#e0be79]">
                  Shift Time · Restore Light
                </div>
                <h1
                  className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight tracking-[0.06em] text-[#f5ede0] drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
                  style={{fontFamily: THEME.fontDisplay}}>
                  Echoes of Aether
                </h1>
                <OrnamentDivider className="[@media(max-height:450px)]:hidden" />
                <p className="text-xs text-[#d6cfc0] line-clamp-2 max-w-xs [@media(max-height:450px)]:hidden leading-relaxed">
                  Walk two fractured timelines across five ancient realms to recover the Aether Fragments.
                </p>
              </div>

              {hasSavedProgress ? (
                <div className="w-full flex flex-col [@media(max-height:450px)]:grid [@media(max-height:450px)]:grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
                  {allComplete && (
                    <div className="[@media(max-height:450px)]:col-span-2 flex items-center justify-center gap-1.5 px-3 py-1 rounded-md bg-[#122620]/90 border border-[#74c696]/55 text-[#c8f6dc] text-[10px] font-bold tracking-[0.14em] uppercase">
                      <Sparkles size={11} className="text-[#f2d38a]" />
                      Campaign Complete · Light Restored
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => startRun(continueRealmNum, levelStartScoreRef.current)}
                    autoFocus
                    data-testid="start-button"
                    className="w-full min-h-[48px] px-4 py-2 rounded-lg bg-gradient-to-b from-[#dfc07f] to-[#b08642] hover:brightness-105 text-[#141009] font-bold text-sm sm:text-base tracking-[0.1em] uppercase flex flex-col items-center justify-center leading-tight shadow-[0_6px_22px_rgba(0,0,0,0.5)] border border-[#f0d8a2]/75 transition">
                    <span className="flex items-center gap-1.5">
                      {allComplete ? (
                        <RotateCw size={14} />
                      ) : (
                        <Play size={15} fill="currentColor" />
                      )}
                      {allComplete
                        ? continueRealmNum === LEVELS.length
                          ? 'Replay Citadel'
                          : `Replay Realm ${continueRealmNum}`
                        : 'Continue Journey'}
                    </span>
                    <span className="text-[10px] font-bold opacity-85 tracking-normal normal-case">
                      {allComplete
                        ? `${completedCount}/5 Cleared · ${totalRelicsFound}/15 Relics`
                        : `Realm ${continueRealmNum}: ${REALM_NAMES[continueRealmNum - 1]} · ${totalRelicsFound}/15 Relics`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsNewGameConfirmOpen(true)}
                    className="w-full min-h-[48px] px-3 py-2 rounded-lg bg-[#161e2b] hover:bg-[#202b3d] border border-[#c9a25e]/42 text-[#f0d8a0] font-semibold text-xs tracking-[0.1em] uppercase flex items-center justify-center gap-1.5 transition">
                    <RotateCw size={13} />
                    Start New Game
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={initGame}
                  autoFocus
                  data-testid="start-button"
                  className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-gradient-to-b from-[#dfc07f] to-[#b08642] hover:brightness-105 text-[#141009] font-bold text-base sm:text-lg [@media(max-height:450px)]:text-sm tracking-[0.14em] uppercase flex items-center justify-center gap-2 shadow-[0_6px_22px_rgba(0,0,0,0.5)] border border-[#f0d8a2]/75 transition">
                  <Play size={16} fill="currentColor" />
                  Begin Journey
                </button>
              )}

              <div className="w-full grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsRealmsOpen(true)}
                  className="min-h-[48px] px-1.5 py-1.5 rounded-lg bg-[#141c28] hover:bg-[#1e293b] border border-[#c9a25e]/36 text-[#f0e7d4] text-[10px] sm:text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors">
                  <Compass size={15} className="text-[#dec085]" />
                  Realms
                </button>
                <button
                  type="button"
                  onClick={() => setIsLoreOpen(true)}
                  className="min-h-[48px] px-1.5 py-1.5 rounded-lg bg-[#141c28] hover:bg-[#1e293b] border border-[#c9a25e]/36 text-[#f0e7d4] text-[10px] sm:text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors">
                  <BookOpen size={15} className="text-[#dec085]" />
                  Journal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setControlsTab('powers');
                    setIsHowToPlayOpen(true);
                  }}
                  className="min-h-[48px] px-1.5 py-1.5 rounded-lg bg-[#141c28] hover:bg-[#1e293b] border border-[#56b8b0]/42 text-[#f0e7d4] text-[10px] sm:text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors">
                  <HelpCircle size={15} className="text-[#74cbc4]" />
                  Powers
                </button>
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="min-h-[48px] px-1.5 py-1.5 rounded-lg bg-[#141c28] hover:bg-[#1e293b] border border-[#c9a25e]/36 text-[#f0e7d4] text-[10px] sm:text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors">
                  <Settings size={15} className="text-[#cfd4dc]" />
                  Settings
                </button>
              </div>
            </div>
          </MenuOverlay>
        )}

      {/* NEW GAME OVERWRITE CONFIRMATION */}
      {isNewGameConfirmOpen && (
        <MenuOverlay
          tone="danger"
          zIndex={65}
          backdropClassName="bg-black/75 backdrop-blur-md">
          <div
            className="w-full max-w-sm max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border border-[#c9a25e]/55 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl text-center"
            style={{backgroundColor: 'rgba(10, 14, 22, 0.96)'}}>
            <h2
              className="text-xl font-bold text-[#f8f4ea]"
              style={{fontFamily: THEME.fontDisplay}}>
              Start New Game?
            </h2>
            <p className="text-xs text-[#d8cfbe] leading-relaxed">
              This will reset your unlocked realms, relics, lore tablets, and best times.
              Audio &amp; control settings are kept.
            </p>
            <div className="w-full grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsNewGameConfirmOpen(false)}
                className="min-h-[48px] rounded-lg bg-[#182130] hover:bg-[#222e42] border border-[#c9a25e]/40 text-[#f8f4ea] font-semibold text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmStartNewGame}
                className="min-h-[48px] rounded-lg bg-[#9c3a44] hover:bg-[#b54550] border border-[#eb98a0] text-[#fff6f6] font-bold text-xs uppercase tracking-wider focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                Reset &amp; Start
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* GAME MENU / PAUSE OVERLAY (strictly hidden whenever a sub-modal is open!) */}
      {isGameMenuOpen &&
        gameState.status === 'PLAYING' &&
        !isPortrait &&
        !isHowToPlayOpen &&
        !isSettingsOpen &&
        !isLoreOpen &&
        !isRealmsOpen && (
        <MenuOverlay
          tone="neutral"
          zIndex={40}
          backdropClassName="bg-black/75 backdrop-blur-md">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border border-[#c9a25e]/55 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl"
            style={{backgroundColor: 'rgba(10, 14, 22, 0.96)'}}>
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight text-[#f8f4ea] tracking-[0.06em]"
              style={{fontFamily: THEME.fontDisplay}}>
              Paused
            </h2>
            <OrnamentDivider className="[@media(max-height:450px)]:hidden" />

            <button
              type="button"
              autoFocus
              onClick={() => setIsGameMenuOpen(false)}
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-gradient-to-b from-[#e4c686] to-[#b58940] hover:brightness-105 text-[#141009] font-bold text-base sm:text-lg [@media(max-height:450px)]:text-sm tracking-[0.1em] uppercase flex items-center justify-center gap-2 border border-[#f5dfa8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
              <Play size={16} fill="currentColor" />
              Resume
            </button>

            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const newMuted = gameAudio.toggleMute();
                  setSfxMuted(newMuted);
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#161f2e] hover:bg-[#202c40] border border-[#c9a25e]/35 text-[#f4ecdc] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                {sfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                SFX: {sfxMuted ? 'Off' : 'On'}
              </button>
              <button
                type="button"
                onClick={() => setMusicMuted((m) => !m)}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#161f2e] hover:bg-[#202c40] border border-[#c9a25e]/35 text-[#f4ecdc] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                {musicMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                Music: {musicMuted ? 'Off' : 'On'}
              </button>
              <button
                type="button"
                onClick={toggleAssistMode}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#161f2e] hover:bg-[#202c40] border border-[#6cb88a]/50 text-[#dcf2e4] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                <Shield size={15} />
                Assist: {assistOn ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setControlsTab('bindings');
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#161f2e] hover:bg-[#202c40] border border-[#56b8b0]/50 text-[#dff2f0] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                <HelpCircle size={15} className="text-[#72d0c8]" />
                Controls
              </button>
              <button
                type="button"
                onClick={() => setIsLoreOpen(true)}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#161f2e] hover:bg-[#202c40] border border-[#c9a25e]/40 text-[#f2e2c2] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                <BookOpen size={15} className="text-[#e0be79]" />
                Journal
              </button>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#161f2e] hover:bg-[#202c40] border border-[#c9a25e]/35 text-[#f4ecdc] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                <Settings size={15} />
                Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsGameMenuOpen(false);
                  startRun(gameStateRef.current.level, levelStartScoreRef.current);
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#1c1f24] hover:bg-[#2a271f] border border-[#d6b26c]/50 text-[#f2d8a0] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                <RotateCw size={15} />
                Restart
              </button>
              <button
                type="button"
                onClick={quitToMenu}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#231419] hover:bg-[#331b22] border border-[#de7c83]/50 text-[#f8d4d8] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                <X size={15} />
                Quit
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* REALM SELECT MODAL */}
      {isRealmsOpen && (
        <MenuOverlay
          tone="neutral"
          zIndex={50}
          backdropClassName="bg-black/75 backdrop-blur-md">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border border-[#c9a25e]/55 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-2.5 shadow-2xl"
            style={{backgroundColor: 'rgba(10, 14, 22, 0.96)'}}>
            <div className="flex flex-col items-center gap-0.5">
              <h2
                className="text-2xl font-bold text-[#f8f4ea] tracking-[0.06em]"
                style={{fontFamily: THEME.fontDisplay}}>
                Select Realm
              </h2>
              {allComplete && (
                <div className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#a8e2b8]">
                  {completedCount}/{LEVELS.length} Realms Restored
                </div>
              )}
            </div>
            <div className="w-full flex flex-col gap-1.5">
              {LEVELS.map((lvl) => {
                const unlocked = lvl.levelNumber <= saveData.unlockedLevel;
                const cleared = Boolean(completedLevelsMap[lvl.levelNumber]);
                const medal = saveData.medals[lvl.levelNumber];
                const best = saveData.bestTimes[lvl.levelNumber];
                const found = lvl.relics.filter((r) => saveData.relicsFound[r.id]).length;
                return (
                  <button
                    key={lvl.levelNumber}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      if (lvl.levelNumber <= saveData.unlockedLevel) {
                        startRun(lvl.levelNumber, 0);
                      }
                    }}
                    className={`w-full min-h-[48px] px-3.5 py-2 rounded-lg border flex items-center justify-between text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a] ${
                      unlocked
                        ? 'bg-[#161f2e] hover:bg-[#202d42] border-[#c9a25e]/45 text-[#f8f4ea]'
                        : 'bg-[#0e121a] border-[#252c38] text-[#8d94a0] cursor-not-allowed'
                    }`}>
                    <div>
                      <div className="text-sm font-semibold flex items-center gap-1.5">
                        <span>
                          {lvl.levelNumber}. {lvl.name}
                        </span>
                        {cleared && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#143025] border border-[#6cc494]/50 text-[9px] font-bold uppercase tracking-wider text-[#b6f2d0]">
                            <Check size={9} /> Cleared
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#d8cfbe] flex items-center gap-2">
                        <span>Relics {found}/3</span>
                        {typeof best === 'number' && (
                          <span className="inline-flex items-center gap-0.5 text-[#f2d38a]">
                            <Clock size={10} /> {formatTime(best)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-xs font-bold uppercase tracking-wider">
                      {!unlocked ? (
                        'Locked'
                      ) : medal ? (
                        <span
                          className={
                            medal === 'gold'
                              ? 'text-[#f2d38a]'
                              : medal === 'silver'
                                ? 'text-[#e2e8f0]'
                                : 'text-[#d8a06a]'
                          }>
                          {medal}
                        </span>
                      ) : (
                        <span className="text-[#f2d38a]">Enter →</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setIsRealmsOpen(false)}
              className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-[#182130] hover:bg-[#233046] border border-[#c9a25e]/45 text-[#f8f4ea] font-semibold text-xs uppercase tracking-wider focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
              Close
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* DEDICATED TABBED CONTROLS & POWERS MODAL (crisp opaque dark obsidian dialog + live demos) */}
      {isHowToPlayOpen && (
        <MenuOverlay
          tone="neutral"
          zIndex={60}
          backdropClassName="bg-black/75 backdrop-blur-md">
          <div
            className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border border-[#c9a25e]/55 rounded-xl p-4 [@media(max-height:450px)]:p-3 gap-2.5 shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
            style={{backgroundColor: 'rgba(10, 14, 22, 0.97)'}}>
            <div className="w-full flex items-center justify-between">
              <h2
                className="text-xl sm:text-2xl font-bold text-[#f5ede0] tracking-[0.05em]"
                style={{fontFamily: THEME.fontDisplay}}>
                Controls &amp; Powers
              </h2>
              <button
                type="button"
                onClick={() => setIsHowToPlayOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-md bg-[#161e2b] hover:bg-[#222d40] border border-[#c9a25e]/36 flex items-center justify-center text-[#dfd7c6] hover:text-white">
                <X size={15} />
              </button>
            </div>

            <div className="w-full grid grid-cols-2 gap-1.5 bg-[#121925] p-1 rounded-lg border border-[#c9a25e]/30">
              {(['bindings', 'powers'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setControlsTab(tab)}
                  className={`py-2 rounded-md text-xs font-bold uppercase tracking-wider transition ${
                    controlsTab === tab
                      ? 'bg-[#c9a25e] text-[#141009] shadow-sm'
                      : 'text-[#d2cbb9] hover:text-white hover:bg-[#1b2434]'
                  }`}>
                  {tab === 'bindings' ? 'Bindings' : '4 Core Powers'}
                </button>
              ))}
            </div>

            {controlsTab === 'bindings' ? (
              <div className="w-full space-y-1 text-[11px] sm:text-xs text-[#e8e1d2] max-h-[54dvh] overflow-y-auto pr-1">
                <div className="grid grid-cols-[1.15fr_1.1fr_0.95fr_0.95fr] gap-1.5 px-2.5 py-2 rounded-t-md bg-[#161f2e] text-[10px] font-bold uppercase tracking-wider border border-[#c9a25e]/32">
                  <span className="text-[#f0d8a0]">Action</span>
                  <span className={inputMode === 'keyboard' ? 'text-[#7ce0d8]' : 'text-[#e8d9b8]'}>
                    Keyboard
                  </span>
                  <span className={inputMode === 'gamepad' ? 'text-[#e6c886]' : 'text-[#e8d9b8]'}>
                    Gamepad
                  </span>
                  <span className={inputMode === 'touch' ? 'text-[#f0d08a]' : 'text-[#e8d9b8]'}>
                    Touch
                  </span>
                </div>
                {[
                  ['Move', 'A/D · ←→', 'Left Stick', 'Stick'],
                  ['Jump ×2', 'Space / W', 'A', 'JUMP'],
                  ['Strike', 'J / Z / LMB', 'X', 'STRIKE'],
                  ['Echo Shift', 'E / Q / Shift', 'Y', 'SHIFT'],
                  ['Phase Dash', 'K / X / RMB', 'B', 'DASH'],
                  ['Aether Pulse', 'L / C / U', 'RB / LB', 'PULSE'],
                  ['Interact', 'F', 'LT / RT', 'Tap Prompt'],
                  ['Pause', 'Esc / P', 'Start', 'Menu'],
                ].map(([action, kb, pad, touch]) => (
                  <div
                    key={action}
                    className="grid grid-cols-[1.15fr_1.1fr_0.95fr_0.95fr] gap-1.5 items-center px-2.5 py-2 rounded-md bg-[#121925] border border-[#2a3446]">
                    <span className="font-bold text-[#f5ede0]">{action}</span>
                    <span>
                      <kbd
                        className={`inline-block px-1.5 py-0.5 rounded-[3px] text-[10px] font-semibold border ${
                          inputMode === 'keyboard'
                            ? 'bg-[#122b2e] border-[#56b8b0]/65 text-[#c8f4f0]'
                            : 'bg-[#1b2434] border-[#344054] text-[#cfd8e3]'
                        }`}>
                        {kb}
                      </kbd>
                    </span>
                    <span>
                      <kbd
                        className={`inline-block px-1.5 py-0.5 rounded-[3px] text-[10px] font-semibold border ${
                          inputMode === 'gamepad'
                            ? 'bg-[#2a2214] border-[#c9a25e]/70 text-[#f7e0ad]'
                            : 'bg-[#1b2434] border-[#344054] text-[#cfd8e3]'
                        }`}>
                        {pad}
                      </kbd>
                    </span>
                    <span>
                      <kbd
                        className={`inline-block px-1.5 py-0.5 rounded-[3px] text-[10px] font-semibold border ${
                          inputMode === 'touch'
                            ? 'bg-[#2a2214] border-[#d6b26c]/70 text-[#f7e0ad]'
                            : 'bg-[#1b2434] border-[#344054] text-[#dfd1b2]'
                        }`}>
                        {touch}
                      </kbd>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs max-h-[58dvh] overflow-y-auto pr-1">
                <div className="flex flex-col gap-1.5 p-2.5 rounded-lg bg-[#171410] border border-[#c9a25e]/45">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-[#f5ede0]">
                      <span className="text-[#e0b86c]"><GlyphShift size={15} /></span>
                      Echo Shift
                    </div>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#c9a25e]/24 text-[#f3d696] whitespace-nowrap">
                      FREE · 0.18s
                    </span>
                  </div>
                  <PowerDemoPreview kind="shift" />
                  <p className="text-[11px] text-[#ded6c5] leading-snug">
                    Swap Present ↔ Past mid-air, keeping momentum. Shatters boss wards &amp; disrupts Sentinels.
                  </p>
                </div>

                <div className="flex flex-col gap-1.5 p-2.5 rounded-lg bg-[#101c1e] border border-[#56b8b0]/45">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-[#f5ede0]">
                      <span className="text-[#78cfc8]"><GlyphSword size={15} /></span>
                      Energy Strike
                    </div>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#5e9b76]/28 text-[#b0e6c2] whitespace-nowrap">
                      FREE · +14/hit
                    </span>
                  </div>
                  <PowerDemoPreview kind="strike" />
                  <p className="text-[11px] text-[#ded6c5] leading-snug">
                    Fast 3-hit blade combo (3rd slash deals bonus damage). Hits restore Aether energy.
                  </p>
                </div>

                <div className="flex flex-col gap-1.5 p-2.5 rounded-lg bg-[#161322] border border-[#9e8bb8]/45">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-[#f5ede0]">
                      <span className="text-[#cabae0]"><GlyphDash size={15} /></span>
                      Phase Dash
                    </div>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#8e78a8]/30 text-[#e0d2f2] whitespace-nowrap">
                      15 · 0.62s
                    </span>
                  </div>
                  <PowerDemoPreview kind="dash" />
                  <p className="text-[11px] text-[#ded6c5] leading-snug">
                    Rapid horizontal dodge with brief invulnerability frames to phase through hazards.
                  </p>
                </div>

                <div className="flex flex-col gap-1.5 p-2.5 rounded-lg bg-[#101c24] border border-[#56b8b0]/45">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-[#f5ede0]">
                      <span className="text-[#8cd4d0]"><GlyphPulse size={15} /></span>
                      Aether Pulse
                    </div>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#56b8b0]/28 text-[#bceae6] whitespace-nowrap">
                      35 · 1.1s
                    </span>
                  </div>
                  <PowerDemoPreview kind="pulse" />
                  <p className="text-[11px] text-[#ded6c5] leading-snug">
                    Expanding shockwave + orb that breaks Sentinel shields, pushes foes, and lights pylons.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsHowToPlayOpen(false)}
              className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-gradient-to-b from-[#dfc07f] to-[#b08642] text-[#141009] font-bold text-xs uppercase tracking-[0.12em] border border-[#f0d8a2]/65">
              Back
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* TABBED SETTINGS MODAL (opaque obsidian panel — zero bleed-through!) */}
      {isSettingsOpen && (
        <MenuOverlay
          tone="neutral"
          zIndex={60}
          backdropClassName="bg-black/75 backdrop-blur-md">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border border-[#c9a25e]/55 rounded-xl p-4 [@media(max-height:450px)]:p-3 gap-2.5 shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
            style={{backgroundColor: 'rgba(9, 13, 21, 0.97)'}}>
            <div className="w-full flex items-center justify-between">
              <h2
                className="text-xl sm:text-2xl font-bold text-[#f5ede0] tracking-[0.05em]"
                style={{fontFamily: THEME.fontDisplay}}>
                Settings
              </h2>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                aria-label="Close Settings"
                className="w-8 h-8 rounded-md bg-[#161e2b] hover:bg-[#222d40] border border-[#c9a25e]/36 flex items-center justify-center text-[#dfd7c6] hover:text-white">
                <X size={15} />
              </button>
            </div>

            <div className="w-full grid grid-cols-4 gap-1 bg-[#121925] p-1 rounded-lg border border-[#c9a25e]/30">
              {([
                ['graphics', 'Graphics'],
                ['audio', 'Audio'],
                ['controls', 'Controls'],
                ['accessibility', 'Access'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSettingsTab(key)}
                  className={`py-1.5 rounded-md text-[10px] sm:text-[11px] font-bold uppercase tracking-wide transition ${
                    settingsTab === key
                      ? 'bg-[#c9a25e] text-[#141009] shadow-sm'
                      : 'text-[#d2cbb9] hover:text-white hover:bg-[#1b2434]'
                  }`}>
                  {label}
                </button>
              ))}
            </div>

            <div className="w-full max-h-[54dvh] overflow-y-auto touch-auto pr-1 text-xs space-y-2.5">
              {settingsTab === 'graphics' && (
                <div className="rounded-lg bg-[#121925] border border-[#2b3548] p-3.5 space-y-3">
                  <div className="font-bold text-[#f5ede0] text-sm">Graphics Quality</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['auto', 'low', 'medium', 'high'] as GraphicsQuality[]).map(
                      (qOpt) => {
                        const isSelected = selectedQuality === qOpt;
                        return (
                          <button
                            key={qOpt}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => {
                              qualitySettingRef.current = qOpt;
                              adaptiveTierRef.current =
                                resolveEffectiveGraphicsTier(
                                  qOpt,
                                  autoEffectiveTier,
                                );
                              lowFpsAccumRef.current = 0;
                              persistSave((p) => ({...p, graphicsQuality: qOpt}));
                            }}
                            className={`py-2.5 rounded-md border text-[11px] font-bold uppercase transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a] ${
                              isSelected
                                ? 'bg-[#c9a25e] text-[#141009] border-[#f5dfa8] ring-1 ring-[#f5dfa8]/60 shadow-sm'
                                : 'bg-[#1a2333] hover:bg-[#232f44] text-[#e0d8c6] border-[#344054]'
                            }`}>
                            {qOpt}
                          </button>
                        );
                      },
                    )}
                  </div>
                  <p className="text-[11px] text-[#d6cfc0] leading-relaxed bg-[#0e141f] rounded-md p-2.5 border border-[#242f42]">
                    {selectedQuality === 'auto' ? (
                      <>
                        <strong className="text-[#f0d8a0]">Auto</strong> monitors frame pacing and gracefully scales particles, light shafts, and shadow detail to help maintain responsive performance across devices.
                        <span className="block mt-1 text-[#a2e2dc] font-semibold">
                          Effective tier: {effectiveQuality.toUpperCase()}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="block text-[#a2e2dc] font-semibold">
                          Quality locked to {selectedQuality.charAt(0).toUpperCase() + selectedQuality.slice(1)}
                        </span>
                        <span className="block mt-1 text-[#d6cfc0]">
                          Adaptive scaling is paused while a manual tier is selected. Switch to Auto to let the engine adjust detail automatically.
                        </span>
                      </>
                    )}
                  </p>
                </div>
              )}

              {settingsTab === 'audio' && (
                <div className="rounded-lg bg-[#121925] border border-[#2b3548] p-3.5 space-y-3.5">
                  <label className="grid grid-cols-[58px_1fr_42px] items-center gap-3">
                    <span className="text-[#f8f4ea] font-bold">Master</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      aria-label="Master Volume"
                      value={normalizeVolume(saveData.masterVolume, 0.9)}
                      onChange={(e) => {
                        const next = normalizeVolume(Number(e.target.value), 0.9);
                        gameAudio.setVolume(
                          clamp(next * normalizeVolume(saveDataRef.current.sfxVolume, 0.65), 0, 1),
                        );
                        persistSave((p) => ({...p, masterVolume: next}));
                      }}
                      className="w-full accent-[#e0be79] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a] rounded"
                    />
                    <span className="text-right text-[#f2d38a] font-bold tabular-nums">
                      {Math.round(normalizeVolume(saveData.masterVolume, 0.9) * 100)}%
                    </span>
                  </label>
                  <label className="grid grid-cols-[58px_1fr_42px] items-center gap-3">
                    <span className="text-[#f8f4ea] font-bold">Music</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      aria-label="Music Volume"
                      value={normalizeVolume(saveData.musicVolume, 0.28)}
                      onChange={(e) => {
                        const next = normalizeVolume(Number(e.target.value), 0.28);
                        persistSave((p) => ({...p, musicVolume: next}));
                      }}
                      className="w-full accent-[#e0be79] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a] rounded"
                    />
                    <span className="text-right text-[#f2d38a] font-bold tabular-nums">
                      {Math.round(normalizeVolume(saveData.musicVolume, 0.28) * 100)}%
                    </span>
                  </label>
                  <label className="grid grid-cols-[58px_1fr_42px] items-center gap-3">
                    <span className="text-[#f8f4ea] font-bold">SFX</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      aria-label="SFX Volume"
                      value={normalizeVolume(saveData.sfxVolume, 0.65)}
                      onChange={(e) => {
                        const next = normalizeVolume(Number(e.target.value), 0.65);
                        gameAudio.setVolume(
                          clamp(normalizeVolume(saveDataRef.current.masterVolume, 0.9) * next, 0, 1),
                        );
                        persistSave((p) => ({...p, sfxVolume: next}));
                      }}
                      className="w-full accent-[#6ccbc4] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a] rounded"
                    />
                    <span className="text-right text-[#a2e2dc] font-bold tabular-nums">
                      {Math.round(normalizeVolume(saveData.sfxVolume, 0.65) * 100)}%
                    </span>
                  </label>
                </div>
              )}

              {settingsTab === 'controls' && (
                <div className="rounded-lg bg-[#121925] border border-[#2b3548] p-3 space-y-2.5">
                  {!showTouchControls && (
                    <div className="text-[11px] text-[#d6cfc0] bg-[#0e141f] border border-[#263144] rounded-md px-2.5 py-2 leading-snug">
                      Keyboard &amp; mouse are always active. Connect a gamepad anytime for automatic plug-and-play support.
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        persistSave((p) => ({...p, haptics: !(p.haptics !== false)}))
                      }
                      className="py-2 px-2.5 rounded-md bg-[#1a2333] hover:bg-[#232f44] border border-[#344054] flex items-center justify-between font-bold text-[11px] text-[#f5ede0]">
                      <span>Haptics</span>
                      <span className={saveData.haptics !== false ? 'text-[#9ee0b4]' : 'text-[#8c93a0]'}>
                        {saveData.haptics !== false ? 'On' : 'Off'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSettingsOpen(false);
                        setControlsTab('bindings');
                        setIsHowToPlayOpen(true);
                      }}
                      className="py-2 px-2.5 rounded-md bg-[#1a2333] hover:bg-[#232f44] border border-[#c9a25e]/45 text-[#f3d696] font-bold text-[11px]">
                      View Bindings
                    </button>
                  </div>

                  {!showTouchControls && (
                    <button
                      type="button"
                      onClick={() => setShowTouchPrefsOnPc((v) => !v)}
                      className="w-full py-1.5 px-2.5 rounded-md bg-[#0f1622] border border-[#344054] text-[11px] font-semibold text-[#d2cbb9] flex items-center justify-between hover:text-white">
                      <span>Mobile Touch Controls</span>
                      <span className="text-[#c9a25e]">{showTouchPrefsOnPc ? 'Hide' : 'Customize'}</span>
                    </button>
                  )}

                  {(showTouchControls || showTouchPrefsOnPc) && (
                    <div className="space-y-2.5 pt-1 border-t border-[#263144]">
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['compact', 'balanced', 'wide'] as ControlLayoutPreset[]).map(
                          (preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                persistSave((p) => ({...p, controlPreset: preset}))
                              }
                              className={`py-1.5 rounded-md border text-[11px] font-bold uppercase ${
                                (saveData.controlPreset ?? 'balanced') === preset
                                  ? 'bg-[#c9a25e] text-[#141009] border-[#f0d8a2]'
                                  : 'bg-[#1a2333] text-[#e0d8c6] border-[#344054]'
                              }`}>
                              {preset}
                            </button>
                          ),
                        )}
                      </div>
                      <label className="grid grid-cols-[120px_1fr_44px] items-center gap-2">
                        <span className="text-[#f0e9da] font-semibold">Control Size</span>
                        <input
                          type="range"
                          min={75}
                          max={135}
                          step={5}
                          aria-label="Touch Control Size"
                          value={Math.round((saveData.controlSize ?? 1.0) * 100)}
                          onChange={(e) =>
                            persistSave((p) => ({
                              ...p,
                              controlSize: Number(e.target.value) / 100,
                            }))
                          }
                          className="w-full accent-[#e0be79] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a] rounded"
                        />
                        <span className="text-right text-[#f2d38a] font-bold tabular-nums">
                          {Math.round((saveData.controlSize ?? 1.0) * 100)}%
                        </span>
                      </label>
                      <label className="grid grid-cols-[120px_1fr_44px] items-center gap-2">
                        <span className="text-[#f8f4ea] font-semibold">Opacity</span>
                        <input
                          type="range"
                          min={30}
                          max={100}
                          step={5}
                          aria-label="Touch Control Opacity"
                          value={Math.round((saveData.controlOpacity ?? 0.72) * 100)}
                          onChange={(e) =>
                            persistSave((p) => ({
                              ...p,
                              controlOpacity: Number(e.target.value) / 100,
                            }))
                          }
                          className="w-full accent-[#e0be79] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a] rounded"
                        />
                        <span className="text-right text-[#f2d38a] font-bold tabular-nums">
                          {Math.round((saveData.controlOpacity ?? 0.72) * 100)}%
                        </span>
                      </label>
                      <label className="grid grid-cols-[120px_1fr_44px] items-center gap-2">
                        <span className="text-[#f8f4ea] font-semibold">Horizontal Position</span>
                        <input
                          type="range"
                          min={0}
                          max={56}
                          step={4}
                          aria-label="Touch Control Horizontal Offset"
                          value={Math.round(saveData.controlOffsetX ?? 0)}
                          onChange={(e) =>
                            persistSave((p) => ({
                              ...p,
                              controlOffsetX: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[#6ccbc4] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a] rounded"
                        />
                        <span className="text-right text-[#a2e2dc] font-bold tabular-nums">
                          +{Math.round(saveData.controlOffsetX ?? 0)}
                        </span>
                      </label>
                      <label className="grid grid-cols-[120px_1fr_44px] items-center gap-2">
                        <span className="text-[#f8f4ea] font-semibold">Vertical Position</span>
                        <input
                          type="range"
                          min={0}
                          max={56}
                          step={4}
                          aria-label="Touch Control Vertical Offset"
                          value={Math.round(saveData.controlOffsetY ?? 0)}
                          onChange={(e) =>
                            persistSave((p) => ({
                              ...p,
                              controlOffsetY: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[#6ccbc4] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a] rounded"
                        />
                        <span className="text-right text-[#a2e2dc] font-bold tabular-nums">
                          +{Math.round(saveData.controlOffsetY ?? 0)}
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {settingsTab === 'accessibility' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        persistSave((p) => ({...p, reducedMotion: !p.reducedMotion}))
                      }
                      className="py-2.5 px-3 rounded-lg bg-[#121925] hover:bg-[#1a2333] border border-[#2b3548] flex items-center justify-between font-bold text-[#f5ede0]">
                      <span>Reduced Motion</span>
                      <span className={saveData.reducedMotion ? 'text-[#9ee0b4]' : 'text-[#8c93a0]'}>
                        {saveData.reducedMotion ? 'On' : 'Off'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        persistSave((p) => ({...p, screenShake: !p.screenShake}))
                      }
                      className="py-2.5 px-3 rounded-lg bg-[#121925] hover:bg-[#1a2333] border border-[#2b3548] flex items-center justify-between font-bold text-[#f5ede0]">
                      <span>Screen Shake</span>
                      <span className={saveData.screenShake ? 'text-[#9ee0b4]' : 'text-[#8c93a0]'}>
                        {saveData.screenShake ? 'On' : 'Off'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        persistSave((p) => ({
                          ...p,
                          highContrastOutlines: !p.highContrastOutlines,
                        }))
                      }
                      className="py-2.5 px-3 rounded-lg bg-[#121925] hover:bg-[#1a2333] border border-[#2b3548] flex items-center justify-between font-bold text-[#f5ede0]">
                      <span>High Contrast</span>
                      <span className={saveData.highContrastOutlines ? 'text-[#9ee0b4]' : 'text-[#8c93a0]'}>
                        {saveData.highContrastOutlines ? 'On' : 'Off'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleAssistMode}
                      className="py-2.5 px-3 rounded-lg bg-[#121925] hover:bg-[#1a2333] border border-[#5e9b76]/48 flex items-center justify-between font-bold text-[#f5ede0]">
                      <span>Assist Mode</span>
                      <span className={assistOn ? 'text-[#9ee0b4]' : 'text-[#8c93a0]'}>
                        {assistOn ? 'On' : 'Off'}
                      </span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={replayTutorials}
                    className="w-full py-2.5 px-3 rounded-lg bg-[#1a2333] hover:bg-[#232f44] border border-[#c9a25e]/42 text-[#f3d696] font-bold">
                    Replay Realm 1 Tutorial Hints
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(false)}
              className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-gradient-to-b from-[#dfc07f] to-[#b08642] text-[#141009] font-bold text-xs uppercase tracking-[0.12em] border border-[#f0d8a2]/65">
              Done
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* ILLUSTRATED RELICS & LORE JOURNAL MODAL */}
      {isLoreOpen && (
        <MenuOverlay
          tone="neutral"
          zIndex={60}
          backdropClassName="bg-black/75 backdrop-blur-md">
          <div
            className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border border-[#c9a25e]/55 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl"
            style={{backgroundColor: 'rgba(10, 14, 22, 0.96)'}}>
            <div className="w-full flex flex-col items-center gap-1">
              <h2
                className="text-2xl font-bold text-[#f8f4ea] tracking-[0.06em]"
                style={{fontFamily: THEME.fontDisplay}}>
                Relics &amp; Lore Journal
              </h2>
              <div className="text-xs text-[#d8cfbe]">
                Relics: <strong className="text-[#f2d38a]">{totalRelicsFound}/15</strong> · Lore Tablets: <strong className="text-[#9ee0d8]">{totalLoreFound}/10</strong>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#1a2230] overflow-hidden mt-1">
                <div
                  className="h-full bg-gradient-to-r from-[#56b8b0] via-[#a6bd9c] to-[#e0be79]"
                  style={{width: `${((totalRelicsFound + totalLoreFound) / 25) * 100}%`}}
                />
              </div>
            </div>

            <div className="w-full space-y-2.5 max-h-[55dvh] overflow-y-auto touch-auto pr-1">
              {LEVELS.map((lvl) => {
                const realmRelics = RELIC_CATALOG.filter((r) => r.levelNumber === lvl.levelNumber);
                const realmFound = realmRelics.filter((r) => saveData.relicsFound[r.id]).length;
                return (
                  <div
                    key={lvl.levelNumber}
                    className="rounded-lg border border-[#2b3548] bg-[#121925] p-2.5 space-y-2">
                    <div className="flex items-center justify-between border-b border-[#c9a25e]/30 pb-1">
                      <span
                        className="text-xs font-bold tracking-wider uppercase text-[#f8f4ea]"
                        style={{fontFamily: THEME.fontDisplay}}>
                        {lvl.levelNumber}. {lvl.name}
                      </span>
                      <span className="text-[11px] font-bold text-[#f2d38a]">{realmFound}/3</span>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {realmRelics.map((rel) => {
                        const found = Boolean(saveData.relicsFound[rel.id]);
                        return (
                          <div
                            key={rel.id}
                            className={`flex items-center gap-2.5 rounded border p-2 ${
                              found
                                ? 'bg-[#0e141f] border-[#c9a25e]/40'
                                : 'bg-[#0b1018] border-[#242c3b] opacity-75'
                            }`}>
                            <RelicMedalSvg motif={rel.motif} era={rel.era} found={found} size={36} />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#f2d8a0] truncate">
                                {found ? rel.name : 'Undiscovered Relic'}
                              </div>
                              <div className="text-[11px] text-[#d8cfbe] leading-snug">
                                {found
                                  ? rel.summary
                                  : `Hidden within the ${rel.era === 'both' ? 'echoes' : rel.era} of this realm.`}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="space-y-1">
                      {lvl.lore.map((lt) => {
                        const read = Boolean(saveData.loreRead[lt.id]);
                        return (
                          <div
                            key={lt.id}
                            className={`rounded border px-2.5 py-1.5 text-[11px] ${
                              read
                                ? 'bg-[#101c22] border-[#56b8b0]/35 text-[#e8e1d2]'
                                : 'bg-[#0b1018] border-[#242c3b] text-[#989fab]'
                            }`}>
                            <strong className={read ? 'text-[#9ee0d8]' : 'text-[#989fab]'}>
                              {read ? lt.title : 'Sealed Lore Tablet'}:
                            </strong>{' '}
                            {read ? lt.text : 'Explore the realm to unseal this memory.'}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsLoreOpen(false)}
              className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-gradient-to-b from-[#e4c686] to-[#b58940] text-[#141009] font-bold text-xs uppercase tracking-[0.12em] border border-[#f5dfa8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
              Close Journal
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* LEVEL COMPLETE SUMMARY */}
      {gameState.status === 'LEVEL_COMPLETE' && levelSummary && (
        <MenuOverlay
          tone="victory"
          zIndex={50}
          backdropClassName="bg-black/75 backdrop-blur-md">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border border-[#c9a25e]/60 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl"
            style={{backgroundColor: 'rgba(10, 14, 22, 0.96)'}}>
            <Trophy size={30} className="text-[#f2d38a] [@media(max-height:450px)]:hidden" />
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#f8f4ea] text-center tracking-[0.06em]"
              style={{fontFamily: THEME.fontDisplay}}>
              Fragment Restored
            </h2>
            <OrnamentDivider className="[@media(max-height:450px)]:hidden" />
            <div className="w-full grid grid-cols-3 gap-2 text-center bg-[#121a26] rounded-lg p-3 border border-[#c9a25e]/35 text-xs">
              <div>
                <div className="text-[#d8cfbe]">Time</div>
                <div className="text-sm font-bold text-[#f8f4ea] tabular-nums">{formatTime(levelSummary.time)}</div>
              </div>
              <div>
                <div className="text-[#d8cfbe]">Medal</div>
                <div className="text-sm font-bold uppercase text-[#f2d38a]">{levelSummary.medal}</div>
              </div>
              <div>
                <div className="text-[#d8cfbe]">Relics</div>
                <div className="text-sm font-bold text-[#f8f4ea]">{levelSummary.relics}/3</div>
              </div>
            </div>
            <button
              type="button"
              autoFocus
              onClick={() => startRun(levelSummary.level + 1, gameStateRef.current.score)}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-lg bg-gradient-to-b from-[#e4c686] to-[#b58940] text-[#141009] font-bold text-sm uppercase tracking-[0.12em] border border-[#f5dfa8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
              Next Realm →
            </button>
            <div className="w-full grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => startRun(levelSummary.level, levelStartScoreRef.current)}
                className="min-h-[44px] rounded-lg bg-[#161f2e] hover:bg-[#202d42] border border-[#c9a25e]/40 text-[#f8f4ea] text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                Replay Realm
              </button>
              <button
                type="button"
                onClick={quitToMenu}
                className="min-h-[44px] rounded-lg bg-[#141b26] hover:bg-[#1e2838] border border-[#3a4558] text-[#e2dacb] text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                Main Menu
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* GAME OVER */}
      {gameState.status === 'GAME_OVER' && (
        <MenuOverlay
          tone="danger"
          zIndex={50}
          backdropClassName="bg-black/75 backdrop-blur-md">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border border-[#d6606c]/65 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-[0_24px_64px_rgba(0,0,0,0.88)]"
            style={{backgroundColor: 'rgba(10, 14, 22, 0.96)'}}>
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold text-[#f8f4ea] text-center tracking-[0.06em]"
              style={{fontFamily: THEME.fontDisplay}}>
              Timeline Shattered
            </h2>
            <div className="text-xs sm:text-sm text-[#d8cfbe] text-center">
              Score: <strong className="text-[#f2d38a] tabular-nums">{gameState.score}</strong> · <span className="text-[#f8f4ea] font-semibold">{REALM_NAMES[gameState.level - 1]}</span>
            </div>
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                onClick={initGame}
                data-testid="start-button"
                className="w-full min-h-[48px] px-5 py-2.5 rounded-lg bg-gradient-to-b from-[#e4c686] to-[#b58940] hover:brightness-105 text-[#141009] font-bold text-sm uppercase tracking-[0.12em] flex items-center justify-center gap-2 border border-[#f5dfa8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                <RotateCw size={16} />
                Try Again
              </button>
              <button
                type="button"
                onClick={quitToMenu}
                className="w-full min-h-[48px] px-5 py-2 rounded-lg bg-[#23151b] hover:bg-[#321d26] border border-[#e07a84]/60 text-[#f8e4e6] font-semibold text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                Quit to Menu
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* CAMPAIGN VICTORY FINALE */}
      {gameState.status === 'VICTORY' && (
        <MenuOverlay
          tone="victory"
          zIndex={50}
          backdropClassName="bg-black/75 backdrop-blur-md">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border border-[#c9a25e]/60 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
            style={{backgroundColor: 'rgba(10, 14, 22, 0.96)'}}>
            <Sparkles size={30} className="text-[#f2d38a] [@media(max-height:450px)]:hidden" />
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold text-center text-[#f8f4ea] tracking-[0.06em]"
              style={{fontFamily: THEME.fontDisplay}}>
              Light Restored
            </h2>
            <OrnamentDivider className="[@media(max-height:450px)]:hidden" />
            <p className="text-xs sm:text-sm text-[#d8cfbe] text-center">
              All five Aether Fragments harmonize within the Citadel of Eternity.
            </p>
            <div className="w-full grid grid-cols-3 gap-2 text-center bg-[#121a26] rounded-lg p-3 border border-[#c9a25e]/35 text-xs">
              <div>
                <div className="text-[#d8cfbe]">Score</div>
                <div className="text-sm font-bold text-[#f2d38a] tabular-nums">{gameState.score}</div>
              </div>
              <div>
                <div className="text-[#d8cfbe]">Relics</div>
                <div className="text-sm font-bold text-[#a2e2dc]">{totalRelicsFound}/15</div>
              </div>
              <div>
                <div className="text-[#d8cfbe]">Lore</div>
                <div className="text-sm font-bold text-[#a8e2b8]">{totalLoreFound}/10</div>
              </div>
            </div>
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                onClick={resetGame}
                data-testid="start-button"
                className="w-full min-h-[48px] px-5 py-2.5 rounded-lg bg-gradient-to-b from-[#e4c686] to-[#b58940] text-[#141009] font-bold text-sm uppercase tracking-[0.12em] flex items-center justify-center gap-2 border border-[#f5dfa8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                <RotateCw size={16} />
                Play Again
              </button>
              <button
                type="button"
                onClick={() => {
                  quitToMenu();
                  setIsRealmsOpen(true);
                }}
                className="w-full min-h-[48px] px-5 py-2 rounded-lg bg-[#161f2e] hover:bg-[#202d42] border border-[#c9a25e]/45 text-[#f8f4ea] font-semibold text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2d38a]">
                Realm Select
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
}
