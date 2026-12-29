import {
  MovableBlockState,
  PlatformState,
  PressurePlateState,
  Timeline,
} from './types';

export interface PlateWithGrace extends PressurePlateState {
  graceTimer: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface EntityBody extends Rect {
  vx: number;
  vy: number;
}

/**
 * Finite hold-plate coyote/debounce grace window (seconds).
 * Never use sentinel infinity/999 values: once an entity leaves a plate
 * (or becomes inactive in the current timeline), the plate counts down
 * cleanly and releases its linked gate.
 */
export const PLATE_HOLD_RELEASE_GRACE = 0.35;

/** Minimum X or Y displacement from spawn before a monolith can be reset. */
export const BLOCK_RESET_MIN_OFFSET = 20;

/** Base interaction range (px) for contextual monolith reset prompt & action. */
export const BLOCK_INTERACT_RADIUS = 112;

/** Base interaction range (px) for mirror prisms and lore tablets. */
export const PRISM_INTERACT_RADIUS = 118;
export const LORE_INTERACT_RADIUS = 108;

/** Gate slide speed (exponential smoothing rate per second). */
export const GATE_OPEN_RATE = 4.5;
export const GATE_CLOSE_RATE = 4.5;

/** Gate openProgress >= this value is treated as fully open (non-solid). */
export const GATE_OPEN_COLLISION_THRESHOLD = 0.9;

/** Finite duration (seconds) a conduit pylon stays lit after an Aether Pulse hit. */
export const PYLON_PULSE_DURATION = 4.5;

/** Readable dwell pause (seconds) at each endpoint of horizontal moving lifts. */
export const HORIZONTAL_LIFT_DWELL_SEC = 0.5;

/**
 * Deterministic position offset for moving platforms.
 * - Horizontal lifts (`moveAxis === 'x'`) use a smooth cosine ease with a readable
 *   `HORIZONTAL_LIFT_DWELL_SEC` stop at both endpoints for effortless boarding & carry.
 * - Vertical lifts keep continuous harmonic oscillation.
 */
export function computeMovingPlatformOffset(
  plat: Pick<PlatformState, 'moveAxis' | 'moveRange' | 'moveSpeed' | 'phase'>,
  time: number,
): number {
  const range = plat.moveRange ?? 0;
  const speed = plat.moveSpeed ?? 0;
  if (range <= 0 || speed <= 0) return 0;
  const phase = plat.phase ?? 0;
  if (plat.moveAxis !== 'x') {
    return Math.sin(time * speed + phase) * range;
  }
  const dwell = HORIZONTAL_LIFT_DWELL_SEC;
  const travel = Math.max(0.6, Math.PI / speed);
  const period = (travel + dwell) * 2;
  const phaseOffset = (phase / (Math.PI * 2)) * period;
  const u = (((time + phaseOffset) % period) + period) % period;
  if (u < travel) {
    // Smooth cosine ease from -range -> +range
    const t = u / travel;
    return -Math.cos(Math.PI * t) * range;
  }
  if (u < travel + dwell) {
    // Right endpoint dwell
    return range;
  }
  if (u < travel * 2 + dwell) {
    // Smooth cosine ease from +range -> -range
    const t = (u - travel - dwell) / travel;
    return Math.cos(Math.PI * t) * range;
  }
  // Left endpoint dwell
  return -range;
}

export function rectsOverlap(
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

export function isEntityActiveInTimeline(
  entityTimeline: 'both' | 'present' | 'past',
  activeTimeline: Timeline,
): boolean {
  return entityTimeline === 'both' || entityTimeline === activeTimeline;
}

function plateSensorRect(pl: PressurePlateState): Rect {
  return {
    x: pl.x - 4,
    y: pl.y - 12,
    w: pl.w + 8,
    h: pl.h + 18,
  };
}

function blockPlateSensorRect(pl: PressurePlateState): Rect {
  return {
    x: pl.x - 8,
    y: pl.y - 14,
    w: pl.w + 16,
    h: pl.h + 20,
  };
}

/**
 * Returns true if the given monolith block is currently physically seated on
 * any matching pressure plate active in `activeTimeline`.
 */
export function isBlockOnMatchingPlate(
  block: MovableBlockState,
  plates: ReadonlyArray<PressurePlateState>,
  activeTimeline: Timeline,
): boolean {
  if (!isEntityActiveInTimeline(block.timeline, activeTimeline)) return false;
  for (let i = 0; i < plates.length; i++) {
    const pl = plates[i];
    if (!isEntityActiveInTimeline(pl.timeline, activeTimeline)) continue;
    const sensor = blockPlateSensorRect(pl);
    if (
      rectsOverlap(
        block.x,
        block.y,
        block.w,
        block.h,
        sensor.x,
        sensor.y,
        sensor.w,
        sensor.h,
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Single source of truth shared by BOTH the contextual Interact UI prompt
 * AND `triggerInteract()` (keyboard F, Gamepad LT/RT, Touch tap prompt).
 *
 * A monolith may only be reset if:
 *  1. It is active in the current timeline.
 *  2. It has moved more than `BLOCK_RESET_MIN_OFFSET` px (X or Y) from spawn.
 *  3. It is NOT currently seated on a matching active pressure plate
 *     (preventing accidental silent resets next to an engaged gate plate).
 */
export function canResetBlock(
  block: MovableBlockState,
  plates: ReadonlyArray<PressurePlateState>,
  activeTimeline: Timeline,
): boolean {
  if (!isEntityActiveInTimeline(block.timeline, activeTimeline)) return false;
  const movedFromSpawn =
    Math.abs(block.x - block.ox) > BLOCK_RESET_MIN_OFFSET ||
    Math.abs(block.y - block.oy) > BLOCK_RESET_MIN_OFFSET;
  if (!movedFromSpawn) return false;
  if (isBlockOnMatchingPlate(block, plates, activeTimeline)) return false;
  return true;
}

/**
 * Finds the nearest resettable monolith within interaction range using the
 * shared `canResetBlock` predicate.
 */
export function findInteractableBlock(
  playerCenterX: number,
  playerCenterY: number,
  blocks: ReadonlyArray<MovableBlockState>,
  plates: ReadonlyArray<PressurePlateState>,
  activeTimeline: Timeline,
  radiusBoost = 1.0,
): MovableBlockState | null {
  const maxDist = BLOCK_INTERACT_RADIUS * radiusBoost;
  let best: MovableBlockState | null = null;
  let bestDist = maxDist;
  for (let i = 0; i < blocks.length; i++) {
    const blk = blocks[i];
    if (!canResetBlock(blk, plates, activeTimeline)) continue;
    const dist = Math.hypot(
      blk.x + blk.w / 2 - playerCenterX,
      blk.y + blk.h / 2 - playerCenterY,
    );
    if (dist <= bestDist) {
      bestDist = dist;
      best = blk;
    }
  }
  return best;
}

/**
 * Computes the exact gate collision rectangle matching `drawOrnateGate`.
 * Returns `null` when the gate is open past `GATE_OPEN_COLLISION_THRESHOLD`.
 */
export function getGateCollisionRect(gate: PlatformState): Rect | null {
  if (gate.kind !== 'gate') return null;
  if (gate.openProgress >= GATE_OPEN_COLLISION_THRESHOLD) return null;
  const slideOffset = gate.openProgress * (gate.h - 14);
  return {
    x: gate.x,
    y: gate.y - slideOffset,
    w: gate.w,
    h: gate.h,
  };
}

/**
 * Single source of truth for whether a gate is logically & visually UNSEALED.
 * Strictly matches `getGateCollisionRect(gate) === null` so labels, glow, HUD,
 * and solid collision can NEVER disagree.
 */
export function isGateOpen(gate: PlatformState): boolean {
  if (gate.kind !== 'gate') return true;
  return getGateCollisionRect(gate) === null;
}

/**
 * Returns the maximum `openProgress` value that still leaves clear overhead
 * room (`entityTop - margin`) inside a gate's doorway span so a closing gate
 * never clips or crushes an entity beneath it.
 */
function gateHeadClearanceProgress(gate: PlatformState, entityTopY: number): number {
  const travel = Math.max(1, gate.h - 14);
  const maxBottomY = entityTopY - 4;
  const minOffset = gate.y + gate.h - maxBottomY;
  return Math.max(0, Math.min(1, minOffset / travel));
}

export interface PlateStepResult {
  activeGates: Set<string>;
  newlyActivated: string[];
  newlyDeactivated: string[];
  /** Plates requiring a Rune Monolith where the player is standing alone without a block. */
  playerOnEmptyBlockPlate: string[];
}

/**
 * Evaluates all pressure plates using a finite, consistent hold-plate state machine:
 * - When `pl.requiresBlock` is `true`, ONLY an active matching-timeline Rune Monolith
 *   block (`blockOn`) holds the plate pressed! Player weight alone will NOT press the
 *   plate, open its gate, or add grace time (reported via `playerOnEmptyBlockPlate`).
 * - Otherwise, either the player OR a matching monolith block holds it pressed.
 * - Once unoccupied (block/entity leaves or shifts to an inactive timeline),
 *   `graceTimer` drains smoothly by `dt` (clamped to `<= PLATE_HOLD_RELEASE_GRACE`) and then
 *   cleanly deactivates the plate (`active = false`) so its linked gate closes.
 * - `immediateRelease = true` clears stale grace timers immediately (used on explicit block
 *   reset and checkpoint respawn).
 */
export function stepPressurePlates(
  plates: PlateWithGrace[],
  player: Rect,
  blocks: ReadonlyArray<MovableBlockState>,
  activeTimeline: Timeline,
  dt: number,
  options?: {immediateRelease?: boolean},
): PlateStepResult {
  const safeDt = Math.max(0, dt);
  const immediateRelease = Boolean(options?.immediateRelease);
  const activeGates = new Set<string>();
  const newlyActivated: string[] = [];
  const newlyDeactivated: string[] = [];
  const playerOnEmptyBlockPlate: string[] = [];

  for (let i = 0; i < plates.length; i++) {
    const pl = plates[i];
    const wasActive = pl.active;
    const plActiveNow = isEntityActiveInTimeline(pl.timeline, activeTimeline);

    let playerOn = false;
    let blockOn = false;
    if (plActiveNow) {
      const pSensor = plateSensorRect(pl);
      playerOn = rectsOverlap(
        player.x,
        player.y,
        player.w,
        player.h,
        pSensor.x,
        pSensor.y,
        pSensor.w,
        pSensor.h,
      );
      const bSensor = blockPlateSensorRect(pl);
      for (let j = 0; j < blocks.length; j++) {
        const blk = blocks[j];
        if (!isEntityActiveInTimeline(blk.timeline, activeTimeline)) continue;
        if (
          rectsOverlap(
            blk.x,
            blk.y,
            blk.w,
            blk.h,
            bSensor.x,
            bSensor.y,
            bSensor.w,
            bSensor.h,
          )
        ) {
          blockOn = true;
          break;
        }
      }
    }

    const pressed = pl.requiresBlock ? blockOn : playerOn || blockOn;
    if (pl.requiresBlock && playerOn && !blockOn) {
      playerOnEmptyBlockPlate.push(pl.id);
    }

    if (pressed) {
      pl.active = true;
      pl.graceTimer = PLATE_HOLD_RELEASE_GRACE;
      if (!wasActive) newlyActivated.push(pl.id);
    } else if (immediateRelease) {
      pl.graceTimer = 0;
      pl.active = false;
      if (wasActive) newlyDeactivated.push(pl.id);
    } else {
      // Clamp any stale/corrupted elevated timer strictly to finite grace
      if (!Number.isFinite(pl.graceTimer) || pl.graceTimer > PLATE_HOLD_RELEASE_GRACE) {
        pl.graceTimer = PLATE_HOLD_RELEASE_GRACE;
      }
      if (pl.graceTimer > 0) {
        pl.graceTimer = Math.max(0, pl.graceTimer - safeDt);
        if (pl.graceTimer <= 0) {
          pl.active = false;
          if (wasActive) newlyDeactivated.push(pl.id);
        } else {
          pl.active = true;
        }
      } else {
        pl.active = false;
        if (wasActive) newlyDeactivated.push(pl.id);
      }
    }

    if (pl.active) {
      activeGates.add(pl.targetGateId);
    }
  }

  return {activeGates, newlyActivated, newlyDeactivated, playerOnEmptyBlockPlate};
}

/**
 * Safely advances a gate's open/close progress and prevents crushing, pinning,
 * or clipping the player or a monolith block inside a closing doorway.
 * Returns `true` if the gate just started opening this frame.
 */
export function stepGateState(
  gate: PlatformState,
  shouldOpen: boolean,
  player: EntityBody,
  blocks: ReadonlyArray<MovableBlockState>,
  activeTimeline: Timeline,
  worldWidth: number,
  dt: number,
): boolean {
  if (gate.kind !== 'gate') return false;
  const prevProg = gate.openProgress;
  const rate = shouldOpen ? GATE_OPEN_RATE : GATE_CLOSE_RATE;
  const target = shouldOpen ? 1 : 0;
  let nextProg =
    prevProg + (target - prevProg) * (1 - Math.exp(-rate * Math.max(0, dt)));
  if (Math.abs(target - nextProg) < 0.002) {
    nextProg = target;
  }

  if (!shouldOpen && nextProg < prevProg) {
    const doorwayTop = gate.y;
    const doorwayBot = gate.y + gate.h;
    const slideOffset = nextProg * (gate.h - 14);
    const nextBottom = gate.y + gate.h - slideOffset;

    // 1. Check player overlap with closing gate doorway span
    if (
      rectsOverlap(
        player.x,
        player.y,
        player.w,
        player.h,
        gate.x,
        doorwayTop,
        gate.w,
        doorwayBot - doorwayTop,
      )
    ) {
      // Gently eject the player horizontally toward the nearer doorway side
      const gateCx = gate.x + gate.w / 2;
      const playerCx = player.x + player.w / 2;
      const ejectRight = playerCx >= gateCx;
      const desiredX = ejectRight ? gate.x + gate.w + 2 : gate.x - player.w - 2;
      const maxShift = 420 * Math.max(0.016, dt);
      const dx = desiredX - player.x;
      if (Math.abs(dx) <= maxShift) {
        player.x = desiredX;
      } else {
        player.x += Math.sign(dx) * maxShift;
      }
      player.x = Math.max(8, Math.min(worldWidth - player.w - 8, player.x));

      // Pause gate descent right above head clearance while player is still inside
      if (
        rectsOverlap(
          player.x,
          player.y,
          player.w,
          player.h,
          gate.x,
          doorwayTop,
          gate.w,
          doorwayBot - doorwayTop,
        ) &&
        nextBottom > player.y - 4
      ) {
        const minClear = gateHeadClearanceProgress(gate, player.y);
        nextProg = Math.max(nextProg, Math.min(prevProg, minClear));
      }
    }

    // 2. Prevent crushing a monolith block sitting inside the doorway span
    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i];
      if (!isEntityActiveInTimeline(blk.timeline, activeTimeline)) continue;
      if (
        rectsOverlap(
          blk.x,
          blk.y,
          blk.w,
          blk.h,
          gate.x,
          doorwayTop,
          gate.w,
          doorwayBot - doorwayTop,
        ) &&
        nextBottom > blk.y - 2
      ) {
        const minClear = gateHeadClearanceProgress(gate, blk.y);
        nextProg = Math.max(nextProg, Math.min(prevProg, minClear));
      }
    }
  }

  gate.openProgress = Math.max(0, Math.min(1, nextProg));
  return shouldOpen && prevProg < 0.04 && gate.openProgress >= 0.04;
}

/**
 * Safely resets a monolith block back to its original spawn `(ox, oy)`,
 * zeroes its velocity, nudges the player clear if standing on the spawn spot,
 * and immediately re-evaluates pressure plates (clearing stale grace timers).
 */
export function resetBlockToSpawn(
  block: MovableBlockState,
  player: EntityBody,
  worldWidth: number,
  plates: PlateWithGrace[],
  allBlocks: ReadonlyArray<MovableBlockState>,
  activeTimeline: Timeline,
): PlateStepResult {
  block.x = block.ox;
  block.y = block.oy;
  block.vx = 0;
  block.vy = 0;

  // Prevent trapping the player inside the block's spawn footprint
  if (
    rectsOverlap(
      player.x,
      player.y,
      player.w,
      player.h,
      block.x,
      block.y,
      block.w,
      block.h,
    )
  ) {
    const pushUp = player.y + player.h - block.y;
    const playerCx = player.x + player.w / 2;
    const blockCx = block.x + block.w / 2;
    if (pushUp <= 28) {
      player.y = block.y - player.h;
      if (player.vy > 0) player.vy = 0;
    } else if (playerCx < blockCx) {
      player.x = Math.max(8, block.x - player.w - 2);
    } else {
      player.x = Math.min(worldWidth - player.w - 8, block.x + block.w + 2);
    }
  }

  return stepPressurePlates(plates, player, allBlocks, activeTimeline, 0, {
    immediateRelease: true,
  });
}

/**
 * Reconciles pressure plates and gate progress immediately after checkpoint
 * respawn or mid-level reset so no stale graceTimer or half-open gate remains.
 */
export function reconcilePlatesAndGatesOnRespawn(
  plates: PlateWithGrace[],
  platforms: PlatformState[],
  player: Rect,
  blocks: ReadonlyArray<MovableBlockState>,
  activeTimeline: Timeline,
  poweredPylonGateIds?: ReadonlySet<string>,
): PlateStepResult {
  const res = stepPressurePlates(plates, player, blocks, activeTimeline, 0, {
    immediateRelease: true,
  });
  for (let i = 0; i < platforms.length; i++) {
    const plat = platforms[i];
    if (plat.kind !== 'gate') continue;
    const isPowered =
      res.activeGates.has(plat.id) || Boolean(poweredPylonGateIds?.has(plat.id));
    plat.openProgress = isPowered ? 1 : 0;
  }
  return res;
}

/**
 * Pure per-run enemy/boss kill-score deduplication helper.
 * Awards `points` at most once per unique `enemyId` in `rewardedEnemyIds`.
 */
export function tryAwardEnemyKill(
  rewardedEnemyIds: Set<string>,
  enemyId: string,
  points: number,
): number {
  if (!enemyId || !Number.isFinite(points) || points <= 0) return 0;
  if (rewardedEnemyIds.has(enemyId)) return 0;
  rewardedEnemyIds.add(enemyId);
  return points;
}

/**
 * Computes the score to retain when the player dies:
 * - Before lighting any checkpoint (`hasLitCheckpoint === false`), all enemies respawn
 *   at full HP on retry, so score reverts to `checkpointScore` (level entry score plus
 *   any permanently persisted Relic/Lore rewards) to prevent kill-score farming.
 * - After lighting a checkpoint (`hasLitCheckpoint === true`), defeated enemies remain
 *   dead and `rewardedEnemyIds` keeps them deduplicated, so `currentScore` is retained.
 */
export function computeScoreOnDeath(
  currentScore: number,
  checkpointScore: number,
  hasLitCheckpoint: boolean,
): number {
  const safeCurrent = Number.isFinite(currentScore) ? Math.max(0, currentScore) : 0;
  const safeCheckpoint = Number.isFinite(checkpointScore) ? Math.max(0, checkpointScore) : 0;
  return hasLitCheckpoint ? safeCurrent : safeCheckpoint;
}

// ─── ANCIENT SUN RELIC TRANSIENT REALM UTILITY (zero carryover across realms) ─────────

/** Immediate energy restored alongside +1 HP when an injured player collects a Relic. */
export const RELIC_HEAL_ENERGY = 35;

/** Fixed duration (seconds) of Aether Surge triggered when collecting a Relic at full HP + Ward. */
export const RELIC_SURGE_DURATION = 10.0;

/** Extra passive Aether energy regeneration per second while Aether Surge is active. */
export const RELIC_SURGE_ENERGY_REGEN_BONUS = 12;

/** Cooldown multiplier applied to Dash & Aether Pulse while Aether Surge is active (-25%). */
export const RELIC_SURGE_CD_MULT = 0.75;

export interface RelicBuffState {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  aetherWard: boolean;
  aetherSurgeTimer: number;
  wardFlashTimer?: number;
}

export interface RelicPickupResult {
  kind: 'heal' | 'ward' | 'surge';
  hpRestored: number;
  energyRestored: number;
  shortLabel: string;
  toastText: string;
}

/**
 * Pure, deterministic Ancient Sun Relic pickup priority machine (realm-only utility):
 * 1. Priority 1 (hurt: `hp < maxHp`): +1 HP AND +35 Aether Energy.
 * 2. Priority 2 (full HP, no Ward): grant 1-use temporary Aether Ward (absorbs next non-pit hit).
 * 3. Priority 3 (full HP + Ward active): trigger Aether Surge (10s: +12/s regen & -25% Dash/Pulse cd) + top up energy.
 */
export function applyRelicPickup(state: RelicBuffState): RelicPickupResult {
  const maxHp = Math.max(1, Number.isFinite(state.maxHp) ? state.maxHp : 5);
  const maxEnergy = Math.max(1, Number.isFinite(state.maxEnergy) ? state.maxEnergy : 100);
  const curHp = Math.max(0, Math.min(maxHp, Number.isFinite(state.hp) ? state.hp : 0));
  const curEnergy = Math.max(0, Math.min(maxEnergy, Number.isFinite(state.energy) ? state.energy : 0));

  if (curHp < maxHp) {
    state.hp = Math.min(maxHp, curHp + 1);
    const nextEnergy = Math.min(maxEnergy, curEnergy + RELIC_HEAL_ENERGY);
    const energyRestored = Math.max(0, Math.round(nextEnergy - curEnergy));
    state.energy = nextEnergy;
    return {
      kind: 'heal',
      hpRestored: state.hp - curHp,
      energyRestored,
      shortLabel: `+1 HP · +${RELIC_HEAL_ENERGY} EN`,
      toastText: `Restored +1 HP and +${RELIC_HEAL_ENERGY} Aether Energy.`,
    };
  }

  if (!state.aetherWard) {
    state.aetherWard = true;
    return {
      kind: 'ward',
      hpRestored: 0,
      energyRestored: 0,
      shortLabel: 'AETHER WARD',
      toastText: 'Temporary Ward granted: absorbs the next hit this realm.',
    };
  }

  const prevEnergy = curEnergy;
  state.energy = maxEnergy;
  state.aetherSurgeTimer = RELIC_SURGE_DURATION;
  return {
    kind: 'surge',
    hpRestored: 0,
    energyRestored: Math.max(0, Math.round(maxEnergy - prevEnergy)),
    shortLabel: `AETHER SURGE · ${RELIC_SURGE_DURATION.toFixed(0)}s`,
    toastText: `Aether Surge (${RELIC_SURGE_DURATION.toFixed(0)}s): energy full, +${RELIC_SURGE_ENERGY_REGEN_BONUS}/s regen, -25% Dash/Pulse cd.`,
  };
}

/**
 * Attempts to absorb an incoming damaging hit using the temporary Aether Ward.
 * Bottomless pit falls NEVER get absorbed by Ward (players still reset cleanly).
 */
export function consumeAetherWard(
  state: Pick<RelicBuffState, 'aetherWard'>,
  options?: {isBottomlessPit?: boolean},
): boolean {
  if (options?.isBottomlessPit) return false;
  if (!state.aetherWard) return false;
  state.aetherWard = false;
  return true;
}

/**
 * Clears all transient relic buffs cleanly on realm completion, level switch,
 * retry/restart, quit to menu, or respawn on death (zero cross-realm carryover).
 */
export function resetTransientRealmBuffs(
  state: Pick<RelicBuffState, 'aetherWard' | 'aetherSurgeTimer' | 'wardFlashTimer'>,
): void {
  state.aetherWard = false;
  state.aetherSurgeTimer = 0;
  if ('wardFlashTimer' in state) {
    state.wardFlashTimer = 0;
  }
}

// ─── SOVEREIGN OF FRACTURES COMBAT FAIRNESS HELPERS ───────────────────────────

/** Gentle Sovereign hover bob amplitude (px) keeping standing Aether Pulse squarely in hitbox. */
export const SOVEREIGN_HOVER_AMPLITUDE = 16;

/** Horizontal safe margin inside Sovereign's arena so cleave lunges never pin into hz_e2 / hz_e3. */
export const SOVEREIGN_SAFE_LEFT_MARGIN = 260;
export const SOVEREIGN_SAFE_RIGHT_MARGIN = 220;

export interface BossContactCheckInput {
  hp: number;
  active: boolean;
  defeated: boolean;
  state: 'idle' | 'telegraph' | 'attack' | 'cast' | 'recover' | 'hurt';
  wardShatteredTimer?: number;
}

/**
 * True during any genuine punish / recovery window (`hurt`, `recover`, or
 * `wardShatteredTimer > 0`), matching the green HUD badge & calm stun aura.
 */
export function isBossVulnerableWindow(
  boss: Pick<BossContactCheckInput, 'state' | 'wardShatteredTimer'>,
): boolean {
  return (
    boss.state === 'hurt' ||
    boss.state === 'recover' ||
    (boss.wardShatteredTimer ?? 0) > 0
  );
}

/**
 * Single source of truth for whether touching a boss body hurts the player.
 * Body contact damage is suppressed throughout the entire `hurt` / `recover` /
 * `wardShattered` window so jumping in to counterattack on `VULNERABLE` is safe.
 */
export function isBossBodyContactHazardActive(
  boss: BossContactCheckInput,
): boolean {
  if (!boss.active || boss.defeated || boss.hp <= 0) return false;
  return !isBossVulnerableWindow(boss);
}

/**
 * Clamps Sovereign's lunge/recovery X position inside the safe center dueling zone
 * so it never pins players against the outer arena walls or edge spike patches.
 */
export function clampSovereignArenaX(
  x: number,
  bossWidth: number,
  arenaMinX: number,
  arenaMaxX: number,
): number {
  const minX = Math.min(
    arenaMaxX - bossWidth,
    arenaMinX + SOVEREIGN_SAFE_LEFT_MARGIN,
  );
  const maxX = Math.max(
    minX,
    arenaMaxX - bossWidth - SOVEREIGN_SAFE_RIGHT_MARGIN,
  );
  return Math.max(minX, Math.min(maxX, x));
}
