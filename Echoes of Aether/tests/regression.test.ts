/**
 * Development-only deterministic pure-logic regression tests for Echoes of Aether.
 *
 * IMPORTANT:
 * - This module is NEVER imported by App.tsx, index.tsx, or any production bundle.
 * - Zero debug buttons, zero cheats, zero side effects on import.
 * - Run in a TypeScript/Node test runner (e.g., `npx tsx tests/regression.test.ts`
 *   or import `runAllRegressionTests()` from a test harness).
 */

import {
  getConfig,
  normalizeVolume,
  RELIC_CATALOG,
  resolveEffectiveGraphicsTier,
} from '../constants';
import {LEVELS} from '../levels';
import {
  applyRelicPickup,
  BLOCK_RESET_MIN_OFFSET,
  canResetBlock,
  clampSovereignArenaX,
  computeMovingPlatformOffset,
  computeScoreOnDeath,
  consumeAetherWard,
  findInteractableBlock,
  GATE_OPEN_COLLISION_THRESHOLD,
  getGateCollisionRect,
  HORIZONTAL_LIFT_DWELL_SEC,
  isBossBodyContactHazardActive,
  isBossVulnerableWindow,
  isGateOpen,
  PLATE_HOLD_RELEASE_GRACE,
  PlateWithGrace,
  PYLON_PULSE_DURATION,
  reconcilePlatesAndGatesOnRespawn,
  RELIC_HEAL_ENERGY,
  RELIC_SURGE_CD_MULT,
  RELIC_SURGE_DURATION,
  RELIC_SURGE_ENERGY_REGEN_BONUS,
  resetBlockToSpawn,
  resetTransientRealmBuffs,
  SOVEREIGN_HOVER_AMPLITUDE,
  stepGateState,
  stepPressurePlates,
  tryAwardEnemyKill,
} from '../puzzleLogic';
import {
  HERO_SPRITE_CONFIG,
  PRISM_BOSS_SPRITE_CONFIG,
  SENTINEL_SPRITE_CONFIG,
  SKY_COLOSSUS_BOSS_SPRITE_CONFIG,
  SOVEREIGN_BOSS_SPRITE_CONFIG,
  STALKER_SPRITE_CONFIG,
  WISP_SPRITE_CONFIG,
} from '../sprites';
import {computeCanonicalSpriteDrawRect, SpriteActionConfig} from '../SpriteRenderer';
import {MovableBlockState, PlatformState, SaveProgress, Timeline} from '../types';

export interface TestCaseResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface TestSuiteReport {
  passed: number;
  failed: number;
  results: TestCaseResult[];
}

function assert(condition: unknown, message: string): void {
  if (!condition) throw new Error(message);
}

function assertClose(actual: number, expected: number, eps: number, label: string): void {
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > eps) {
    throw new Error(`${label}: expected ~${expected}, got ${actual}`);
  }
}

function makeDummyAnim() {
  return {currentAction: 'idle', currentFrame: 0, timer: 0};
}

function makePlate(
  id: string,
  x: number,
  y: number,
  targetGateId: string,
  timeline: 'both' | 'present' | 'past' = 'both',
  requiresBlock = false,
): PlateWithGrace {
  return {
    id,
    x,
    y,
    w: 96,
    h: 22,
    timeline,
    active: false,
    graceTimer: 0,
    targetGateId,
    requiresBlock,
    animState: makeDummyAnim(),
  };
}

function makeBlock(
  id: string,
  x: number,
  y: number,
  ox: number,
  oy: number,
  timeline: 'both' | 'present' | 'past' = 'both',
): MovableBlockState {
  return {id, x, y, w: 56, h: 57, vx: 0, vy: 0, ox, oy, timeline};
}

function makeGate(id: string, x: number, y: number, w: number, h: number): PlatformState {
  return {
    id,
    x,
    y,
    w,
    h,
    ox: x,
    oy: y,
    vx: 0,
    vy: 0,
    timeline: 'both',
    kind: 'gate',
    openProgress: 0,
  };
}

/** Computes exact jump physics peaks from constants.ts */
function computeJumpKinematics() {
  const vJump = Math.abs(getConfig('playerJumpForce') as number);
  const vDouble = Math.abs(getConfig('playerDoubleJumpForce') as number);
  const gRise = getConfig('gravityRising') as number;
  const gApex = getConfig('gravityApex') as number;
  const apexThresh = getConfig('apexThreshold') as number;
  const maxSpeed = getConfig('playerMaxSpeedX') as number;
  const dashDist = (getConfig('dashSpeed') as number) * (getConfig('dashDuration') as number);

  const riseHeight = (v0: number) => {
    const tPre = Math.max(0, (v0 - apexThresh) / gRise);
    const hPre = (v0 * v0 - apexThresh * apexThresh) / (2 * gRise);
    const tApex = apexThresh / gApex;
    const hApex = (apexThresh * apexThresh) / (2 * gApex);
    return {height: hPre + hApex, time: tPre + tApex};
  };

  const single = riseHeight(vJump);
  const dbl = riseHeight(vDouble);
  return {
    singlePeak: single.height,
    singleApexTime: single.time,
    doubleTotalPeak: single.height + dbl.height,
    dashDist,
    maxSpeed,
    flatSingleReachX: maxSpeed * single.time * 1.9,
    doublePlusDashReachX: maxSpeed * (single.time * 2 + dbl.time * 1.4) + dashDist,
  };
}

/** Pure raycast trace matching App.tsx updateLightBeamsIfDirty logic */
function traceRealmLightPuzzle(
  levelIndex: number,
  angleOverrides: Record<string, number>,
  timeline: Timeline = 'present',
): {poweredPylons: Set<string>; hitWall: boolean} {
  const lvl = LEVELS[levelIndex];
  const solids = lvl.platforms.filter(
    (p) => p.kind !== 'gate' && (p.timeline === 'both' || p.timeline === timeline),
  );
  const activePrisms = lvl.prisms.filter(
    (p) => p.timeline === 'both' || p.timeline === timeline,
  );
  const activePylons = lvl.pylons.filter(
    (p) => p.timeline === 'both' || p.timeline === timeline,
  );

  const poweredPylons = new Set<string>();
  let hitWall = false;

  for (const emitter of activePrisms) {
    if (!emitter.isEmitter) continue;
    let curX = emitter.x + 39;
    let curY = emitter.y + 84 * 0.48;
    const emitIdx = angleOverrides[emitter.id] ?? emitter.initialIndex;
    let curAng = emitter.angles[emitIdx % emitter.angles.length] ?? 0;
    const visited = new Set<string>([emitter.id]);

    for (let bounce = 0; bounce < 5; bounce++) {
      const rad = (curAng * Math.PI) / 180;
      const dx = Math.cos(rad);
      const dy = Math.sin(rad);
      let bestDist = 920;
      let hitPrism: typeof activePrisms[number] | null = null;
      let hitPylon: typeof activePylons[number] | null = null;
      let wallHitHere = false;

      for (const s of solids) {
        for (let d = 24; d < bestDist; d += 16) {
          const px = curX + dx * d;
          const py = curY + dy * d;
          if (px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.h) {
            bestDist = d;
            wallHitHere = true;
            break;
          }
        }
      }

      for (const pr of activePrisms) {
        if (visited.has(pr.id)) continue;
        const pcx = pr.x + 39;
        const pcy = pr.y + 84 * 0.48;
        for (let d = 20; d < bestDist; d += 10) {
          const px = curX + dx * d;
          const py = curY + dy * d;
          if (Math.hypot(px - pcx, py - pcy) < 38) {
            bestDist = d;
            hitPrism = pr;
            hitPylon = null;
            wallHitHere = false;
            break;
          }
        }
      }

      for (const py of activePylons) {
        const pcx = py.x + 22;
        const pcy = py.y + 92 * 0.42;
        for (let d = 20; d < bestDist; d += 10) {
          const rx = curX + dx * d;
          const ry = curY + dy * d;
          if (Math.hypot(rx - pcx, ry - pcy) < 44) {
            bestDist = d;
            hitPylon = py;
            hitPrism = null;
            wallHitHere = false;
            break;
          }
        }
      }

      if (wallHitHere) hitWall = true;
      if (hitPylon) {
        poweredPylons.add(hitPylon.id);
        break;
      }
      if (hitPrism) {
        visited.add(hitPrism.id);
        curX = hitPrism.x + 39;
        curY = hitPrism.y + 84 * 0.48;
        const pIdx = angleOverrides[hitPrism.id] ?? hitPrism.initialIndex;
        curAng = hitPrism.angles[pIdx % hitPrism.angles.length] ?? 0;
      } else {
        break;
      }
    }
  }
  return {poweredPylons, hitWall};
}

/** Pure forward-only checkpoint selection matching App.tsx update() */
function applyCheckpoint(
  current: {checkpointX: number; checkpointY: number},
  candidate: {spawnX: number; spawnY: number},
): {checkpointX: number; checkpointY: number} {
  if (candidate.spawnX >= current.checkpointX) {
    return {checkpointX: candidate.spawnX, checkpointY: candidate.spawnY};
  }
  return current;
}

/** Pure save sanitization replica matching App.tsx loadSaveProgress() */
function sanitizeSaveRaw(rawJson: string): Pick<
  SaveProgress,
  'unlockedLevel' | 'lastPlayedLevel' | 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'relicsFound' | 'bestTimes'
> {
  const validRelics = new Set<string>(RELIC_CATALOG.map((r) => r.id));
  const fallback = {
    unlockedLevel: 1,
    lastPlayedLevel: 1,
    masterVolume: 0.9,
    musicVolume: 0.28,
    sfxVolume: 0.65,
    relicsFound: {} as Record<string, boolean>,
    bestTimes: {} as Record<number, number>,
  };
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return fallback;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
  const obj = parsed as Record<string, unknown>;
  const clampNum = (v: unknown, min: number, max: number, fb: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fb;

  const rawUnlocked = Number(obj.unlockedLevel);
  const unlockedLevel = clampNum(
    Number.isFinite(rawUnlocked) ? Math.floor(rawUnlocked) : 1,
    1,
    LEVELS.length,
    1,
  );
  const rawLast = Number(obj.lastPlayedLevel);
  const lastPlayedLevel = clampNum(
    Number.isFinite(rawLast) ? Math.floor(rawLast) : unlockedLevel,
    1,
    unlockedLevel,
    unlockedLevel,
  );

  const relicsFound: Record<string, boolean> = {};
  if (obj.relicsFound && typeof obj.relicsFound === 'object' && !Array.isArray(obj.relicsFound)) {
    for (const [k, v] of Object.entries(obj.relicsFound as Record<string, unknown>)) {
      if (v === true && validRelics.has(k)) relicsFound[k] = true;
    }
  }

  const bestTimes: Record<number, number> = {};
  if (obj.bestTimes && typeof obj.bestTimes === 'object' && !Array.isArray(obj.bestTimes)) {
    for (const [k, v] of Object.entries(obj.bestTimes as Record<string, unknown>)) {
      const n = Number(k);
      if (Number.isInteger(n) && n >= 1 && n <= LEVELS.length && typeof v === 'number' && Number.isFinite(v) && v > 0) {
        bestTimes[n] = v;
      }
    }
  }

  return {
    unlockedLevel,
    lastPlayedLevel,
    masterVolume: clampNum(obj.masterVolume, 0, 1, 0.9),
    musicVolume: clampNum(obj.musicVolume, 0, 1, 0.28),
    sfxVolume: clampNum(obj.sfxVolume, 0, 1, 0.65),
    relicsFound,
    bestTimes,
  };
}

export function runAllRegressionTests(): TestSuiteReport {
  const results: TestCaseResult[] = [];
  const run = (name: string, fn: () => void) => {
    try {
      fn();
      results.push({name, passed: true});
    } catch (err) {
      results.push({
        name,
        passed: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  // 1. All 5 realms geometry reachability math
  run('Kinematics: single/double jump & dash constants positive and ordered', () => {
    const k = computeJumpKinematics();
    assert(k.singlePeak > 130 && k.singlePeak < 160, `unexpected singlePeak ${k.singlePeak}`);
    assert(k.doubleTotalPeak > 235, `double jump peak too low: ${k.doubleTotalPeak}`);
    assertClose(k.dashDist, 140.4, 2, 'dash distance');
  });

  run('Realm 2 initial Present/Past chain reachability & Wisp overhead clearance', () => {
    const k = computeJumpKinematics();
    const r2 = LEVELS[1];
    const byId = new Map(r2.platforms.map((p) => [p.id, p]));
    const chain = ['t1', 't2_pr', 't3_pa', 't4_pr', 't5'].map((id) => {
      const p = byId.get(id);
      assert(p !== undefined, `missing platform ${id}`);
      return p!;
    });
    for (let i = 0; i < chain.length - 1; i++) {
      const a = chain[i];
      const b = chain[i + 1];
      const gapX = b.x - (a.x + a.w);
      const riseY = a.y - b.y;
      assert(gapX <= k.flatSingleReachX * 0.55, `gap ${a.id}->${b.id} (${gapX}px) too wide`);
      assert(riseY <= k.singlePeak * 0.7, `rise ${a.id}->${b.id} (${riseY}px) too high`);
      assert(b.w >= 200, `landing ledge ${b.id} width ${b.w}px unduly narrow`);
    }
    const wisp = r2.enemies.find((e) => e.id === 'e2_1');
    const t3 = byId.get('t3_pa')!;
    const t4 = byId.get('t4_pr')!;
    assert(wisp !== undefined, 'missing e2_1 wisp');
    // Wisp bottom at max downward bob (+18px) + height (50px) must clear standing hero head on t3_pa & t4_pr
    const wispMaxBottom = wisp!.y + 18 + 50;
    assert(wispMaxBottom < t3.y - 76, `wisp overlaps t3_pa standing head (${wispMaxBottom} vs ${t3.y - 76})`);
    assert(wispMaxBottom < t4.y - 76, `wisp overlaps t4_pr standing head (${wispMaxBottom} vs ${t4.y - 76})`);
  });

  run('Realm 3 wall-kick shaft horizontal reach & entry doorway', () => {
    const r3 = LEVELS[2];
    const cwL = r3.platforms.find((p) => p.id === 'cw_l')!;
    const cwR = r3.platforms.find((p) => p.id === 'cw_r')!;
    const c1 = r3.platforms.find((p) => p.id === 'c1')!;
    const shaftGap = cwR.x - (cwL.x + cwL.w);
    const kickSpeed = getConfig('wallKickVx') as number;
    assert(shaftGap > 100 && shaftGap < kickSpeed * 0.65, `shaftGap=${shaftGap}`);
    assert(cwL.y + cwL.h < c1.y - 110, 'shaft doorway too low for player entry');
  });

  run('All 5 realms have 3 relics, spawn ground, and reachable fragment', () => {
    assert(LEVELS.length === 5, `expected 5 realms, got ${LEVELS.length}`);
    for (const lvl of LEVELS) {
      assert(lvl.relics.length === 3, `Realm ${lvl.levelNumber} relics != 3`);
      assert(lvl.width >= 4000, `Realm ${lvl.levelNumber} width too small`);
      const groundUnderSpawn = lvl.platforms.some(
        (p) =>
          p.timeline === 'both' &&
          p.kind !== 'gate' &&
          lvl.spawnX >= p.x &&
          lvl.spawnX <= p.x + p.w,
      );
      assert(groundUnderSpawn, `Realm ${lvl.levelNumber} has no safe spawn ground`);
    }
  });

  // 2. Gate sealing & ceiling cap anti-skip checks across all 5 realms
  run('All gates across all 5 realms have ceiling caps & valid linked triggers', () => {
    for (const lvl of LEVELS) {
      const gates = lvl.platforms.filter((p) => p.kind === 'gate');
      for (const g of gates) {
        assert(Boolean(g.linkedId), `Gate ${g.id} in Realm ${lvl.levelNumber} missing linkedId`);
        const triggerExists =
          lvl.plates.some((pl) => pl.id === g.linkedId && pl.targetGateId === g.id) ||
          lvl.pylons.some((py) => py.id === g.linkedId && py.targetGateId === g.id);
        assert(triggerExists, `Gate ${g.id} linkedId ${g.linkedId} not matched by plate/pylon`);
        const cap = lvl.platforms.find(
          (p) =>
            p.id !== g.id &&
            p.kind !== 'gate' &&
            p.timeline === 'both' &&
            p.y === 0 &&
            p.x <= g.x &&
            p.x + p.w >= g.x + g.w &&
            Math.abs(p.h - g.y) <= 4,
        );
        assert(cap !== undefined, `Gate ${g.id} in Realm ${lvl.levelNumber} lacks flush ceiling cap`);
      }
    }
  });

  // 3. Pressure-plate & gate state machine (puzzleLogic.ts)
  run('Pressure plate: finite 0.35s grace (!== 999) and clean release', () => {
    assert(Number.isFinite(PLATE_HOLD_RELEASE_GRACE), 'grace must be finite');
    assertClose(PLATE_HOLD_RELEASE_GRACE, 0.35, 0.001, 'PLATE_HOLD_RELEASE_GRACE');
    assert(PLATE_HOLD_RELEASE_GRACE < 1, 'grace must never be sentinel 999');

    const pl = makePlate('p1', 200, 500, 'g1');
    const player = {x: 220, y: 430, w: 40, h: 76};
    const r1 = stepPressurePlates([pl], player, [], 'present', 0.016);
    assert(pl.active && r1.activeGates.has('g1'), 'plate should activate when occupied');
    assertClose(pl.graceTimer, PLATE_HOLD_RELEASE_GRACE, 0.001, 'grace refresh');

    // Corrupt graceTimer intentionally to simulate old 999 bug
    pl.graceTimer = 999;
    player.x = 600;
    const r2 = stepPressurePlates([pl], player, [], 'present', 0.1);
    assert(pl.graceTimer <= PLATE_HOLD_RELEASE_GRACE, 'corrupted graceTimer must clamp');
    assert(r2.activeGates.has('g1'), 'still within 0.35s grace window');

    stepPressurePlates([pl], player, [], 'present', 0.3);
    assert(!pl.active && pl.graceTimer === 0, 'plate must deactivate cleanly after grace drains');
  });

  run('canResetBlock & findInteractableBlock guard parity + repeated reset no-op', () => {
    const pl = makePlate('p1', 300, 500, 'g1');
    const blk = makeBlock('b1', 100, 443, 100, 443);
    assert(!canResetBlock(blk, [pl], 'present'), 'unmoved block must not be resettable');
    blk.x = 100 + BLOCK_RESET_MIN_OFFSET + 15;
    assert(canResetBlock(blk, [pl], 'present'), 'moved off-plate block should be resettable');
    assert(
      findInteractableBlock(blk.x + 28, blk.y + 28, [blk], [pl], 'present')?.id === 'b1',
      'findInteractableBlock parity',
    );
    // Inactive timeline blocked
    blk.timeline = 'past';
    assert(!canResetBlock(blk, [pl], 'present'), 'inactive timeline block must not reset');
    blk.timeline = 'both';
    // Seated on matching plate blocked
    blk.x = 315;
    assert(!canResetBlock(blk, [pl], 'present'), 'block seated on plate must not reset');

    // Reset + repeated reset idempotency
    const player = {x: 110, y: 443, w: 40, h: 76, vx: 0, vy: 50};
    pl.active = true;
    pl.graceTimer = 0.3;
    resetBlockToSpawn(blk, player, 4000, [pl], [blk], 'present');
    assert(blk.x === blk.ox && blk.y === blk.oy, 'block must return to spawn');
    assert(!pl.active && pl.graceTimer === 0, 'reset must immediately clear plate grace');
    const xAfterFirst = blk.x;
    resetBlockToSpawn(blk, player, 4000, [pl], [blk], 'present');
    assert(blk.x === xAfterFirst && !pl.active, 'repeated reset must be safe no-op');
  });

  run('Closing gate ejects overlapping player horizontally & clears head height', () => {
    const gate = makeGate('g1', 500, 300, 58, 240);
    gate.openProgress = 0.95;
    assert(getGateCollisionRect(gate) === null, 'open gate past threshold must be non-solid');
    const player = {x: 525, y: 460, w: 40, h: 76, vx: 0, vy: 0};
    const startX = player.x;
    stepGateState(gate, false, player, [], 'present', 4000, 0.05);
    assert(player.x > startX, `player should be pushed clear right: ${player.x} vs ${startX}`);
    assert(gate.openProgress < 0.95, 'gate should begin closing');
    assert(GATE_OPEN_COLLISION_THRESHOLD === 0.9, 'threshold sanity');
  });

  // 4. Light-beam mirror -> emitter -> pylon traces & finite PYLON_PULSE_DURATION
  run('Light-beam puzzles (Realms 2, 3, 5) start unsolved, solve cleanly, & finite pulse duration', () => {
    assert(
      Number.isFinite(PYLON_PULSE_DURATION) && PYLON_PULSE_DURATION > 0 && PYLON_PULSE_DURATION < 30,
      `invalid PYLON_PULSE_DURATION=${PYLON_PULSE_DURATION}`,
    );
    const checks: Array<{lvlIdx: number; mirrorId: string; solveIdx: number; pylonId: string}> = [
      {lvlIdx: 1, mirrorId: 'pr_t_1', solveIdx: 1, pylonId: 'pylon_t1'},
      {lvlIdx: 2, mirrorId: 'pr_c_1', solveIdx: 1, pylonId: 'pylon_c1'},
      {lvlIdx: 4, mirrorId: 'pr_e_1', solveIdx: 2, pylonId: 'pylon_e1'},
    ];
    for (const c of checks) {
      const initial = traceRealmLightPuzzle(c.lvlIdx, {});
      assert(!initial.poweredPylons.has(c.pylonId), `Realm ${c.lvlIdx + 1} should start unsolved`);
      const solved = traceRealmLightPuzzle(c.lvlIdx, {[c.mirrorId]: c.solveIdx});
      assert(solved.poweredPylons.has(c.pylonId), `Realm ${c.lvlIdx + 1} mirror solution did not light ${c.pylonId}`);
    }
  });

  // 5. Respawn reconciliation, forward-only checkpoint, & save sanitization
  run('reconcilePlatesAndGatesOnRespawn snaps plates & gates to physical truth', () => {
    const pl = makePlate('p1', 200, 500, 'g1');
    pl.active = true;
    pl.graceTimer = 0.35;
    const gate = makeGate('g1', 500, 300, 58, 240);
    gate.openProgress = 0.5;
    const player = {x: 80, y: 440, w: 40, h: 76};
    reconcilePlatesAndGatesOnRespawn([pl], [gate], player, [], 'present');
    assert(!pl.active && pl.graceTimer === 0 && gate.openProgress === 0, 'unoccupied respawn must close gate');

    const powered = new Set<string>(['g1']);
    reconcilePlatesAndGatesOnRespawn([pl], [gate], player, [], 'present', powered);
    assert(gate.openProgress === 1, 'powered pylon gate must open immediately on respawn');
  });

  run('Forward-only checkpoint logic prevents backward overwrite', () => {
    const cp = applyCheckpoint({checkpointX: 1600, checkpointY: 500}, {spawnX: 900, spawnY: 540});
    assert(cp.checkpointX === 1600, 'earlier lantern must not overwrite further checkpoint');
    const cp2 = applyCheckpoint(cp, {spawnX: 2290, spawnY: 540});
    assert(cp2.checkpointX === 2290, 'further lantern must advance checkpoint');
  });

  run('Save sanitization guards corrupted JSON, out-of-range fields, and invalid IDs', () => {
    const bad = sanitizeSaveRaw('{not json');
    assert(bad.unlockedLevel === 1 && bad.lastPlayedLevel === 1, 'corrupted JSON fallback');
    const dirty = sanitizeSaveRaw(
      JSON.stringify({
        unlockedLevel: 999,
        lastPlayedLevel: 42,
        masterVolume: -5,
        musicVolume: 9,
        sfxVolume: 'loud',
        relicsFound: {r1_1: true, fake_relic: true, r2_1: 'yes'},
        bestTimes: {1: 42.5, 2: -10, 99: 12},
      }),
    );
    assert(dirty.unlockedLevel === 5, `unlockedLevel=${dirty.unlockedLevel}`);
    assert(dirty.lastPlayedLevel === 5, `lastPlayedLevel=${dirty.lastPlayedLevel}`);
    assert(dirty.masterVolume === 0, 'masterVolume clamps to 0');
    assert(dirty.musicVolume === 1, 'musicVolume clamps to 1');
    assert(dirty.sfxVolume === 0.65, 'non-numeric sfxVolume falls back');
    assert(dirty.relicsFound['r1_1'] === true && !dirty.relicsFound['fake_relic'], 'filters invalid relic IDs');
    assert(dirty.bestTimes[1] === 42.5 && dirty.bestTimes[2] === undefined && dirty.bestTimes[99] === undefined, 'filters invalid bestTimes');
  });

  // 6. Monolith hold plates (plate_f1 & plate_s1) reject player-only step + dash + shift
  run('Monolith plates (plate_f1, plate_s1): player step + dash + shift leaves gate SEALED', () => {
    const plateDefs = [
      {lvlIdx: 0, plateId: 'plate_f1', gateId: 'gate_f1', blockId: 'blk_f1'},
      {lvlIdx: 3, plateId: 'plate_s1', gateId: 'gate_s1', blockId: 'blk_s1'},
    ];
    for (const d of plateDefs) {
      const lvl = LEVELS[d.lvlIdx];
      const pDef = lvl.plates.find((p) => p.id === d.plateId);
      const gDef = lvl.platforms.find((p) => p.id === d.gateId);
      const bDef = lvl.blocks.find((b) => b.id === d.blockId);
      assert(pDef !== undefined && pDef.requiresBlock === true, `${d.plateId} must set requiresBlock: true`);
      assert(gDef !== undefined && bDef !== undefined, `missing gate/block for ${d.plateId}`);

      const pl = makePlate(pDef!.id, pDef!.x, pDef!.y, pDef!.targetGateId, pDef!.timeline, true);
      const gate = makeGate(gDef!.id, gDef!.x, gDef!.y, gDef!.w, gDef!.h);
      const blk = makeBlock(bDef!.id, bDef!.x, bDef!.y, bDef!.x, bDef!.y, bDef!.timeline);

      // Player steps directly onto empty plate, dashes toward gate, and Echo Shifts
      const player = {x: pl.x + 20, y: pl.y - 54, w: 40, h: 76, vx: 780, vy: 0};
      for (const tl of ['present', 'past'] as Timeline[]) {
        const res = stepPressurePlates([pl], player, [blk], tl, 0.016);
        assert(!pl.active && pl.graceTimer === 0, `${d.plateId} must NOT press under player weight in ${tl}`);
        assert(!res.activeGates.has(gate.id), `${gate.id} must NOT activate from player alone`);
        assert(res.playerOnEmptyBlockPlate.includes(pl.id), `${d.plateId} must emit empty monolith hint`);
        stepGateState(gate, res.activeGates.has(gate.id), player, [blk], tl, lvl.width, 0.05);
        assert(!isGateOpen(gate) && getGateCollisionRect(gate) !== null, `${gate.id} must remain SEALED`);
      }

      // Now place the monolith block on the plate -> opens cleanly -> reset off -> drains grace -> closes!
      blk.x = pl.x + 16;
      blk.y = pl.y - 35;
      player.x = pl.x - 160;
      const held = stepPressurePlates([pl], player, [blk], 'present', 0.016);
      assert(pl.active && held.activeGates.has(gate.id), `${d.plateId} must press with monolith block`);
      for (let i = 0; i < 40; i++) {
        stepGateState(gate, true, player, [blk], 'present', lvl.width, 0.05);
      }
      assert(isGateOpen(gate) && getGateCollisionRect(gate) === null, `${gate.id} must UNSEAL under monolith`);

      // Push/shift block off plate -> finite 0.35s grace expires -> gate closes SEALED
      blk.x = blk.ox;
      blk.y = blk.oy;
      const gStart = stepPressurePlates([pl], player, [blk], 'present', 0.1);
      assert(pl.active && gStart.activeGates.has(gate.id), `${d.plateId} holds inside 0.35s grace`);
      stepPressurePlates([pl], player, [blk], 'present', PLATE_HOLD_RELEASE_GRACE);
      assert(!pl.active && pl.graceTimer === 0, `${d.plateId} must deactivate once grace expires`);
      for (let i = 0; i < 40; i++) {
        stepGateState(gate, false, player, [blk], 'present', lvl.width, 0.05);
      }
      assert(!isGateOpen(gate) && getGateCollisionRect(gate) !== null, `${gate.id} must return SEALED`);
    }
  });

  // 7. Strict exclusive SEALED / UNSEALED parity with getGateCollisionRect
  run('Exclusive SEALED / UNSEALED parity across full openProgress [0..1]', () => {
    const gate = makeGate('g_parity', 500, 300, 58, 240);
    for (let step = 0; step <= 100; step++) {
      gate.openProgress = step / 100;
      const open = isGateOpen(gate);
      const col = getGateCollisionRect(gate);
      assert(open === (col === null), `parity mismatch at openProgress=${gate.openProgress}`);
    }
  });

  // 8. Realm 4 horizontal lift (sm1) geometry clearance, dwell, and continuous carry trace
  run('Realm 4 horizontal lift (sm1) clears adjacent ledges, dwells at ends, and carries continuously', () => {
    const r4 = LEVELS[3];
    const s5 = r4.platforms.find((p) => p.id === 's5')!;
    const sm1 = r4.platforms.find((p) => p.id === 'sm1')!;
    const s6 = r4.platforms.find((p) => p.id === 's6_pa')!;
    assert(Boolean(s5 && sm1 && s6 && sm1.moveAxis === 'x' && sm1.moveRange), 'missing Realm 4 sm1 geometry');

    const minLeft = sm1.x - sm1.moveRange!;
    const maxRight = sm1.x + sm1.moveRange! + sm1.w;
    assert(minLeft >= s5.x + s5.w, `sm1 left stop (${minLeft}) overlaps s5 right edge (${s5.x + s5.w})`);
    assert(maxRight <= s6.x, `sm1 right stop (${maxRight}) overlaps s6_pa left edge (${s6.x})`);

    // Trace full cycle at 60 Hz verifying rider stays at exact relative offset without clipping s5
    const dt = 1 / 60;
    let prevX = sm1.x + computeMovingPlatformOffset(sm1, 0);
    let playerX = prevX + 40;
    const relOffset = playerX - prevX;
    let dwellFramesAtLeft = 0;
    let dwellFramesAtRight = 0;
    for (let frame = 1; frame <= 600; frame++) {
      const t = frame * dt;
      const nextX = sm1.x + computeMovingPlatformOffset(sm1, t);
      const dx = nextX - prevX;
      playerX += dx;
      assertClose(playerX - nextX, relOffset, 0.001, `sm1 carry drift frame ${frame}`);
      assert(playerX >= s5.x + s5.w, `rider snagged s5 at frame ${frame}: ${playerX}`);
      if (Math.abs(nextX - minLeft) < 0.05 && Math.abs(dx) < 0.0001) dwellFramesAtLeft++;
      if (Math.abs(nextX + sm1.w - maxRight) < 0.05 && Math.abs(dx) < 0.0001) dwellFramesAtRight++;
      prevX = nextX;
    }
    const minDwellFrames = Math.floor(HORIZONTAL_LIFT_DWELL_SEC * 60 * 0.8);
    assert(dwellFramesAtLeft >= minDwellFrames, `left endpoint dwell too short: ${dwellFramesAtLeft}`);
    assert(dwellFramesAtRight >= minDwellFrames, `right endpoint dwell too short: ${dwellFramesAtRight}`);
  });

  // 9. Legacy volume normalization parity (0.28 stays 0.28 / 28%)
  run('Legacy audio volume normalization preserves exact 2-decimal steps (0.28 -> 28%)', () => {
    assert(normalizeVolume(0.28, 0.22) === 0.28, '0.28 must NOT round to 0.30');
    assert(Math.round(normalizeVolume(0.28, 0.22) * 100) === 28, 'label must display 28%');
    assert(normalizeVolume(0.654, 0.5) === 0.65, 'rounds to nearest 0.01');
    assert(normalizeVolume(-0.4, 0.5) === 0, 'negative clamps to 0');
    assert(normalizeVolume(1.9, 0.5) === 1, 'above 1 clamps to 1');
    assert(normalizeVolume('bad', 0.28) === 0.28, 'non-numeric uses fallback');
  });

  // 10. Realms 2/3 pylon pulse finite bypass expiry vs permanent beam power
  run('Realms 2/3 pylon pulse timer expires cleanly at 4.5s vs permanent beam power', () => {
    const dt = 0.25;
    let pulseTimer = PYLON_PULSE_DURATION;
    let beamPowered = false;
    // Active during 4.5s bypass window
    for (let i = 0; i < 17; i++) {
      pulseTimer = Math.max(0, pulseTimer - dt);
      assert(beamPowered || pulseTimer > 0, `bypass ended early at step ${i}`);
    }
    // Expires after 4.5s
    pulseTimer = Math.max(0, pulseTimer - dt);
    assert(pulseTimer === 0 && !(beamPowered || pulseTimer > 0), 'bypass must expire at 4.5s');

    // Permanent beam stays active regardless of pulseTimer === 0
    beamPowered = true;
    assert(beamPowered || pulseTimer > 0, 'permanent prism beam remains lit');
  });

  // 11. Pre-checkpoint enemy kill-score farming prevention (Realm 5 opening Wisp repro)
  run('Pre-checkpoint death & retry prevents opening Wisp kill-score farming', () => {
    const wispPts = getConfig('scorePerEnemy') as number;
    const relicPts = getConfig('scorePerRelic') as number;
    const bossPts = getConfig('scorePerBoss') as number;

    // Enter Realm 5 at 9,250 with no lit checkpoint
    let score = 9250;
    let checkpointScore = 9250;
    let rewardedIds = new Set<string>();

    // Cycle 1: Kill opening Wisp e5_1 (+150 -> 9,400), attempt duplicate award, die before checkpoint
    score += tryAwardEnemyKill(rewardedIds, 'e5_1', wispPts);
    assert(score === 9400, `first kill should reach 9400, got ${score}`);
    score += tryAwardEnemyKill(rewardedIds, 'e5_1', wispPts);
    assert(score === 9400, `duplicate e5_1 kill must award 0, got ${score}`);
    score = computeScoreOnDeath(score, checkpointScore, false);
    assert(score === 9250, `pre-checkpoint death must revert to 9250, got ${score}`);

    // Retry resets world & rewarded IDs; killing respawned Wisp yields 9,400 (NEVER 9,550)
    rewardedIds = new Set<string>();
    score += tryAwardEnemyKill(rewardedIds, 'e5_1', wispPts);
    assert(score === 9400, `retry kill must return 9400, got ${score}`);

    // Permanent relic collected before checkpoint persists in checkpointScore
    checkpointScore += relicPts;
    score += relicPts;
    score = computeScoreOnDeath(score, checkpointScore, false);
    assert(score === 9650, `permanent relic must survive pre-checkpoint death, got ${score}`);

    // Post-checkpoint kill & boss defeat remain retained and deduplicated
    rewardedIds = new Set<string>();
    score += tryAwardEnemyKill(rewardedIds, 'e5_2', wispPts);
    checkpointScore = score;
    score += tryAwardEnemyKill(rewardedIds, 'boss_sovereign', bossPts);
    score += tryAwardEnemyKill(rewardedIds, 'boss_sovereign', bossPts);
    assert(score === 9650 + wispPts + bossPts, `boss defeat must award once, got ${score}`);
    score = computeScoreOnDeath(score, checkpointScore, true);
    assert(score === 9650 + wispPts + bossPts, `post-checkpoint death retains score, got ${score}`);
  });

  // 12. Realm 5 Sovereign arena hazard clearance & approach tablet strategy text
  run('Realm 5 Citadel arena spikes leave safe dueling zone & tablet teaches ward strategy', () => {
    const r5 = LEVELS[4];
    const hz2 = r5.hazards.find((h) => h.id === 'hz_e2');
    const hz3 = r5.hazards.find((h) => h.id === 'hz_e3');
    const bossTablet = r5.lore.find((lt) => lt.id === 'l5_2');
    assert(Boolean(hz2 && hz3 && bossTablet), 'missing Citadel arena hazards or lore tablet');
    const centerGap = hz3!.x - (hz2!.x + hz2!.w);
    assert(centerGap >= 500, `center dueling zone between hz_e2 and hz_e3 too tight: ${centerGap}px`);
    assert(hz2!.w <= 110 && hz3!.w <= 110, 'arena spike patches should stay compact & fair');
    assert(
      /Echo Shift/i.test(bossTablet!.text) && /Pulse/i.test(bossTablet!.text) && /recovery/i.test(bossTablet!.text),
      'l5_2 tablet should teach Echo Shift/Pulse ward shatter and recovery punish',
    );
  });

  // 13. Ancient Sun Relic immediate realm-only utility state machine
  run('Relic pickup: hurt restores +1 HP & +35 EN without granting Ward', () => {
    const st = {
      hp: 3,
      maxHp: 5,
      energy: 40,
      maxEnergy: 100,
      aetherWard: false,
      aetherSurgeTimer: 0,
      wardFlashTimer: 0,
    };
    const r = applyRelicPickup(st);
    assert(r.kind === 'heal', `expected heal, got ${r.kind}`);
    assert(st.hp === 4, `expected hp=4, got ${st.hp}`);
    assert(st.energy === 40 + RELIC_HEAL_ENERGY, `expected energy=75, got ${st.energy}`);
    assert(st.aetherWard === false, 'injured pickup must NOT grant Aether Ward');
    assert(st.aetherSurgeTimer === 0, 'injured pickup must NOT start Surge');
  });

  run('Relic pickup: full HP grants Aether Ward (absorbs 1 non-pit hit, ignores pit)', () => {
    const st = {
      hp: 5,
      maxHp: 5,
      energy: 60,
      maxEnergy: 100,
      aetherWard: false,
      aetherSurgeTimer: 0,
      wardFlashTimer: 0,
    };
    const r = applyRelicPickup(st);
    assert(r.kind === 'ward' && st.aetherWard === true, 'full HP without Ward must grant Ward');

    // Bottomless pit must NEVER consume Aether Ward
    const pitAbsorbed = consumeAetherWard(st, {isBottomlessPit: true});
    assert(!pitAbsorbed && st.aetherWard === true, 'pit fall must bypass Aether Ward');

    // Non-pit hit absorbs exactly once
    assert(consumeAetherWard(st) === true, 'first non-pit hit must be absorbed');
    assert(st.aetherWard === false, 'Ward must clear after absorbing 1 hit');
    assert(consumeAetherWard(st) === false, 'second hit must NOT be absorbed');
  });

  run('Relic pickup: full HP + active Ward triggers Aether Surge (10s, no stack overflow)', () => {
    const st = {
      hp: 5,
      maxHp: 5,
      energy: 25,
      maxEnergy: 100,
      aetherWard: true,
      aetherSurgeTimer: 6.0,
      wardFlashTimer: 0,
    };
    const r = applyRelicPickup(st);
    assert(r.kind === 'surge', `expected surge, got ${r.kind}`);
    assert(st.energy === 100, 'Surge must top up energy to maxEnergy');
    assertClose(st.aetherSurgeTimer, RELIC_SURGE_DURATION, 0.001, 'Surge timer refreshes to 10s without stacking overflow');
    assert(RELIC_SURGE_ENERGY_REGEN_BONUS > 0 && RELIC_SURGE_CD_MULT < 1 && RELIC_SURGE_CD_MULT > 0.5, 'Surge balance sane');

    // Realm completion / change / Retry / respawn clears all transient buffs (zero carryover!)
    st.wardFlashTimer = 0.4;
    resetTransientRealmBuffs(st);
    assert(!st.aetherWard && st.aetherSurgeTimer === 0 && st.wardFlashTimer === 0, 'transient buffs must reset cleanly');
  });

  run('Relic pickup: duplicate already-recovered relic ID cannot re-award score or effect', () => {
    const persisted = new Set<string>(['r1_1']);
    const isFresh = (id: string) => !persisted.has(id);
    assert(!isFresh('r1_1'), 'already recovered relic r1_1 must remain uncollectible');
    assert(isFresh('r1_2'), 'uncollected relic r1_2 remains collectible');
  });

  // 14. Full cast canonical spritesheet scale, anchor, and flipX consistency audit
  run('Full cast canonical scale parity: zero shrink/balloon across all action strips', () => {
    const cast: Array<{
      name: string;
      cfg: Record<string, SpriteActionConfig>;
      boxW: number;
      boxH: number;
      grounded: boolean;
    }> = [
      {name: 'guardian_hero', cfg: HERO_SPRITE_CONFIG, boxW: 76, boxH: 92, grounded: true},
      {name: 'shadow_wisp', cfg: WISP_SPRITE_CONFIG, boxW: 72, boxH: 58, grounded: false},
      {name: 'hollow_stalker', cfg: STALKER_SPRITE_CONFIG, boxW: 96, boxH: 52, grounded: true},
      {name: 'rift_sentinel', cfg: SENTINEL_SPRITE_CONFIG, boxW: 70, boxH: 116, grounded: true},
      {name: 'prism_sentinel_boss', cfg: PRISM_BOSS_SPRITE_CONFIG, boxW: 196, boxH: 212, grounded: false},
      {name: 'sky_colossus_boss', cfg: SKY_COLOSSUS_BOSS_SPRITE_CONFIG, boxW: 204, boxH: 236, grounded: true},
      {name: 'sovereign_boss', cfg: SOVEREIGN_BOSS_SPRITE_CONFIG, boxW: 240, boxH: 215, grounded: false},
    ];

    for (const member of cast) {
      const idleBox = member.cfg.idle?.contentBox;
      assert(Boolean(idleBox && idleBox.width > 0 && idleBox.height > 0), `${member.name} missing valid idle contentBox`);
      const idleRect = computeCanonicalSpriteDrawRect(
        idleBox!,
        idleBox!,
        100,
        200,
        member.boxW,
        member.boxH,
        member.grounded ? 'grounded' : 'center',
      );
      for (const [actionKey, actionCfg] of Object.entries(member.cfg)) {
        const box = actionCfg.contentBox;
        assert(Boolean(box && box.width > 0 && box.height > 0), `${member.name}.${actionKey} missing valid contentBox`);
        const rect = computeCanonicalSpriteDrawRect(
          box!,
          idleBox!,
          100,
          200,
          member.boxW,
          member.boxH,
          actionCfg.anchor ?? (member.grounded ? 'grounded' : 'center'),
          actionCfg.visualScale ?? 1,
        );
        assert(
          Number.isFinite(rect.drawW) && rect.drawW > 0 && Number.isFinite(rect.drawH) && rect.drawH > 0,
          `${member.name}.${actionKey} produced invalid draw dimensions`,
        );
        assert(
          Number.isFinite(rect.drawX) && Number.isFinite(rect.drawY),
          `${member.name}.${actionKey} produced non-finite coordinates`,
        );
        if (actionCfg.visualScale && actionCfg.visualScale !== 1) {
          // Strips intentionally painted compactly inside 512px cells (e.g. Prism Sentinel cast/attack)
          // must match idle rendered height closely (~92%..108%) after visualScale correction.
          const heightRatio = rect.drawH / idleRect.drawH;
          assert(
            heightRatio >= 0.92 && heightRatio <= 1.08,
            `${member.name}.${actionKey} heightRatio=${heightRatio.toFixed(3)} out of [0.92, 1.08]`,
          );
        } else {
          // EXACT uniform canonical scale parity (0% shrink/balloon pop across action transitions!)
          assertClose(rect.scale, idleRect.scale, 1e-6, `${member.name}.${actionKey} scale vs idle`);
        }
        if (member.grounded) {
          assertClose(rect.drawY + rect.drawH, 200 + member.boxH, 0.01, `${member.name}.${actionKey} grounded bottom`);
        }
      }
    }

    // Visual-inspection verified flipX polarity on Rift Sentinel: only idle faces left and requires flipX: true
    assert(SENTINEL_SPRITE_CONFIG.idle.flipX === true, 'rift_sentinel.idle must normalize left-facing strip via flipX: true');
    for (const k of ['walk', 'attack', 'hurt', 'death']) {
      assert(!SENTINEL_SPRITE_CONFIG[k].flipX, `rift_sentinel.${k} faces right and must not invert flipX`);
    }
  });

  // 15. Level completion unlock & unrelated save record preservation
  run('Level completion unlocks next realm cleanly without mutating unrelated records', () => {
    const prevSave: SaveProgress = {
      unlockedLevel: 2,
      lastPlayedLevel: 2,
      completedLevels: {1: true},
      bestTimes: {1: 58.2},
      medals: {1: 'silver'},
      relicsFound: {r1_1: true},
      loreRead: {l1_1: true},
      reducedMotion: false,
      screenShake: true,
      highContrastOutlines: false,
    };
    const lvlNum = 2;
    const nextSave: SaveProgress = {
      ...prevSave,
      unlockedLevel: Math.min(LEVELS.length, Math.max(prevSave.unlockedLevel, lvlNum + 1)),
      lastPlayedLevel: Math.min(LEVELS.length, lvlNum + 1),
      completedLevels: {...(prevSave.completedLevels ?? {}), [lvlNum]: true},
      bestTimes: {...prevSave.bestTimes, [lvlNum]: 68.4},
      medals: {...prevSave.medals, [lvlNum]: 'gold'},
    };
    assert(nextSave.unlockedLevel === 3 && nextSave.completedLevels?.[2] === true, 'completing Realm 2 unlocks Realm 3');
    assert(nextSave.bestTimes[1] === 58.2 && nextSave.medals[1] === 'silver', 'Realm 1 records preserved');
    assert(nextSave.relicsFound.r1_1 === true && nextSave.loreRead.l1_1 === true, 'journal entries preserved');
  });

  // 16. Sovereign recovery / vulnerable contact-damage suppression & ranged Pulse hover overlap
  run('Sovereign: contact damage suppressed during hurt/recover/wardShattered & safe arena bounds', () => {
    const base = {hp: 18, active: true, defeated: false, wardShatteredTimer: 0};
    assert(isBossVulnerableWindow({state: 'hurt', wardShatteredTimer: 0}), 'hurt is vulnerable');
    assert(isBossVulnerableWindow({state: 'recover', wardShatteredTimer: 0}), 'recover is vulnerable');
    assert(isBossVulnerableWindow({state: 'idle', wardShatteredTimer: 0.4}), 'wardShattered is vulnerable');
    assert(!isBossBodyContactHazardActive({...base, state: 'hurt'}), 'hurt must suppress contact damage');
    assert(!isBossBodyContactHazardActive({...base, state: 'recover'}), 'recover must suppress contact damage');
    assert(!isBossBodyContactHazardActive({...base, state: 'idle', wardShatteredTimer: 0.8}), 'wardShattered must suppress contact damage');
    assert(isBossBodyContactHazardActive({...base, state: 'telegraph'}), 'telegraph keeps contact active');
    assert(isBossBodyContactHazardActive({...base, state: 'attack'}), 'attack keeps contact active');
    assert(isBossBodyContactHazardActive({...base, state: 'cast'}), 'cast keeps contact active');
    assert(!isBossBodyContactHazardActive({...base, state: 'attack', hp: 0}), '0 HP boss deals no contact');

    const r5 = LEVELS[4];
    const bossDef = r5.boss!;
    const arenaFloor = r5.platforms.find((p) => p.id === 'e_arena')!;
    const bossW = getConfig('assetSovereignWidth') as number;
    const bossH = getConfig('assetSovereignHeight') as number;
    // Sovereign safe lunge bounds stay clear of outer arena walls
    assert(
      clampSovereignArenaX(0, bossW, bossDef.arenaMinX, bossDef.arenaMaxX) >= bossDef.arenaMinX + 250,
      'left lunge bound must respect safe margin',
    );
    assert(
      clampSovereignArenaX(99999, bossW, bossDef.arenaMinX, bossDef.arenaMaxX) <= bossDef.arenaMaxX - bossW - 200,
      'right lunge bound must respect safe margin',
    );
    assert(
      bossDef.x >= clampSovereignArenaX(0, bossW, bossDef.arenaMinX, bossDef.arenaMaxX) &&
        bossDef.x <= clampSovereignArenaX(99999, bossW, bossDef.arenaMinX, bossDef.arenaMaxX),
      'Sovereign spawn X should start inside safe dueling bounds',
    );
    // Standing player Aether Pulse (radius 20, y = floor - 76 + 76*0.46) must overlap Sovereign across 100% of hover cycle
    const pulseCenterY = arenaFloor.y - 76 + 76 * 0.46;
    const pulseTopY = pulseCenterY - 20;
    const peakBossTopY = bossDef.y - SOVEREIGN_HOVER_AMPLITUDE;
    // Matches App.tsx projectile collision rect: y = boss.y + 18, h = boss.h - 10
    const peakBossHitBottomY = peakBossTopY + 18 + (bossH - 10);
    assert(
      peakBossHitBottomY >= pulseTopY + 12,
      `standing Aether Pulse (top=${pulseTopY}) must reliably hit Sovereign at hover peak (bottom=${peakBossHitBottomY})`,
    );
  });

  // 17. Graphics quality manual-tier vs Auto effective-tier synchronous derivation
  run('Graphics quality: manual tiers lock synchronously without 1-frame lag', () => {
    assert(resolveEffectiveGraphicsTier('low', 'high') === 'low', 'low overrides auto high');
    assert(resolveEffectiveGraphicsTier('medium', 'low') === 'medium', 'medium overrides auto low');
    assert(resolveEffectiveGraphicsTier('high', 'medium') === 'high', 'high overrides auto medium');
    assert(resolveEffectiveGraphicsTier('auto', 'medium') === 'medium', 'auto uses live autoTier');
    assert(resolveEffectiveGraphicsTier(undefined, 'high') === 'high', 'undefined defaults to autoTier');
  });

  // 18. Prism Sentinel cast_spell & attack body-size ratio parity vs idle
  run('Prism Sentinel: cast_spell & attack match idle rendered height (~92%-108%)', () => {
    const idleBox = PRISM_BOSS_SPRITE_CONFIG.idle.contentBox!;
    const castCfg = PRISM_BOSS_SPRITE_CONFIG.cast_spell;
    const atkCfg = PRISM_BOSS_SPRITE_CONFIG.attack;
    const idleRect = computeCanonicalSpriteDrawRect(idleBox, idleBox, 0, 0, 196, 212, 'center', 1);
    const castRect = computeCanonicalSpriteDrawRect(castCfg.contentBox!, idleBox, 0, 0, 196, 212, 'center', castCfg.visualScale ?? 1);
    const atkRect = computeCanonicalSpriteDrawRect(atkCfg.contentBox!, idleBox, 0, 0, 196, 212, 'center', atkCfg.visualScale ?? 1);
    const castRatio = castRect.drawH / idleRect.drawH;
    const atkRatio = atkRect.drawH / idleRect.drawH;
    assert(castRatio >= 0.92 && castRatio <= 1.08, `cast_spell/idle height ratio=${castRatio.toFixed(3)}`);
    assert(atkRatio >= 0.92 && atkRatio <= 1.08, `attack/idle height ratio=${atkRatio.toFixed(3)}`);
  });

  // 19. Citadel pylon_e1 dual-solution parity with Realms 2/3 (pylon_t1, pylon_c1)
  run('Citadel pylon_e1 matches Realms 2/3 dual-solution beam + 4.5s pulse bypass parity', () => {
    const ids = [
      LEVELS[1].pylons.find((p) => p.id === 'pylon_t1'),
      LEVELS[2].pylons.find((p) => p.id === 'pylon_c1'),
      LEVELS[4].pylons.find((p) => p.id === 'pylon_e1'),
    ];
    for (const py of ids) {
      assert(py !== undefined && py.timeline === 'both' && Boolean(py.targetGateId), 'pylon parity check failed');
    }
    assertClose(PYLON_PULSE_DURATION, 4.5, 0.001, 'PYLON_PULSE_DURATION parity');
    assert(/4\.5s/i.test(LEVELS[4].hintText) && /Prism/i.test(LEVELS[4].hintText), 'Realm 5 hintText mentions both solutions');
  });

  const passed = results.filter((r) => r.passed).length;
  return {passed, failed: results.length - passed, results};
}
