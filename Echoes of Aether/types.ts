import {SpriteAnimationState} from './SpriteRenderer';

export type Timeline = 'present' | 'past';
export type Facing = 'left' | 'right';
export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold';

export interface PlatformDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  timeline: 'both' | 'present' | 'past';
  kind?: 'solid' | 'bridge' | 'moving' | 'gate' | 'wall';
  moveAxis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
  phase?: number;
  linkedId?: string; // Gate opened when matching plate/pylon is active
}

export interface PlatformState extends PlatformDef {
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  openProgress: number; // 0 = closed (solid), 1 = open
}

export interface MovableBlockState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  ox: number;
  oy: number;
  timeline: 'both' | 'present' | 'past';
}

export interface PressurePlateState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  timeline: 'both' | 'present' | 'past';
  active: boolean;
  targetGateId: string;
  /** When true, only a matching-timeline Rune Monolith block holds the plate pressed. */
  requiresBlock?: boolean;
  animState: SpriteAnimationState;
}

export interface MirrorPrismState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  angleIndex: number; // 0..3 -> 0=right, 1=down-right/up-right etc.
  angles: number[]; // ray bounce angles in degrees (0=E, -90=N, 90=S, 180=W, -45=NE, 45=SE)
  isEmitter?: boolean;
  timeline: 'both' | 'present' | 'past';
  animState: SpriteAnimationState;
}

export interface ConduitPylonState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  powered: boolean;
  /** True when energized permanently by a mirror prism light beam. */
  beamPowered?: boolean;
  /** Remaining finite seconds from an Aether Pulse temporary bypass. */
  pulseRemaining?: number;
  timeline: 'both' | 'present' | 'past';
  targetGateId: string;
  animState: SpriteAnimationState;
}

export interface HazardState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  timeline: 'both' | 'present' | 'past';
  animState: SpriteAnimationState;
}

export interface CheckpointState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  lit: boolean;
  spawnX: number;
  spawnY: number;
  animState: SpriteAnimationState;
}

export interface CollectibleState {
  id: string;
  kind: 'relic' | 'fragment';
  x: number;
  y: number;
  w: number;
  h: number;
  collected: boolean;
  /** True when a relic was already permanently recovered in a prior run/attempt (faint uncollectible echo only). */
  alreadyRecovered?: boolean;
  timeline: 'both' | 'present' | 'past';
  bobPhase: number;
  animState: SpriteAnimationState;
}

export interface LoreTabletState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  text: string;
  read: boolean;
  animState: SpriteAnimationState;
}

export interface EnemyState {
  id: string;
  kind: 'wisp' | 'stalker' | 'sentinel';
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  patrolMinX: number;
  patrolMaxX: number;
  baseY: number;
  facing: Facing;
  baseFacing: Facing;
  timeline: 'both' | 'present' | 'past';
  alive: boolean;
  dyingTimer: number;
  state: 'patrol' | 'telegraph' | 'attack' | 'recover' | 'hurt';
  stateTimer: number;
  hurtFlash: number;
  attackCooldown: number;
  stunTimer: number;
  /** Brief deliberate pause/turn wind-up before reversing direction (prevents snap-flip jitter). */
  turnPauseTimer?: number;
  hitId: number;
  animState: SpriteAnimationState;
}

export interface BossState {
  id: string;
  kind: 'prism' | 'sky' | 'sovereign';
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  arenaMinX: number;
  arenaMaxX: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  facing: Facing;
  baseFacing: Facing;
  active: boolean;
  defeated: boolean;
  dyingTimer: number;
  state: 'idle' | 'telegraph' | 'attack' | 'cast' | 'recover' | 'hurt';
  stateTimer: number;
  attackPattern: number;
  hurtFlash: number;
  hitId: number;
  shieldActive: boolean;
  shieldTimeline: Timeline;
  /** Distinct telegraph mode so cleave lunges and projectile volleys are unmistakably readable. */
  telegraphKind?: 'cleave' | 'volley';
  /** Persistent remaining seconds for the ward-shattered vulnerable HUD state. */
  wardShatteredTimer?: number;
  animState: SpriteAnimationState;
}

export interface ProjectileState {
  id: number;
  owner: 'player' | 'enemy';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  ttl: number;
  color: string;
  animState: SpriteAnimationState;
}

export interface ParticleState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
}

export interface FloatingTextState {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface AfterimageState {
  x: number;
  y: number;
  w: number;
  h: number;
  facing: Facing;
  life: number;
  maxLife: number;
  color: string;
  animState: SpriteAnimationState;
}

export interface ScarfNode {
  x: number;
  y: number;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: Facing;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  grounded: boolean;
  wasGrounded: boolean;
  onWall: -1 | 0 | 1;
  jumpCount: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashDir: 1 | -1;
  attackTimer: number;
  attackCooldown: number;
  attackCombo: number;
  comboResetTimer: number;
  attackId: number;
  castTimer: number;
  pulseCooldown: number;
  invulnTimer: number;
  hurtTimer: number;
  deadTimer: number;
  squashX: number;
  squashY: number;
  checkpointX: number;
  checkpointY: number;
  footstepTimer: number;
  /** Realm-only one-hit absorbing Aether Ward granted by collecting an Ancient Sun Relic at full HP. */
  aetherWard: boolean;
  /** Remaining seconds of realm-only Aether Surge (faster regen & shorter Dash/Pulse cooldown). */
  aetherSurgeTimer: number;
  /** Brief golden flash timer (s) when Aether Ward absorbs a damaging hit. */
  wardFlashTimer?: number;
  animState: SpriteAnimationState;
  scarf: ScarfNode[];
}

export interface ShockwaveState {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  toTimeline: Timeline;
}

export interface BeamSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  powered: boolean;
}

export interface PortalState {
  x: number;
  y: number;
  w: number;
  h: number;
  animState: SpriteAnimationState;
}

export interface LevelDef {
  levelNumber: number;
  name: string;
  bgPresentKey: string;
  bgPastKey: string;
  proceduralFallbackPresent: 'forest' | 'temple' | 'crystal' | 'sky' | 'citadel';
  proceduralFallbackPast: 'forest' | 'temple' | 'crystal' | 'sky' | 'citadel';
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  hintText: string;
  initialTimeline: Timeline;
  platforms: PlatformDef[];
  blocks: Array<{
    id: string;
    x: number;
    y: number;
    timeline: 'both' | 'present' | 'past';
  }>;
  plates: Array<{
    id: string;
    x: number;
    y: number;
    timeline: 'both' | 'present' | 'past';
    targetGateId: string;
    requiresBlock?: boolean;
  }>;
  prisms: Array<{
    id: string;
    x: number;
    y: number;
    angles: number[];
    initialIndex: number;
    isEmitter?: boolean;
    timeline: 'both' | 'present' | 'past';
  }>;
  pylons: Array<{
    id: string;
    x: number;
    y: number;
    timeline: 'both' | 'present' | 'past';
    targetGateId: string;
  }>;
  hazards: Array<{
    id: string;
    x: number;
    y: number;
    w: number;
    timeline: 'both' | 'present' | 'past';
  }>;
  checkpoints: Array<{id: string; x: number; y: number}>;
  relics: Array<{
    id: string;
    x: number;
    y: number;
    timeline: 'both' | 'present' | 'past';
  }>;
  fragment: {x: number; y: number};
  lore: Array<{
    id: string;
    x: number;
    y: number;
    title: string;
    text: string;
  }>;
  enemies: Array<{
    id: string;
    kind: 'wisp' | 'stalker' | 'sentinel';
    x: number;
    y: number;
    patrolMinX: number;
    patrolMaxX: number;
    timeline: 'both' | 'present' | 'past';
  }>;
  boss?: {
    kind: 'prism' | 'sky' | 'sovereign';
    name: string;
    x: number;
    y: number;
    arenaMinX: number;
    arenaMaxX: number;
  };
}

export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high';
export type ControlLayoutPreset = 'compact' | 'balanced' | 'wide';
export type InputMode = 'keyboard' | 'touch' | 'gamepad';

export interface SaveProgress {
  unlockedLevel: number;
  lastPlayedLevel?: number;
  completedLevels?: Record<number, boolean>;
  bestTimes: Record<number, number>;
  medals: Record<number, MedalTier>;
  relicsFound: Record<string, boolean>;
  loreRead: Record<string, boolean>;
  reducedMotion: boolean;
  screenShake: boolean;
  highContrastOutlines: boolean;
  // Extended settings (safely defaulted when migrating from older saves)
  graphicsQuality?: GraphicsQuality;
  masterVolume?: number;
  musicVolume?: number;
  sfxVolume?: number;
  controlSize?: number;
  controlOpacity?: number;
  controlPreset?: ControlLayoutPreset;
  controlOffsetX?: number; // extra inset px >= 0 (added to mandatory 32px safe inset)
  controlOffsetY?: number; // extra vertical lift px >= 0 (added to mandatory 28px safe bottom)
  haptics?: boolean;
  assistMode?: boolean;
  completedTutorials?: Record<string, boolean>;
}

export interface TutorialCueDef {
  id: string;
  levelNumber: number;
  x: number;
  y: number;
  radius: number;
  action: 'move' | 'jump' | 'shift' | 'strike' | 'dash' | 'pulse' | 'block' | 'prism' | 'interact' | 'checkpoint' | 'chain';
  title: string;
  keyHint: string;
  touchHint: string;
  padHint?: string;
  cue?: string;
}

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  speed: number;
  kind: 'firefly' | 'leaf' | 'dust' | 'crystal' | 'ember' | 'astral';
}
