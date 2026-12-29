import {BIOME_PALETTES, getConfig, THEME} from './constants';
import {
  isBossVulnerableWindow,
  isGateOpen,
  PYLON_PULSE_DURATION,
} from './puzzleLogic';
import {measureImageAlphaBounds, SpriteRenderer} from './SpriteRenderer';
import {
  AfterimageState,
  BeamSegment,
  BossState,
  CheckpointState,
  CollectibleState,
  ConduitPylonState,
  EnemyState,
  FloatingTextState,
  HazardState,
  LevelDef,
  LoreTabletState,
  MirrorPrismState,
  MovableBlockState,
  ParticleState,
  PlatformState,
  PlayerState,
  PortalState,
  PressurePlateState,
  ProjectileState,
  ShockwaveState,
  Timeline,
} from './types';

export interface SpritePack {
  hero: SpriteRenderer;
  stalker: SpriteRenderer;
  wisp: SpriteRenderer;
  sentinel: SpriteRenderer;
  prismBoss: SpriteRenderer;
  skyColossusBoss: SpriteRenderer;
  sovereignBoss: SpriteRenderer;
  fragment: SpriteRenderer;
  relic: SpriteRenderer;
  lantern: SpriteRenderer;
  portal: SpriteRenderer;
  prismProp: SpriteRenderer;
  pylon: SpriteRenderer;
  plate: SpriteRenderer;
  thorns: SpriteRenderer;
  orb: SpriteRenderer;
  lore: SpriteRenderer;
}

export type EffectiveQuality = 'low' | 'medium' | 'high';

export interface RenderContextData {
  ctx: CanvasRenderingContext2D;
  viewportW: number;
  viewportH: number;
  zoom: number;
  camX: number;
  camY: number;
  time: number;
  timeline: Timeline;
  /** Smoothly interpolated visual timeline float: 0 = Present, 1 = Past */
  timelineBlend?: number;
  level: LevelDef;
  assets: Record<string, HTMLImageElement | null>;
  sprites: SpritePack;
  platforms: PlatformState[];
  platformById: Map<string, PlatformState>;
  blocks: MovableBlockState[];
  plates: PressurePlateState[];
  prisms: MirrorPrismState[];
  pylons: ConduitPylonState[];
  beams: BeamSegment[];
  hazards: HazardState[];
  checkpoints: CheckpointState[];
  collectibles: CollectibleState[];
  loreTablets: LoreTabletState[];
  portal: PortalState | null;
  enemies: EnemyState[];
  boss: BossState | null;
  player: PlayerState;
  playerGroundY: number | null;
  projectiles: ProjectileState[];
  particles: ParticleState[];
  floatingTexts: FloatingTextState[];
  afterimages: AfterimageState[];
  shockwaves: ShockwaveState[];
  shiftFlashTimer: number;
  hintHighlightTimer: number;
  shakeX: number;
  shakeY: number;
  reducedMotion: boolean;
  highContrast: boolean;
  quality: EffectiveQuality;
  ambientOnly?: boolean;
  inHeaderOffset?: number;
  isTouchMode?: boolean;
}

// Deterministic pseudo-random helper so sculpted stone details never jitter frame-to-frame
function hash2(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ─── PERFORMANCE CACHES (zero per-frame gradient / filter / pattern allocations) ─────────

const patternCache = new WeakMap<HTMLImageElement, CanvasPattern | null>();
function getStonePattern(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null | undefined,
): CanvasPattern | null {
  if (!img || !img.complete || img.naturalWidth <= 0) return null;
  if (patternCache.has(img)) return patternCache.get(img) ?? null;
  try {
    const p = ctx.createPattern(img, 'repeat');
    patternCache.set(img, p);
    return p;
  } catch {
    return null;
  }
}

type GlowKey =
  | 'cyan'
  | 'verdigris'
  | 'amber'
  | 'gold'
  | 'emerald'
  | 'crimson'
  | 'violet'
  | 'ivory'
  | 'white';

const glowSpriteCache = new Map<GlowKey, HTMLCanvasElement>();

function getGlowSprite(key: GlowKey): HTMLCanvasElement | null {
  const existing = glowSpriteCache.get(key);
  if (existing) return existing;
  if (typeof document === 'undefined') return null;
  const size = 96;
  const half = size / 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  if (!gctx) return null;
  const colors: Record<GlowKey, [string, string, string]> = {
    cyan: ['rgba(176, 224, 226, 0.88)', 'rgba(86, 184, 176, 0.30)', 'rgba(86, 184, 176, 0)'],
    verdigris: ['rgba(186, 226, 220, 0.86)', 'rgba(92, 168, 162, 0.28)', 'rgba(92, 168, 162, 0)'],
    amber: ['rgba(238, 206, 146, 0.88)', 'rgba(201, 152, 78, 0.32)', 'rgba(201, 152, 78, 0)'],
    gold: ['rgba(248, 232, 188, 0.92)', 'rgba(201, 162, 94, 0.34)', 'rgba(201, 162, 94, 0)'],
    emerald: ['rgba(176, 222, 192, 0.88)', 'rgba(94, 155, 118, 0.30)', 'rgba(94, 155, 118, 0)'],
    crimson: ['rgba(240, 170, 174, 0.88)', 'rgba(196, 68, 82, 0.36)', 'rgba(196, 68, 82, 0)'],
    violet: ['rgba(210, 194, 232, 0.86)', 'rgba(142, 120, 168, 0.32)', 'rgba(142, 120, 168, 0)'],
    ivory: ['rgba(248, 242, 226, 0.94)', 'rgba(220, 208, 178, 0.36)', 'rgba(220, 208, 178, 0)'],
    white: ['rgba(255, 252, 244, 0.94)', 'rgba(236, 232, 220, 0.38)', 'rgba(255, 255, 255, 0)'],
  };
  const [c0, c1, c2] = colors[key];
  const grad = gctx.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, c0);
  grad.addColorStop(0.42, c1);
  grad.addColorStop(1, c2);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  glowSpriteCache.set(key, c);
  return c;
}

function drawGlow(
  ctx: CanvasRenderingContext2D,
  key: GlowKey,
  cx: number,
  cy: number,
  radius: number,
  alpha = 1,
) {
  const sp = getGlowSprite(key);
  if (!sp || radius <= 0 || alpha <= 0.01) return;
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * alpha;
  ctx.drawImage(sp, cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.globalAlpha = prevAlpha;
}

// Pre-baked vertical atmospheric grade strip per (timeline, heightBucket)
const gradeStripCache = new Map<string, HTMLCanvasElement>();
function getGradeStrip(timeline: Timeline, viewportH: number): HTMLCanvasElement | null {
  const hBucket = Math.max(64, Math.ceil(viewportH / 32) * 32);
  const key = `${timeline}|${hBucket}`;
  const existing = gradeStripCache.get(key);
  if (existing) return existing;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = hBucket;
  const gctx = c.getContext('2d');
  if (!gctx) return null;
  const grade = gctx.createLinearGradient(0, 0, 0, hBucket);
  if (timeline === 'present') {
    grade.addColorStop(0, 'rgba(10, 22, 26, 0.24)');
    grade.addColorStop(0.55, 'rgba(12, 24, 28, 0.06)');
    grade.addColorStop(1, 'rgba(6, 12, 16, 0.48)');
  } else {
    grade.addColorStop(0, 'rgba(20, 13, 30, 0.30)');
    grade.addColorStop(0.55, 'rgba(30, 19, 36, 0.12)');
    grade.addColorStop(1, 'rgba(9, 7, 16, 0.54)');
  }
  gctx.fillStyle = grade;
  gctx.fillRect(0, 0, 4, hBucket);
  if (gradeStripCache.size > 16) gradeStripCache.clear();
  gradeStripCache.set(key, c);
  return c;
}

// Pre-baked subtle edge vignette for cinematic atmosphere
const vignetteCache = new Map<string, HTMLCanvasElement>();
function getVignetteOverlay(w: number, h: number): HTMLCanvasElement | null {
  const bw = Math.max(256, Math.min(640, Math.round(w / 64) * 64));
  const bh = Math.max(192, Math.min(384, Math.round(h / 64) * 64));
  const key = `${bw}x${bh}`;
  const existing = vignetteCache.get(key);
  if (existing) return existing;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = bw;
  c.height = bh;
  const g = c.getContext('2d');
  if (!g) return null;
  const cx = bw / 2;
  const cy = bh / 2;
  const rInner = Math.min(bw, bh) * 0.36;
  const rOuter = Math.hypot(cx, cy) * 1.04;
  const grad = g.createRadialGradient(cx, cy, rInner, cx, cy, rOuter);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.68, 'rgba(5, 8, 13, 0.10)');
  grad.addColorStop(1, 'rgba(4, 6, 11, 0.38)');
  g.fillStyle = grad;
  g.fillRect(0, 0, bw, bh);
  if (vignetteCache.size > 6) vignetteCache.clear();
  vignetteCache.set(key, c);
  return c;
}

// Pre-baked static platform slabs & matching spectral ghost silhouettes
interface CachedPlatformSlab {
  canvas: HTMLCanvasElement;
  padX: number;
  padTop: number;
  bodyBot: string;
  isGroundedToAbyss: boolean;
}

const MAX_SLAB_CACHE = 96;
const platformSlabCache = new Map<string, CachedPlatformSlab>();
const ghostSlabCache = new Map<string, CachedPlatformSlab>();
let cachedPlatformLevelNum = -1;

export function clearPlatformRenderCache(): void {
  platformSlabCache.clear();
  ghostSlabCache.clear();
  cachedPlatformLevelNum = -1;
}

function setBoundedCache<T>(map: Map<string, T>, key: string, val: T) {
  if (map.size >= MAX_SLAB_CACHE) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, val);
}

interface SupportSpan {
  surfaceY: number;
  left: number;
  right: number;
}

const SHADOW_TINY_COLORS: Record<Timeline, {crease: string; cast: string}> = {
  present: {crease: 'rgba(4, 10, 14, 0.92)', cast: 'rgba(7, 16, 22, 0.85)'},
  past: {crease: 'rgba(9, 5, 14, 0.94)', cast: 'rgba(13, 8, 22, 0.86)'},
};

// Cached soft linear-gradient fade strip for zero-allocation realistic contact crease shadows
let shadowCreaseStrip: HTMLCanvasElement | null = null;
function getShadowCreaseStrip(): HTMLCanvasElement | null {
  if (shadowCreaseStrip) return shadowCreaseStrip;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 12;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(48, 4, 2, 48, 6, 46);
  grad.addColorStop(0, 'rgba(3, 6, 12, 0.92)');
  grad.addColorStop(0.55, 'rgba(3, 6, 12, 0.52)');
  grad.addColorStop(1, 'rgba(3, 6, 12, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 12);
  shadowCreaseStrip = c;
  return c;
}

function findSupportSpan(
  platforms: PlatformState[],
  timeline: Timeline,
  cx: number,
  entityBottomY: number,
  maxDrop = 340,
): SupportSpan | null {
  let bestY = Infinity;
  let bestLeft = 0;
  let bestRight = 0;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.kind === 'gate') continue;
    if (p.timeline !== 'both' && p.timeline !== timeline) continue;
    if (cx < p.x - 4 || cx > p.x + p.w + 4) continue;
    const drop = p.y - entityBottomY;
    if (drop >= -10 && drop <= maxDrop && p.y < bestY) {
      bestY = p.y;
      bestLeft = p.x;
      bestRight = p.x + p.w;
    }
  }
  if (!Number.isFinite(bestY)) return null;
  return {surfaceY: bestY, left: bestLeft, right: bestRight};
}

function drawGroundedShadow(
  ctx: CanvasRenderingContext2D,
  timeline: Timeline,
  cx: number,
  baseWidth: number,
  entityHeight: number,
  entityBottomY: number,
  platforms: PlatformState[],
  quality: EffectiveQuality,
  knownSurfaceY?: number | null,
  hoverMode = false,
) {
  const probeY =
    typeof knownSurfaceY === 'number' ? knownSurfaceY : entityBottomY;
  const span = findSupportSpan(
    platforms,
    timeline,
    cx,
    probeY,
    hoverMode ? 320 : 280,
  );
  if (!span) return;

  const surfaceY = span.surfaceY;
  const dist = Math.max(0, surfaceY - entityBottomY);
  if (dist > 310) return;

  const heightRatio = Math.min(1, dist / 260);
  const atten = hoverMode
    ? Math.max(0.10, (1 - heightRatio * 0.78) * 0.56)
    : Math.max(0.14, 1 - heightRatio * 0.8);

  const dir = timeline === 'present' ? 1 : -1;
  // Tight, restrained physically grounded directional shadows (no stretched/bloated blobs!)
  const skewFactor = timeline === 'present' ? 0.22 : 0.18;
  const castLen = Math.min(44, Math.max(8, entityHeight * skewFactor));
  const castShift = dir * (dist * 0.12);
  const halfBase = Math.max(6, baseWidth * (0.42 + heightRatio * 0.14));
  const depth = Math.max(
    2.5,
    Math.min(6.5, 3.0 + entityHeight * 0.018) * (1 - heightRatio * 0.22),
  );

  const clipLeft = span.left + 1;
  const clipRight = span.right - 1;
  if (clipRight <= clipLeft) return;

  const prevAlpha = ctx.globalAlpha;
  ctx.save();
  ctx.beginPath();
  ctx.rect(clipLeft, surfaceY - 3, clipRight - clipLeft, depth + 8);
  ctx.clip();

  const colors = SHADOW_TINY_COLORS[timeline];
  const sx = cx + castShift;

  if (quality !== 'low') {
    const tipX = sx + dir * castLen;
    const tipSpread = halfBase * (hoverMode ? 0.62 : 0.54);
    const farY = surfaceY + depth + 0.8;
    ctx.fillStyle = colors.cast;
    ctx.globalAlpha = prevAlpha * 0.11 * atten;
    ctx.beginPath();
    ctx.moveTo(sx - halfBase * 0.84, surfaceY - 0.4);
    ctx.lineTo(sx + halfBase * 0.84, surfaceY - 0.4);
    ctx.lineTo(tipX + tipSpread, farY);
    ctx.lineTo(tipX - tipSpread, farY);
    ctx.closePath();
    ctx.fill();
  }

  const strip = getShadowCreaseStrip();
  if (strip) {
    const creaseW = halfBase * 1.65;
    const creaseH = Math.max(3, (hoverMode ? 5.0 : 4.2) * (1 + heightRatio * 0.2));
    ctx.globalAlpha = prevAlpha * (hoverMode ? 0.28 : 0.46) * atten;
    ctx.drawImage(
      strip,
      sx - creaseW / 2,
      surfaceY - (hoverMode ? 1.2 : 0.8),
      creaseW,
      creaseH,
    );
  } else {
    ctx.fillStyle = colors.crease;
    ctx.globalAlpha = prevAlpha * (hoverMode ? 0.20 : 0.36) * atten;
    ctx.fillRect(
      Math.max(clipLeft, sx - halfBase * 0.85),
      surfaceY - 0.4,
      Math.max(
        0,
        Math.min(clipRight, sx + halfBase * 0.85) - Math.max(clipLeft, sx - halfBase * 0.85),
      ),
      Math.max(2, depth * 0.45),
    );
  }

  ctx.restore();
  ctx.globalAlpha = prevAlpha;
}

function drawStaticAligned(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  fallbackDraw: (c: CanvasRenderingContext2D) => void,
) {
  if (!img || !img.complete || img.naturalWidth <= 0) {
    fallbackDraw(ctx);
    return;
  }
  const box = measureImageAlphaBounds(img);
  if (!box || box.width <= 0 || box.height <= 0) {
    ctx.drawImage(img, Math.round(x), Math.round(y), w, h);
    return;
  }
  const scale = Math.min(w / box.width, h / box.height);
  const dw = box.width * scale;
  const dh = box.height * scale;
  const dx = Math.round(x + (w - dw) / 2);
  const dy = Math.round(y + h - dh);
  ctx.drawImage(img, box.x, box.y, box.width, box.height, dx, dy, dw, dh);
}

// Pre-baked seamless horizontally cross-faded background tiles (wide cosine S-curve,
// exact 1.0 opacity border clamping, and solid base fill — ZERO vertical wrap seams!)
const seamlessBgCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function getSeamlessBackgroundTile(
  img: HTMLImageElement,
): HTMLCanvasElement | HTMLImageElement {
  const existing = seamlessBgCache.get(img);
  if (existing) return existing;
  if (typeof document === 'undefined' || img.naturalWidth < 64) return img;
  try {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const blendW = Math.floor(iw * 0.28);
    const outW = iw - blendW;
    const c = document.createElement('canvas');
    c.width = outW;
    c.height = ih;
    const g = c.getContext('2d');
    if (!g) return img;

    // Solid opaque fill underneath prevents any transparent border sampling artifacts
    g.fillStyle = '#182028';
    g.fillRect(0, 0, outW, ih);
    g.drawImage(img, 0, 0, outW, ih, 0, 0, outW, ih);

    // Wide cosine S-curve cross-fade of right overhang onto left edge with exact 1.0/0.0 edge clamps
    const strip = document.createElement('canvas');
    strip.width = blendW;
    strip.height = ih;
    const sg = strip.getContext('2d');
    if (sg) {
      sg.drawImage(img, outW, 0, blendW, ih, 0, 0, blendW, ih);
      sg.globalCompositeOperation = 'destination-in';
      const fade = sg.createLinearGradient(0, 0, blendW, 0);
      fade.addColorStop(0, 'rgba(255,255,255,1)');
      fade.addColorStop(0.04, 'rgba(255,255,255,1)');
      fade.addColorStop(0.28, 'rgba(255,255,255,0.82)');
      fade.addColorStop(0.5, 'rgba(255,255,255,0.5)');
      fade.addColorStop(0.72, 'rgba(255,255,255,0.18)');
      fade.addColorStop(0.96, 'rgba(255,255,255,0)');
      fade.addColorStop(1, 'rgba(255,255,255,0)');
      sg.fillStyle = fade;
      sg.fillRect(0, 0, blendW, ih);
      g.drawImage(strip, 0, 0);
    }

    seamlessBgCache.set(img, c);
    return c;
  } catch {
    return img;
  }
}

function drawCoverParallaxBackground(
  ctx: CanvasRenderingContext2D,
  bgImg: HTMLImageElement | null | undefined,
  viewportW: number,
  viewportH: number,
  camX: number,
  fallbackColor: string,
  parallax = 0.22,
) {
  if (!bgImg || !bgImg.complete || bgImg.naturalWidth <= 0) {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(0, 0, viewportW, viewportH);
    return;
  }

  const tile = getSeamlessBackgroundTile(bgImg);
  const iw = tile instanceof HTMLCanvasElement ? tile.width : tile.naturalWidth;
  const ih = tile instanceof HTMLCanvasElement ? tile.height : tile.naturalHeight;
  const scale = Math.max(viewportW / iw, viewportH / ih);
  const tileStep = Math.max(1, Math.floor(iw * scale));
  const drawW = tileStep + 2; // Guaranteed 2px horizontal overlap bleed across every tile boundary!
  const drawH = Math.ceil(ih * scale) + 1;
  const offsetY = Math.round((viewportH - drawH) * 0.5);

  const scrollX = (((camX * parallax) % tileStep) + tileStep) % tileStep;
  const maxTiles = Math.ceil(viewportW / tileStep) + 2;
  for (let tileIdx = -1; tileIdx <= maxTiles; tileIdx++) {
    const dx = Math.floor(tileIdx * tileStep - scrollX);
    if (dx > viewportW || dx + drawW < 0) continue;
    ctx.drawImage(tile, dx, offsetY, drawW, drawH);
  }
}

// Pre-baked procedural sky backdrops + seamless cropped panorama bands for
// Broken Sky (Present) & Citadel of Eternity (Past).
// Visual inspection revealed both 1376x768 PNGs consist of 3 stacked horizontal
// parallax slices (seams at y=256 and y=512). Extracting the cleanest top band
// (y=4..ih/3-6), cross-fading horizontal wrap edges, and feathering top/bottom
// cleanly integrates both original generated paintings with ZERO seam lines!
const procBgCache = new Map<string, HTMLCanvasElement>();
const seamlessBandCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function getSeamlessCroppedBandTile(
  img: HTMLImageElement,
  featherTopRatio = 0.2,
  featherBottomRatio = 0.22,
): HTMLCanvasElement | null {
  const existing = seamlessBandCache.get(img);
  if (existing) return existing;
  if (typeof document === 'undefined' || img.naturalWidth < 64 || img.naturalHeight < 96) {
    return null;
  }
  try {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    // Cleanest upper panoramic slice (avoids baked horizontal seams at 1/3 and 2/3 height)
    const sy = 4;
    const sh = Math.max(48, Math.floor(ih / 3) - 10);
    const blendW = Math.floor(iw * 0.2);
    const outW = iw - blendW;

    const c = document.createElement('canvas');
    c.width = outW;
    c.height = sh;
    const g = c.getContext('2d');
    if (!g) return null;

    g.drawImage(img, 0, sy, outW, sh, 0, 0, outW, sh);

    // Smooth horizontal wrap cross-fade
    const strip = document.createElement('canvas');
    strip.width = blendW;
    strip.height = sh;
    const sg = strip.getContext('2d');
    if (sg) {
      sg.drawImage(img, outW, sy, blendW, sh, 0, 0, blendW, sh);
      sg.globalCompositeOperation = 'destination-in';
      const hFade = sg.createLinearGradient(0, 0, blendW, 0);
      hFade.addColorStop(0, 'rgba(255,255,255,1)');
      hFade.addColorStop(0.5, 'rgba(255,255,255,0.5)');
      hFade.addColorStop(1, 'rgba(255,255,255,0)');
      sg.fillStyle = hFade;
      sg.fillRect(0, 0, blendW, sh);
      g.drawImage(strip, 0, 0);
    }

    // Soft vertical top & bottom feather so band melts into sky gradient & horizon mist
    g.globalCompositeOperation = 'destination-in';
    const vFade = g.createLinearGradient(0, 0, 0, sh);
    vFade.addColorStop(0, 'rgba(255,255,255,0)');
    vFade.addColorStop(Math.max(0.05, Math.min(0.45, featherTopRatio)), 'rgba(255,255,255,1)');
    vFade.addColorStop(Math.max(0.55, Math.min(0.95, 1 - featherBottomRatio)), 'rgba(255,255,255,1)');
    vFade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = vFade;
    g.fillRect(0, 0, outW, sh);
    g.globalCompositeOperation = 'source-over';

    seamlessBandCache.set(img, c);
    return c;
  } catch {
    return null;
  }
}

function getProceduralSkyBackdrop(
  key: 'bg_sky_present' | 'bg_citadel_past',
  w: number,
  h: number,
): HTMLCanvasElement | null {
  const bw = Math.max(320, Math.min(1280, Math.round(w / 64) * 64));
  const bh = Math.max(200, Math.min(768, Math.round(h / 64) * 64));
  const ck = `${key}|${bw}x${bh}`;
  const cached = procBgCache.get(ck);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;

  const c = document.createElement('canvas');
  c.width = bw;
  c.height = bh;
  const gctx = c.getContext('2d');
  if (!gctx) return null;

  if (key === 'bg_sky_present') {
    const sky = gctx.createLinearGradient(0, 0, 0, bh);
    sky.addColorStop(0, '#3e738c');
    sky.addColorStop(0.38, '#7eaeb9');
    sky.addColorStop(0.72, '#dfd0b4');
    sky.addColorStop(1, '#c9ab7f');
    gctx.fillStyle = sky;
    gctx.fillRect(0, 0, bw, bh);

    const sunGrad = gctx.createRadialGradient(
      bw * 0.72,
      bh * 0.24,
      10,
      bw * 0.72,
      bh * 0.24,
      Math.max(180, Math.min(bw, bh) * 0.45),
    );
    sunGrad.addColorStop(0, 'rgba(250, 242, 220, 0.85)');
    sunGrad.addColorStop(0.32, 'rgba(232, 200, 146, 0.34)');
    sunGrad.addColorStop(1, 'rgba(232, 200, 146, 0)');
    gctx.fillStyle = sunGrad;
    gctx.fillRect(0, 0, bw, bh);
  } else {
    // Broad celestial twilight gradient with gentle cool-gold/ivory playfield atmospheric separation
    const sky = gctx.createLinearGradient(0, 0, 0, bh);
    sky.addColorStop(0, '#0f1628');
    sky.addColorStop(0.34, '#1b223a');
    sky.addColorStop(0.62, '#2d2a42');
    sky.addColorStop(0.84, '#362e3c');
    sky.addColorStop(1, '#151220');
    gctx.fillStyle = sky;
    gctx.fillRect(0, 0, bw, bh);

    // Broad soft atmospheric nebula glows (zero harsh diagonal bands)
    const n1 = gctx.createRadialGradient(
      bw * 0.3,
      bh * 0.5,
      24,
      bw * 0.3,
      bh * 0.5,
      Math.max(240, bw * 0.48),
    );
    n1.addColorStop(0, 'rgba(116, 172, 180, 0.16)');
    n1.addColorStop(1, 'rgba(116, 172, 180, 0)');
    gctx.fillStyle = n1;
    gctx.fillRect(0, 0, bw, bh);

    const n2 = gctx.createRadialGradient(
      bw * 0.72,
      bh * 0.46,
      24,
      bw * 0.72,
      bh * 0.46,
      Math.max(220, bw * 0.44),
    );
    n2.addColorStop(0, 'rgba(218, 190, 136, 0.18)');
    n2.addColorStop(1, 'rgba(218, 190, 136, 0)');
    gctx.fillStyle = n2;
    gctx.fillRect(0, 0, bw, bh);
  }

  if (procBgCache.size > 8) procBgCache.clear();
  procBgCache.set(ck, c);
  return c;
}

// Pre-baked seamless wide horizontal feathered mist strata band for Broken Sky Present
// (replaces giant flat hard circular fog blobs with stratified low-opacity cloud haze!)
const mistStrataCache = new Map<string, HTMLCanvasElement>();
function getHorizonMistStrata(tier: 0 | 1): HTMLCanvasElement | null {
  const key = `sky_mist_${tier}`;
  const existing = mistStrataCache.get(key);
  if (existing) return existing;
  if (typeof document === 'undefined') return null;

  const mw = 960;
  const mh = tier === 0 ? 220 : 180;
  const c = document.createElement('canvas');
  c.width = mw;
  c.height = mh;
  const g = c.getContext('2d');
  if (!g) return null;

  // Base vertical soft atmospheric fade across the full width
  const baseGrad = g.createLinearGradient(0, 0, 0, mh);
  if (tier === 0) {
    baseGrad.addColorStop(0, 'rgba(232, 224, 206, 0)');
    baseGrad.addColorStop(0.38, 'rgba(236, 228, 208, 0.18)');
    baseGrad.addColorStop(0.75, 'rgba(224, 210, 184, 0.30)');
    baseGrad.addColorStop(1, 'rgba(206, 186, 152, 0.34)');
  } else {
    baseGrad.addColorStop(0, 'rgba(230, 216, 188, 0)');
    baseGrad.addColorStop(0.45, 'rgba(232, 216, 188, 0.24)');
    baseGrad.addColorStop(1, 'rgba(210, 188, 152, 0.40)');
  }
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, mw, mh);

  // Soft wide horizontal cloud wisps (radial alpha falloff, seamlessly wrapped across x=0/mw!)
  const wisps = tier === 0
    ? [
        {x: 160, y: 92, rx: 220, ry: 44, a: 0.16},
        {x: 520, y: 74, rx: 260, ry: 38, a: 0.14},
        {x: 840, y: 108, rx: 210, ry: 46, a: 0.15},
      ]
    : [
        {x: 110, y: 86, rx: 240, ry: 40, a: 0.18},
        {x: 470, y: 102, rx: 280, ry: 44, a: 0.16},
        {x: 790, y: 78, rx: 230, ry: 36, a: 0.15},
      ];
  for (const wisp of wisps) {
    for (const shift of [-mw, 0, mw]) {
      const cx = wisp.x + shift;
      if (cx + wisp.rx < 0 || cx - wisp.rx > mw) continue;
      g.save();
      g.translate(cx, wisp.y);
      g.scale(1, wisp.ry / wisp.rx);
      const rg = g.createRadialGradient(0, 0, 4, 0, 0, wisp.rx);
      rg.addColorStop(0, `rgba(248, 240, 224, ${wisp.a})`);
      rg.addColorStop(0.55, `rgba(236, 224, 200, ${wisp.a * 0.45})`);
      rg.addColorStop(1, 'rgba(236, 224, 200, 0)');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(0, 0, wisp.rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }

  mistStrataCache.set(key, c);
  return c;
}

function drawCroppedBandParallax(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null | undefined,
  w: number,
  h: number,
  camX: number,
  parallax: number,
  topFrac: number,
  heightFrac: number,
  alpha: number,
  featherTop = 0.2,
  featherBot = 0.2,
): boolean {
  if (!img || !img.complete || img.naturalWidth <= 0) return false;
  const band = getSeamlessCroppedBandTile(img, featherTop, featherBot);
  if (!band) return false;
  const drawH = Math.ceil(h * heightFrac);
  const scale = drawH / band.height;
  const drawW = Math.ceil(band.width * scale) + 1;
  const drawY = Math.round(h * topFrac);
  const scrollX = (((camX * parallax) % drawW) + drawW) % drawW;

  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * alpha;
  for (let tileIdx = -1; tileIdx <= Math.ceil(w / drawW) + 1; tileIdx++) {
    const dx = Math.round(tileIdx * drawW - scrollX);
    if (dx > w || dx + drawW < 0) continue;
    ctx.drawImage(band, dx, drawY, drawW, drawH);
  }
  ctx.globalAlpha = prevAlpha;
  return true;
}

function drawProceduralSkyPresent(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null | undefined,
  w: number,
  h: number,
  camX: number,
  time: number,
  quality: EffectiveQuality,
) {
  const base = getProceduralSkyBackdrop('bg_sky_present', w, h);
  if (base) ctx.drawImage(base, 0, 0, w, h);
  else {
    ctx.fillStyle = '#5a8ea3';
    ctx.fillRect(0, 0, w, h);
  }

  // Blend the seamless clean upper panorama band from original bg_sky_present.png
  const usedBand = drawCroppedBandParallax(
    ctx,
    img,
    w,
    h,
    camX,
    0.14,
    0.04,
    0.82,
    0.92,
    0.12,
    0.26,
  );

  // Wide soft horizontal feathered mist strata (zero flat circular fog patches!)
  const mistLayers = quality === 'low' ? ([0] as const) : ([0, 1] as const);
  for (const tier of mistLayers) {
    const strip = getHorizonMistStrata(tier);
    if (!strip) continue;
    const speed = tier === 0 ? 0.06 : 0.12;
    const drift = tier === 0 ? 5 : 11;
    const drawH = tier === 0 ? Math.ceil(h * 0.46) : Math.ceil(h * 0.34);
    const drawY = h - drawH + (tier === 0 ? 8 : 16);
    const scale = Math.max(1, w / strip.width);
    const tileW = Math.floor(strip.width * Math.min(1.4, scale));
    const scrollX = (((camX * speed + time * drift) % tileW) + tileW) % tileW;
    for (let idx = -1; idx <= Math.ceil(w / tileW) + 1; idx++) {
      ctx.drawImage(strip, Math.floor(idx * tileW - scrollX), drawY, tileW + 2, drawH);
    }
  }

  // Fallback silhouettes only if original PNG failed to load
  if (!usedBand) {
    const spireCount = quality === 'low' ? 4 : 6;
    for (let i = 0; i < spireCount; i++) {
      const sx = ((i * 290 - camX * 0.15 + 6000) % (w + 340)) - 170;
      const sy = h * 0.25 + ((i * 97) % (h * 0.32)) + Math.sin(time * 0.6 + i) * 3;
      const sw = 44 + (i % 3) * 22;
      const sh = 120 + (i % 4) * 34;
      ctx.fillStyle = 'rgba(98, 114, 126, 0.30)';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + sw, sy - 10);
      ctx.lineTo(sx + sw * 0.74, sy + sh * 0.72);
      ctx.lineTo(sx + sw * 0.48, sy + sh);
      ctx.lineTo(sx + sw * 0.16, sy + sh * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(222, 212, 188, 0.38)';
      ctx.fillRect(sx - 1, sy - 10, sw + 2, 4);
    }
  }
}

function drawProceduralCitadelPast(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null | undefined,
  w: number,
  h: number,
  camX: number,
  time: number,
  quality: EffectiveQuality,
) {
  const base = getProceduralSkyBackdrop('bg_citadel_past', w, h);
  if (base) ctx.drawImage(base, 0, 0, w, h);
  else {
    ctx.fillStyle = '#120e22';
    ctx.fillRect(0, 0, w, h);
  }

  const starCount = quality === 'low' ? 22 : 48;
  for (let i = 0; i < starCount; i++) {
    const sx = (((i * 197 - camX * 0.04 + 8000) % w) + w) % w;
    const sy = (i * 89) % (h * 0.62);
    const alpha = 0.22 + 0.46 * (0.5 + 0.5 * Math.sin(time * 1.2 + i * 1.7));
    const s = i % 7 === 0 ? 2.5 : 1.6;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = i % 5 === 0 ? '#dfc085' : '#cfd8df';
    ctx.fillRect(sx, sy, s, s);
  }
  ctx.globalAlpha = 1;

  // Blend the seamless clean upper arch band from original bg_citadel_past.png
  const usedBand = drawCroppedBandParallax(
    ctx,
    img,
    w,
    h,
    camX,
    0.16,
    0.12,
    0.80,
    0.74,
    0.26,
    0.20,
  );

  // Gentle cool-gold/ivory low-contrast playfield separation haze so the dark armored
  // Guardian silhouette reads clearly without washing out Citadel Past's moody twilight!
  const heroHaze = ctx.createLinearGradient(0, h * 0.30, 0, h * 0.90);
  heroHaze.addColorStop(0, 'rgba(222, 206, 174, 0)');
  heroHaze.addColorStop(0.52, 'rgba(218, 200, 166, 0.14)');
  heroHaze.addColorStop(0.84, 'rgba(186, 172, 152, 0.10)');
  heroHaze.addColorStop(1, 'rgba(18, 14, 28, 0)');
  ctx.fillStyle = heroHaze;
  ctx.fillRect(0, h * 0.30, w, h * 0.60);

  // Fallback arches only if original PNG failed to load
  if (!usedBand) {
    const archCount = quality === 'low' ? 3 : 5;
    for (let i = 0; i < archCount; i++) {
      const ax = ((i * 330 - camX * 0.18 + 6000) % (w + 340)) - 170;
      const aw = 140 + (i % 2) * 30;
      const ah = Math.min(h * 0.72, 330 + (i % 3) * 60);
      const ay = h - ah;
      ctx.strokeStyle = 'rgba(201, 162, 94, 0.20)';
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(13, 11, 22, 0.58)';
      ctx.beginPath();
      ctx.moveTo(ax, h);
      ctx.lineTo(ax, ay + aw / 2);
      ctx.arc(ax + aw / 2, ay + aw / 2, Math.max(1, aw / 2), Math.PI, 0);
      ctx.lineTo(ax + aw, h);
      ctx.lineTo(ax + aw - 20, h);
      ctx.lineTo(ax + aw - 20, ay + aw / 2);
      ctx.arc(
        ax + aw / 2,
        ay + aw / 2,
        Math.max(1, aw / 2 - 20),
        0,
        Math.PI,
        true,
      );
      ctx.lineTo(ax + 20, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

export function drawRealmBackground(
  ctx: CanvasRenderingContext2D,
  level: LevelDef,
  timeline: Timeline,
  assets: Record<string, HTMLImageElement | null>,
  viewportW: number,
  viewportH: number,
  camX: number,
  time: number,
  reducedMotion: boolean,
  quality: EffectiveQuality,
  alpha = 1,
) {
  if (alpha <= 0.01) return;
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * alpha;

  const key = timeline === 'present' ? level.bgPresentKey : level.bgPastKey;
  const img = assets[key];
  const biome =
    timeline === 'present'
      ? level.proceduralFallbackPresent
      : level.proceduralFallbackPast;

  if (key === 'bg_sky_present') {
    drawProceduralSkyPresent(ctx, img, viewportW, viewportH, camX, time, quality);
  } else if (key === 'bg_citadel_past') {
    drawProceduralCitadelPast(ctx, img, viewportW, viewportH, camX, time, quality);
  } else {
    const fallback =
      timeline === 'present'
        ? THEME.present.bgFallback
        : THEME.past.bgFallback;
    drawCoverParallaxBackground(
      ctx,
      img,
      viewportW,
      viewportH,
      camX,
      fallback,
      0.22,
    );
  }

  // Soft directional light shafts (skipped on Citadel Past & Sky Present to avoid harsh repeating diagonal bands!)
  if (
    quality === 'high' &&
    !reducedMotion &&
    key !== 'bg_citadel_past' &&
    key !== 'bg_sky_present'
  ) {
    ctx.fillStyle =
      timeline === 'present'
        ? 'rgba(220, 232, 224, 0.025)'
        : 'rgba(218, 184, 122, 0.025)';
    for (let i = 0; i < 2; i++) {
      const sx =
        ((i * 680 - camX * 0.08 + time * 2.8 + 4000) % (viewportW + 520)) - 220;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 110, 0);
      ctx.lineTo(sx - 130, viewportH);
      ctx.lineTo(sx - 240, viewportH);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Keep Citadel Past's atmospheric playfield separation lighter than other dark realms
  const gradeStrip = getGradeStrip(timeline, viewportH);
  if (gradeStrip) {
    const gradeAlpha = key === 'bg_citadel_past' ? 0.34 : 1;
    ctx.globalAlpha = prevAlpha * alpha * gradeAlpha;
    ctx.drawImage(gradeStrip, 0, 0, viewportW, viewportH);
    ctx.globalAlpha = prevAlpha * alpha;
  }

  // Subtle biome-tinted drifting atmospheric dust / autumn leaves
  if (!reducedMotion) {
    const moteCount = quality === 'low' ? 6 : quality === 'medium' ? 14 : 22;
    const isPastLeaf = biome === 'forest' && timeline === 'past';
    const isSkyStreak = biome === 'sky' && quality !== 'low';
    for (let i = 0; i < moteCount; i++) {
      const seed = hash2(i * 1.37);
      const speedX = biome === 'sky' ? 38 + seed * 28 : 8 + seed * 12;
      const driftY = isPastLeaf
        ? 18 + seed * 14
        : -5 + Math.sin(time * 0.8 + i) * 12;
      const mx =
        ((((seed * 1900 + time * speedX - camX * 0.18) % (viewportW + 80)) +
          viewportW +
          80) %
          (viewportW + 80)) -
        40;
      const my =
        ((((i * 97 + time * driftY) % (viewportH + 40)) + viewportH + 40) %
          (viewportH + 40)) -
        20;
      const pulse = 0.22 + 0.36 * (0.5 + 0.5 * Math.sin(time * 1.8 + i * 2.1));

      ctx.globalAlpha = prevAlpha * alpha * pulse;
      if (isPastLeaf) {
        ctx.fillStyle = i % 2 === 0 ? '#a8743c' : '#854d2b';
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(Math.sin(time * 2 + i) * 0.6);
        ctx.fillRect(-3.5, -1.2, 7, 2.4);
        ctx.restore();
      } else if (isSkyStreak) {
        ctx.fillStyle = timeline === 'present' ? '#e8e2d0' : '#cfa86c';
        ctx.fillRect(mx - 12, my, 14, 1.2);
      } else {
        const s = 1.8 + (i % 3) * 1.0;
        ctx.fillStyle =
          timeline === 'present'
            ? biome === 'forest'
              ? '#c5d6b0'
              : '#b5d6d6'
            : biome === 'crystal'
              ? '#c4b0d6'
              : '#dec28c';
        ctx.beginPath();
        ctx.arc(mx, my, s * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.globalAlpha = prevAlpha;
}

/**
 * Traces a naturally bevelled rock/cliff silhouette relative to `(ox, oy)`.
 * Preserves the exact playable collision top edge along `[ox, ox + w]` at `oy`.
 */
function traceOrganicPlatformPath(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  w: number,
  h: number,
  kind: PlatformState['kind'],
  seed: number,
  isFloating: boolean,
) {
  if (kind === 'wall') {
    const r = Math.min(8, w * 0.14);
    ctx.beginPath();
    ctx.moveTo(ox + r, oy);
    ctx.lineTo(ox + w - r, oy);
    ctx.lineTo(ox + w, oy + r * 1.2);
    // Slightly weathered side chips along tall shafts
    const stepY = 48;
    for (let sy = oy + stepY; sy < oy + h - 12; sy += stepY) {
      const n = (hash2(seed + sy * 0.17) - 0.5) * 3.5;
      ctx.lineTo(ox + w + n, sy);
    }
    ctx.lineTo(ox + w, oy + h);
    ctx.lineTo(ox, oy + h);
    for (let sy = oy + h - stepY; sy > oy + 12; sy -= stepY) {
      const n = (hash2(seed + sy * 0.23 + 9) - 0.5) * 3.5;
      ctx.lineTo(ox + n, sy);
    }
    ctx.lineTo(ox, oy + r * 1.2);
    ctx.closePath();
    return;
  }

  if (isFloating) {
    const shoulder = Math.min(22, w * 0.11);
    const bellyDrop = Math.min(26, Math.max(9, h * 0.52));
    const segments = Math.max(4, Math.floor(w / 46));
    ctx.beginPath();
    ctx.moveTo(ox + 3, oy);
    ctx.lineTo(ox + w - 3, oy);
    ctx.lineTo(ox + w + 1.5, oy + 7);
    ctx.lineTo(ox + w - 1, oy + Math.min(h * 0.58, 22));
    ctx.lineTo(ox + w - shoulder * 0.6, oy + h * 0.86);
    for (let i = segments; i >= 0; i--) {
      const t = i / segments;
      const px = ox + shoulder + (w - shoulder * 2) * t;
      const arch = Math.sin(t * Math.PI);
      const strataDip =
        (hash2(seed + i * 3.17) - 0.42) * bellyDrop * 0.52 +
        Math.sin(t * Math.PI * 3 + seed) * 2.5;
      const py = oy + h + arch * bellyDrop * 0.58 + strataDip;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(ox + shoulder * 0.6, oy + h * 0.86);
    ctx.lineTo(ox + 1, oy + Math.min(h * 0.58, 22));
    ctx.lineTo(ox - 1.5, oy + 7);
    ctx.closePath();
    return;
  }

  const corner = Math.min(9, w * 0.06);
  ctx.beginPath();
  ctx.moveTo(ox, oy + corner);
  ctx.lineTo(ox + corner * 0.6, oy);
  ctx.lineTo(ox + w - corner * 0.6, oy);
  ctx.lineTo(ox + w, oy + corner);
  ctx.lineTo(ox + w + 1.5, oy + h + 20);
  ctx.lineTo(ox - 1.5, oy + h + 20);
  ctx.closePath();
}

/**
 * Generates a rich, painterly, realistically weathered terrain slab once into an offscreen
 * canvas. ZERO bright neon green strips, ZERO repetitive sawtooth triangles, ZERO wireframe boxes!
 */
function getCachedPlatformSlab(
  levelNum: number,
  p: PlatformState,
  biome: LevelDef['proceduralFallbackPresent'],
  timeline: Timeline,
  tileImg: HTMLImageElement | null | undefined,
  highContrast: boolean,
  quality: EffectiveQuality,
  seed: number,
  levelHeight: number,
): CachedPlatformSlab | null {
  if (cachedPlatformLevelNum !== levelNum) {
    platformSlabCache.clear();
    ghostSlabCache.clear();
    cachedPlatformLevelNum = levelNum;
  }
  const cacheKey = `${timeline}|${p.id}|${highContrast ? 1 : 0}|${quality}`;
  const existing = platformSlabCache.get(cacheKey);
  if (existing) return existing;
  if (typeof document === 'undefined') return null;

  const pal = BIOME_PALETTES[biome][timeline];
  const isFloating = p.kind === 'bridge' || p.kind === 'moving' || p.h < 90;
  const isGroundedToAbyss = !isFloating && p.y + p.h >= levelHeight - 40;
  const padX = 14;
  const padTop = 8;
  const padBot = isFloating ? 46 : 26;
  const cw = Math.max(8, Math.ceil(p.w + padX * 2));
  const ch = Math.max(8, Math.ceil(p.h + padTop + padBot));

  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const sctx = c.getContext('2d');
  if (!sctx) return null;

  const ox = padX;
  const oy = padTop;

  // 1. Base sculpted weathered stone body
  traceOrganicPlatformPath(sctx, ox, oy, p.w, p.h, p.kind, seed, isFloating);
  const bodyGrad = sctx.createLinearGradient(
    0,
    oy,
    0,
    oy + p.h + (isFloating ? 26 : 18),
  );
  bodyGrad.addColorStop(0, pal.bodyTop);
  bodyGrad.addColorStop(0.28, pal.bodyMid);
  bodyGrad.addColorStop(1, pal.bodyBot);
  sctx.fillStyle = bodyGrad;
  sctx.fill();

  // 2. Clipped multi-layer stonework texture, mortar seams, cracks, mineral grain & weathering
  sctx.save();
  sctx.clip();

  // Blend generated stone tile texture subtly for organic stone relief
  const tilePattern = getStonePattern(sctx, tileImg);
  if (tilePattern && quality !== 'low') {
    sctx.save();
    sctx.globalAlpha = timeline === 'present' ? 0.24 : 0.28;
    sctx.translate(ox - (p.x % 64), oy - (p.y % 64));
    sctx.fillStyle = tilePattern;
    sctx.fillRect(0, 0, p.w + 128, p.h + 128);
    sctx.restore();
  }

  // Irregular staggered ashlar/strata stone courses with per-block value variation
  const courseH = biome === 'crystal' ? 38 : biome === 'temple' || biome === 'citadel' ? 28 : 32;
  const maxCourseY = oy + Math.min(p.h + 24, 240);
  let rowIdx = 0;
  for (let sy = oy + 12; sy < maxCourseY; sy += courseH) {
    rowIdx++;
    const stagger = (rowIdx % 2) * 32 + hash2(seed + rowIdx * 9.3) * 16;

    // Individual subtle stone block tone shifts
    let bx = ox - stagger;
    let colIdx = 0;
    while (bx < ox + p.w + 24) {
      const bw = 46 + hash2(seed + rowIdx * 17 + colIdx * 5.1) * 44;
      const vShift = hash2(seed + rowIdx * 31 + colIdx * 13.7);
      if (vShift > 0.56) {
        sctx.fillStyle = `rgba(244, 236, 218, ${(vShift - 0.56) * 0.14})`;
        sctx.fillRect(bx + 1, sy + 1, bw - 2, courseH - 2);
      } else if (vShift < 0.36) {
        sctx.fillStyle = `rgba(4, 6, 10, ${(0.36 - vShift) * 0.38})`;
        sctx.fillRect(bx + 1, sy + 1, bw - 2, courseH - 2);
      }
      // Faint recessed vertical mortar crevice
      sctx.strokeStyle = pal.mortar;
      sctx.lineWidth = 1.2 + hash2(seed + colIdx * 3.1) * 0.8;
      sctx.beginPath();
      const jx = bx + (hash2(seed + rowIdx * 7 + colIdx * 2) - 0.5) * 3;
      sctx.moveTo(jx, sy);
      sctx.lineTo(jx + (hash2(seed + rowIdx * 11 + colIdx) - 0.5) * 2.5, sy + courseH);
      sctx.stroke();

      // Tiny upper bevel highlight along block shoulder
      if (quality !== 'low' && vShift > 0.45) {
        sctx.fillStyle = 'rgba(240, 232, 214, 0.05)';
        sctx.fillRect(bx + 2, sy + 1.5, Math.max(0, bw - 6), 1.5);
      }
      bx += bw;
      colIdx++;
    }

    // Uneven weathered horizontal bedding seam
    sctx.strokeStyle = pal.mortar;
    sctx.lineWidth = 1.6;
    sctx.beginPath();
    sctx.moveTo(ox - 4, sy);
    for (let sx = ox; sx <= ox + p.w + 8; sx += 34) {
      const wave = (hash2(seed + sx * 0.06 + sy * 0.14) - 0.5) * 4.2;
      sctx.lineTo(sx, sy + wave);
    }
    sctx.stroke();
  }

  // Fine mineral grain / weathered pitting (fast pre-baked specks)
  const speckCount = Math.min(180, Math.floor((p.w * Math.min(p.h, 180)) / 260));
  for (let i = 0; i < speckCount; i++) {
    const sx = ox + hash2(seed + i * 2.71) * p.w;
    const sy = oy + 4 + hash2(seed + i * 5.39) * Math.min(p.h + 10, 210);
    const sz = 1 + hash2(seed + i * 8.13) * 2.0;
    sctx.fillStyle =
      i % 3 === 0 ? 'rgba(242, 234, 216, 0.06)' : 'rgba(6, 8, 12, 0.18)';
    sctx.fillRect(sx, sy, sz, sz);
  }

  // Subtle vertical weathering / moisture runoff streaks down the face
  const streakCount = Math.max(2, Math.floor(p.w / 62));
  for (let i = 0; i < streakCount; i++) {
    const sx = ox + (i + 0.2 + hash2(seed + i * 19.3) * 0.6) * (p.w / streakCount);
    const sw = 4 + hash2(seed + i * 7.7) * 14;
    const sh = Math.min(p.h + 8, 22 + hash2(seed + i * 3.9) * 58);
    const sg = sctx.createLinearGradient(0, oy, 0, oy + sh);
    sg.addColorStop(0, 'rgba(6, 10, 12, 0.30)');
    sg.addColorStop(1, 'rgba(6, 10, 12, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(sx - sw / 2, oy, sw, sh);
  }

  // Biome-authentic inlaid fissures / mineral seams (NO cartoon diamonds!)
  if (biome === 'crystal' && quality !== 'low') {
    sctx.strokeStyle = pal.vein;
    sctx.lineWidth = 1.6;
    const seams = Math.max(2, Math.floor(p.w / 76));
    for (let i = 0; i < seams; i++) {
      const sx = ox + (i + 0.25 + hash2(seed + i * 11) * 0.5) * (p.w / seams);
      const midX = sx + (hash2(seed + i * 7) - 0.5) * 26;
      const midY = oy + 14 + hash2(seed + i * 13) * Math.min(p.h * 0.48, 42);
      const endX = midX + (hash2(seed + i * 17) - 0.5) * 22;
      const endY = Math.min(oy + p.h + 4, midY + 20 + hash2(seed + i * 21) * 34);
      sctx.beginPath();
      sctx.moveTo(sx, oy + 5);
      sctx.lineTo(midX, midY);
      sctx.lineTo(endX, endY);
      sctx.stroke();
    }
  } else if ((biome === 'temple' || biome === 'citadel') && quality !== 'low') {
    // Tasteful recessed horizontal carved frieze groove & tarnished bronze inlay line
    if (p.kind !== 'wall' && p.h >= 38) {
      const friezeY = oy + Math.min(20, p.h * 0.38);
      sctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      sctx.fillRect(ox + 2, friezeY, Math.max(0, p.w - 4), 2.5);
      sctx.fillStyle = pal.vein;
      sctx.fillRect(ox + 6, friezeY + 2.5, Math.max(0, p.w - 12), 1.4);
      // Subtle weathered hairline cracks across frieze
      const cracks = Math.max(1, Math.floor(p.w / 140));
      sctx.strokeStyle = 'rgba(8, 6, 10, 0.45)';
      sctx.lineWidth = 1.1;
      for (let i = 0; i < cracks; i++) {
        const cx = ox + (i + 0.3 + hash2(seed + i * 23) * 0.4) * (p.w / cracks);
        sctx.beginPath();
        sctx.moveTo(cx, oy + 2);
        sctx.lineTo(cx - 4 + hash2(seed + i) * 8, oy + 14);
        sctx.lineTo(cx - 6 + hash2(seed + i * 3) * 12, oy + 28);
        sctx.stroke();
      }
    }
  } else if (biome === 'sky' && timeline === 'past' && quality !== 'low') {
    // Warm ember hairline fissure tucked deep inside dark storm-slate
    sctx.strokeStyle = pal.vein;
    sctx.lineWidth = 1.2;
    const fCount = Math.max(1, Math.floor(p.w / 120));
    for (let i = 0; i < fCount; i++) {
      const fx = ox + (i + 0.35 + hash2(seed + i * 19) * 0.3) * (p.w / fCount);
      sctx.beginPath();
      sctx.moveTo(fx, oy + 10);
      sctx.lineTo(fx + (hash2(seed + i * 5) - 0.5) * 28, oy + Math.min(p.h, 52));
      sctx.stroke();
    }
  }

  // Deep directional bevel shadow along bottom/underside + sides for weighty 2.5D volume
  const underShadow = sctx.createLinearGradient(
    0,
    oy + Math.min(18, p.h * 0.32),
    0,
    oy + p.h + (isFloating ? 26 : 16),
  );
  underShadow.addColorStop(0, 'rgba(0,0,0,0)');
  underShadow.addColorStop(1, 'rgba(3, 5, 9, 0.72)');
  sctx.fillStyle = underShadow;
  sctx.fillRect(ox - 6, oy, p.w + 12, p.h + 32);

  // Inner edge side vignette shading (left lit slightly warmer, right slightly recessed)
  const leftLit = sctx.createLinearGradient(ox, 0, ox + Math.min(20, p.w * 0.2), 0);
  leftLit.addColorStop(0, 'rgba(232, 224, 200, 0.12)');
  leftLit.addColorStop(1, 'rgba(232, 224, 200, 0)');
  sctx.fillStyle = leftLit;
  sctx.fillRect(ox, oy, Math.min(20, p.w * 0.2), p.h + 18);

  const rightShade = sctx.createLinearGradient(
    ox + p.w - Math.min(24, p.w * 0.25),
    0,
    ox + p.w,
    0,
  );
  rightShade.addColorStop(0, 'rgba(4, 6, 10, 0)');
  rightShade.addColorStop(1, 'rgba(4, 6, 10, 0.36)');
  sctx.fillStyle = rightShade;
  sctx.fillRect(
    ox + p.w - Math.min(24, p.w * 0.25),
    oy,
    Math.min(24, p.w * 0.25),
    p.h + 18,
  );

  // Soft warm/cool bevel shelf right below the playable collision lip `oy`
  const lipShade = sctx.createLinearGradient(0, oy, 0, oy + 14);
  lipShade.addColorStop(0, 'rgba(244, 236, 218, 0.08)');
  lipShade.addColorStop(0.35, 'rgba(0, 0, 0, 0.18)');
  lipShade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = lipShade;
  sctx.fillRect(ox, oy, p.w, 14);

  sctx.restore(); // end clip

  // 3. Underneath organic biome details (tapered roots, asymmetric crystal clusters — NO repetitive triangles!)
  if (p.kind !== 'wall' && isFloating && p.kind !== 'moving') {
    if (biome === 'forest') {
      // Tapered gnarled twisting rootlets beneath forest ledges
      const rootCount = Math.max(1, Math.min(4, Math.floor(p.w / 72)));
      for (let r = 0; r < rootCount; r++) {
        const rx = ox + 22 + ((r + hash2(seed + r * 7.3) * 0.45) * (p.w - 44)) / rootCount;
        const rLen = 14 + hash2(seed + r * 13.7) * 24;
        const curve = (hash2(seed + r * 5.9) - 0.5) * 20;
        sctx.strokeStyle = pal.root;
        sctx.lineCap = 'round';
        sctx.lineWidth = 3.2 + hash2(seed + r * 2.3) * 2.4;
        sctx.beginPath();
        sctx.moveTo(rx, oy + p.h - 2);
        sctx.quadraticCurveTo(rx + curve * 0.55, oy + p.h + rLen * 0.45, rx + curve, oy + p.h + rLen);
        sctx.stroke();

        // Subtle moss tip on select roots
        if (hash2(seed + r * 11.1) > 0.45) {
          sctx.strokeStyle = pal.turfDark;
          sctx.lineWidth = 1.6;
          sctx.beginPath();
          sctx.moveTo(rx + curve * 0.7, oy + p.h + rLen * 0.72);
          sctx.lineTo(rx + curve * 1.15, oy + p.h + rLen + 9);
          sctx.stroke();
        }
      }
    } else if (biome === 'crystal' && quality !== 'low') {
      // Asymmetric faceted crystal shard clusters under ledges
      const clusterCount = Math.max(1, Math.floor(p.w / 108));
      for (let i = 0; i < clusterCount; i++) {
        if (hash2(seed + i * 15.3) < 0.25) continue;
        const cx = ox + 30 + ((i + hash2(seed + i * 3.7) * 0.4) * (p.w - 60)) / Math.max(1, clusterCount);
        const shards = 2 + (hash2(seed + i * 8.9) > 0.5 ? 1 : 0);
        for (let s = 0; s < shards; s++) {
          const sx = cx + (s - 1) * 7 + (hash2(seed + i * 11 + s) - 0.5) * 4;
          const sl = 10 + hash2(seed + i * 23 + s * 5) * 18;
          const sw = 3.5 + hash2(seed + i * 7 + s * 3) * 3.5;
          const tilt = (s - 1) * 0.22 + (hash2(seed + s) - 0.5) * 0.14;
          sctx.save();
          sctx.translate(sx, oy + p.h - 2);
          sctx.rotate(tilt);
          sctx.fillStyle =
            timeline === 'present'
              ? 'rgba(72, 146, 154, 0.72)'
              : 'rgba(130, 102, 166, 0.72)';
          sctx.beginPath();
          sctx.moveTo(-sw, 0);
          sctx.lineTo(0, sl);
          sctx.lineTo(sw, 0);
          sctx.closePath();
          sctx.fill();
          sctx.fillStyle = 'rgba(232, 240, 238, 0.22)';
          sctx.beginPath();
          sctx.moveTo(-sw * 0.8, 0);
          sctx.lineTo(-sw * 0.1, sl * 0.85);
          sctx.lineTo(0, 0);
          sctx.closePath();
          sctx.fill();
          sctx.restore();
        }
      }
    }
  }

  // 4. Sculpted subtle dark contour bevel (NO harsh neon cartoon outline)
  traceOrganicPlatformPath(sctx, ox, oy, p.w, p.h, p.kind, seed, isFloating);
  sctx.strokeStyle = highContrast ? pal.rim : 'rgba(8, 10, 14, 0.72)';
  sctx.lineWidth = highContrast ? 2.6 : 1.4;
  sctx.stroke();

  // 5. Organic, smoothly recessed top surface shading (ZERO flat trapezoidal tufts!)
  if (p.kind !== 'wall') {
    if (biome === 'forest') {
      sctx.save();
      traceOrganicPlatformPath(sctx, ox, oy, p.w, p.h, p.kind, seed, isFloating);
      sctx.clip();

      // Continuous soft undulating moss/soil bevel blended organically into upper stone edge
      const soilDepth = Math.min(18, Math.max(8, p.h * 0.3));
      const mossGrad = sctx.createLinearGradient(0, oy, 0, oy + soilDepth);
      mossGrad.addColorStop(0, pal.turf);
      mossGrad.addColorStop(0.45, pal.turfDark);
      mossGrad.addColorStop(1, 'rgba(12, 16, 14, 0)');
      sctx.fillStyle = mossGrad;
      sctx.beginPath();
      sctx.moveTo(ox, oy);
      sctx.lineTo(ox + p.w, oy);
      const segs = Math.max(4, Math.floor(p.w / 32));
      for (let s = segs; s >= 0; s--) {
        const px = ox + (s / segs) * p.w;
        const n = hash2(seed + s * 4.37);
        const py = oy + 5 + n * (soilDepth - 5);
        if (s === segs) {
          sctx.lineTo(px, py);
        } else {
          const prevPx = ox + ((s + 1) / segs) * p.w;
          const midX = (prevPx + px) * 0.5;
          const midY = oy + 5 + hash2(seed + s * 7.13 + 2.1) * (soilDepth - 6);
          sctx.quadraticCurveTo(midX, midY, px, py);
        }
      }
      sctx.closePath();
      sctx.globalAlpha = 0.72;
      sctx.fill();

      // Subtle dappled lichen/sunlight mottling tucked organically into upper stone grain
      const dappleCount = Math.max(4, Math.floor(p.w / 24));
      for (let d = 0; d < dappleCount; d++) {
        const dx = ox + 6 + hash2(seed + d * 9.7) * Math.max(8, p.w - 12);
        const dy = oy + 1.5 + hash2(seed + d * 5.3) * 5.5;
        const rw = 6 + hash2(seed + d * 3.1) * 14;
        const rh = 1.6 + hash2(seed + d * 11.9) * 2.2;
        sctx.globalAlpha = 0.14 + hash2(seed + d * 2.7) * 0.16;
        sctx.fillStyle = d % 3 === 0 ? pal.mossLight : pal.turf;
        sctx.beginPath();
        sctx.ellipse(dx, dy, rw, rh, 0, 0, Math.PI * 2);
        sctx.fill();
      }
      sctx.restore();
    } else if (biome === 'temple' || biome === 'citadel' || biome === 'sky') {
      // Irregular worn dressed cornice cap with chipped joints (no flat uniform bar!)
      let cx = ox + 2;
      let slabIdx = 0;
      while (cx < ox + p.w - 6) {
        const sw = 38 + hash2(seed + slabIdx * 14.3) * 44;
        const clampedW = Math.min(sw, ox + p.w - 2 - cx);
        const capH = 7 + hash2(seed + slabIdx * 7.1) * 3.5;
        sctx.fillStyle = pal.turfDark;
        sctx.fillRect(cx, oy + capH - 1.5, Math.max(0, clampedW - 1.5), 2.5);
        sctx.fillStyle = slabIdx % 2 === 0 ? pal.turf : pal.bevel;
        sctx.fillRect(cx, oy, Math.max(0, clampedW - 1.5), capH - 1);
        // Subtle chipped warm dust drift on top corner
        if (hash2(seed + slabIdx * 5.9) > 0.45) {
          sctx.fillStyle = pal.mossLight;
          sctx.fillRect(cx + 3, oy, Math.min(18, Math.max(0, clampedW - 8)), 1.8);
        }
        // Mortar gap shadow
        sctx.fillStyle = 'rgba(10, 8, 12, 0.52)';
        sctx.fillRect(cx + clampedW - 1.5, oy, 1.5, capH + 1);
        cx += clampedW;
        slabIdx++;
      }
    } else {
      // Crystal Depths: subtly bevelled wet basalt ledge with faint mineral glint flecks
      const capH = 5.5;
      const capGrad = sctx.createLinearGradient(0, oy, 0, oy + capH + 2);
      capGrad.addColorStop(0, pal.turf);
      capGrad.addColorStop(1, 'rgba(10, 16, 22, 0)');
      sctx.fillStyle = capGrad;
      sctx.fillRect(ox + 2, oy, Math.max(0, p.w - 4), capH + 2);
    }
  }

  // 6. Refined directional top-edge rim light aligned to exact collision surface `oy`
  // Soft warm daylight/moonlight value shift (NOT neon cyan/green!) so playability is effortless
  const rimH = highContrast ? 3.4 : 2.0;
  const rimGrad = sctx.createLinearGradient(ox, oy, ox + p.w, oy);
  rimGrad.addColorStop(0, 'rgba(240, 232, 212, 0.08)');
  rimGrad.addColorStop(0.08, pal.rim);
  rimGrad.addColorStop(0.92, pal.rim);
  rimGrad.addColorStop(1, 'rgba(240, 232, 212, 0.08)');
  sctx.globalAlpha = highContrast ? 0.94 : 0.62;
  sctx.fillStyle = rimGrad;
  sctx.fillRect(ox + 2, oy, Math.max(0, p.w - 4), rimH);
  sctx.globalAlpha = 1;

  // Moving platform weathered bronze mounting brackets (replaces giant triangle chevron)
  if (p.kind === 'moving') {
    const brass = '#a6854d';
    const brassHi = '#d6b67c';
    sctx.fillStyle = brass;
    sctx.fillRect(ox + 1, oy + 4, 5, Math.max(10, p.h - 10));
    sctx.fillRect(ox + p.w - 6, oy + 4, 5, Math.max(10, p.h - 10));
    sctx.fillStyle = brassHi;
    sctx.fillRect(ox + 2, oy + 6, 2, 3);
    sctx.fillRect(ox + p.w - 4, oy + 6, 2, 3);
    // Subtle inlaid directional brass pip in center
    const mx = ox + p.w / 2;
    const my = oy + Math.min(p.h * 0.56, 24);
    sctx.fillStyle = 'rgba(20, 18, 16, 0.55)';
    sctx.fillRect(mx - 18, my - 2, 36, 4);
    sctx.fillStyle = brassHi;
    sctx.fillRect(mx - 12, my - 1, 24, 2);
  }

  const slab: CachedPlatformSlab = {
    canvas: c,
    padX,
    padTop,
    bodyBot: pal.bodyBot,
    isGroundedToAbyss,
  };
  setBoundedCache(platformSlabCache, cacheKey, slab);
  return slab;
}

/**
 * Generates a ghostly, translucent spectral silhouette built directly from the opposite
 * timeline's actual sculpted platform slab!
 * ZERO yellow dashed rectangles, ZERO wireframe outlines, ZERO diamond markers!
 */
function getCachedGhostSlab(
  levelNum: number,
  p: PlatformState,
  biome: LevelDef['proceduralFallbackPresent'],
  platformTimeline: Timeline,
  tileImg: HTMLImageElement | null | undefined,
  highContrast: boolean,
  quality: EffectiveQuality,
  seed: number,
  levelHeight: number,
): CachedPlatformSlab | null {
  if (cachedPlatformLevelNum !== levelNum) {
    platformSlabCache.clear();
    ghostSlabCache.clear();
    cachedPlatformLevelNum = levelNum;
  }
  const cacheKey = `ghost|${platformTimeline}|${p.id}|${highContrast ? 1 : 0}|${quality}`;
  const existing = ghostSlabCache.get(cacheKey);
  if (existing) return existing;

  const baseSlab = getCachedPlatformSlab(
    levelNum,
    p,
    biome,
    platformTimeline,
    tileImg,
    false,
    quality,
    seed,
    levelHeight,
  );
  if (!baseSlab || typeof document === 'undefined') return null;

  const cw = baseSlab.canvas.width;
  const ch = baseSlab.canvas.height;
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const gctx = c.getContext('2d');
  if (!gctx) return null;

  // 1. Copy exact sculpted opposite-timeline rock/moss silhouette
  gctx.drawImage(baseSlab.canvas, 0, 0);

  // 2. Apply cool misty silver-verdigris wash (Present echo) or antique amber-gold wash (Past echo)
  gctx.globalCompositeOperation = 'source-atop';
  const tintGrad = gctx.createLinearGradient(0, baseSlab.padTop, 0, ch);
  if (platformTimeline === 'present') {
    tintGrad.addColorStop(0, highContrast ? 'rgba(182, 228, 226, 0.96)' : 'rgba(154, 212, 212, 0.92)');
    tintGrad.addColorStop(0.35, 'rgba(92, 162, 166, 0.80)');
    tintGrad.addColorStop(1, 'rgba(46, 98, 108, 0.42)');
  } else {
    tintGrad.addColorStop(0, highContrast ? 'rgba(242, 212, 152, 0.96)' : 'rgba(222, 186, 122, 0.92)');
    tintGrad.addColorStop(0.35, 'rgba(184, 140, 82, 0.78)');
    tintGrad.addColorStop(1, 'rgba(104, 72, 42, 0.40)');
  }
  gctx.fillStyle = tintGrad;
  gctx.fillRect(0, 0, cw, ch);

  // 3. Softly dissolve the lower underside edge so the echo floats ethereally in memory
  gctx.globalCompositeOperation = 'destination-in';
  const fadeGrad = gctx.createLinearGradient(0, baseSlab.padTop - 2, 0, ch);
  fadeGrad.addColorStop(0, 'rgba(255,255,255,0.98)');
  fadeGrad.addColorStop(0.28, 'rgba(255,255,255,0.74)');
  fadeGrad.addColorStop(0.72, 'rgba(255,255,255,0.28)');
  fadeGrad.addColorStop(1, 'rgba(255,255,255,0.0)');
  gctx.fillStyle = fadeGrad;
  gctx.fillRect(0, 0, cw, ch);

  // 4. Refined crisp spectral edge sheen/rim luminance along the exact playable top lip (no box stroke!)
  gctx.globalCompositeOperation = 'source-over';
  const ox = baseSlab.padX;
  const oy = baseSlab.padTop;
  // Soft inner edge bloom strictly beneath the playable top lip for at-a-glance readability
  const lipGlow = gctx.createLinearGradient(0, oy, 0, oy + (highContrast ? 14 : 11));
  if (platformTimeline === 'present') {
    lipGlow.addColorStop(0, 'rgba(176, 244, 240, 0.62)');
    lipGlow.addColorStop(0.35, 'rgba(116, 206, 204, 0.24)');
    lipGlow.addColorStop(1, 'rgba(92, 168, 172, 0)');
  } else {
    lipGlow.addColorStop(0, 'rgba(255, 228, 164, 0.68)');
    lipGlow.addColorStop(0.35, 'rgba(222, 172, 96, 0.26)');
    lipGlow.addColorStop(1, 'rgba(184, 134, 68, 0)');
  }
  gctx.fillStyle = lipGlow;
  gctx.fillRect(ox + 1, oy, Math.max(0, p.w - 2), highContrast ? 14 : 11);

  const lipGrad = gctx.createLinearGradient(ox, oy, ox + p.w, oy);
  const lipCore =
    platformTimeline === 'present'
      ? 'rgba(228, 255, 252, 0.98)'
      : 'rgba(255, 240, 198, 0.98)';
  const lipEdge =
    platformTimeline === 'present'
      ? 'rgba(154, 222, 222, 0.20)'
      : 'rgba(228, 186, 114, 0.20)';
  lipGrad.addColorStop(0, lipEdge);
  lipGrad.addColorStop(0.08, lipCore);
  lipGrad.addColorStop(0.92, lipCore);
  lipGrad.addColorStop(1, lipEdge);
  gctx.fillStyle = lipGrad;
  gctx.fillRect(ox + 1, oy, Math.max(0, p.w - 2), highContrast ? 4.0 : 3.0);

  const ghostSlab: CachedPlatformSlab = {
    canvas: c,
    padX: baseSlab.padX,
    padTop: baseSlab.padTop,
    bodyBot: baseSlab.bodyBot,
    isGroundedToAbyss: baseSlab.isGroundedToAbyss,
  };
  setBoundedCache(ghostSlabCache, cacheKey, ghostSlab);
  return ghostSlab;
}

function drawOrnateGate(
  ctx: CanvasRenderingContext2D,
  p: PlatformState,
  highContrast: boolean,
) {
  const slideOffset = p.openProgress * (p.h - 14);
  const gx = Math.round(p.x);
  const gy = Math.round(p.y - slideOffset);
  const gw = p.w;
  const gh = p.h;
  // Strictly derived from exact collision source of truth (never disagree with getGateCollisionRect!)
  const open = isGateOpen(p);
  const seamColor = open
    ? 'rgba(110, 214, 154, 0.90)'
    : 'rgba(209, 162, 86, 0.78)';

  // Deep wrought-stone gate frame
  ctx.fillStyle = '#1c1f24';
  ctx.fillRect(gx, gy, gw, gh);

  // Recessed carved door paneling
  ctx.fillStyle = '#292e36';
  ctx.fillRect(gx + 6, gy + 8, Math.max(0, gw - 12), Math.max(0, gh - 16));
  ctx.fillStyle = '#171a1f';
  ctx.fillRect(gx + 10, gy + 14, Math.max(0, gw - 20), Math.max(0, gh - 28));

  // Horizontal forged antique-bronze straps & tiny rivets
  const strapColor = '#7d6846';
  const strapHi = '#b59a69';
  const strapCount = Math.max(2, Math.floor(gh / 68));
  for (let i = 0; i < strapCount; i++) {
    const sy = gy + 24 + (i * (gh - 48)) / Math.max(1, strapCount - 1);
    ctx.fillStyle = strapColor;
    ctx.fillRect(gx + 2, sy - 4, gw - 4, 8);
    ctx.fillStyle = strapHi;
    ctx.fillRect(gx + 4, sy - 3, gw - 8, 1.8);
    ctx.fillStyle = '#211c16';
    ctx.fillRect(gx + 6, sy - 1, 2.5, 2.5);
    ctx.fillRect(gx + gw - 8.5, sy - 1, 2.5, 2.5);
  }

  // Central carved rune channel (emerald strictly when UNSEALED / passable, amber when SEALED!)
  ctx.fillStyle = 'rgba(8, 10, 14, 0.7)';
  ctx.fillRect(gx + gw / 2 - 3.5, gy + 14, 7, Math.max(0, gh - 28));
  ctx.fillStyle = seamColor;
  ctx.fillRect(gx + gw / 2 - 1.5, gy + 18, 3, Math.max(0, gh - 36));

  // Tarnished bronze capstones
  ctx.fillStyle = '#8c7247';
  ctx.fillRect(gx - 2, gy, gw + 4, 5);
  ctx.fillRect(gx - 2, gy + gh - 5, gw + 4, 5);

  if (highContrast) {
    ctx.strokeStyle = open ? '#9ed4b2' : '#dec085';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(gx + 1, gy + 1, gw - 2, gh - 2);
  }

  // Compact mutually exclusive SEALED / UNSEALED badge above doorway lintel
  const badgeText = open ? 'UNSEALED' : 'SEALED';
  const badgeCx = p.x + p.w / 2;
  const badgeY = p.y - 12;
  ctx.save();
  ctx.font = `700 9px ${THEME.fontUI}`;
  ctx.textAlign = 'center';
  const bw = 62;
  ctx.fillStyle = open ? 'rgba(10, 28, 20, 0.86)' : 'rgba(26, 18, 10, 0.86)';
  ctx.fillRect(badgeCx - bw / 2, badgeY - 10, bw, 14);
  ctx.strokeStyle = open ? 'rgba(110, 214, 154, 0.78)' : 'rgba(218, 170, 92, 0.72)';
  ctx.lineWidth = 1;
  ctx.strokeRect(badgeCx - bw / 2, badgeY - 10, bw, 14);
  ctx.fillStyle = open ? '#b8f2cf' : '#f5dca4';
  ctx.fillText(badgeText, badgeCx, badgeY);
  ctx.restore();
}

export function renderWorld(data: RenderContextData) {
  const {
    ctx,
    viewportW,
    viewportH,
    zoom,
    camX,
    camY,
    time,
    timeline,
    level,
    assets,
    sprites,
    platforms,
    platformById,
    blocks,
    plates,
    prisms,
    pylons,
    beams,
    hazards,
    checkpoints,
    collectibles,
    loreTablets,
    portal,
    enemies,
    boss,
    player,
    playerGroundY,
    projectiles,
    particles,
    floatingTexts,
    afterimages,
    shockwaves,
    shiftFlashTimer,
    hintHighlightTimer,
    shakeX,
    shakeY,
    reducedMotion,
    highContrast,
    quality,
    ambientOnly,
  } = data;

  const blend =
    typeof data.timelineBlend === 'number'
      ? Math.max(0, Math.min(1, data.timelineBlend))
      : timeline === 'past'
        ? 1
        : 0;
  const isTransitioning = blend > 0.01 && blend < 0.99;

  ctx.imageSmoothingEnabled = true;

  // 1. Edge-to-edge fullscreen parallax backdrop with silky timeline cross-fade!
  // Skip drawing the hidden Present layer once fully transitioned into Past (2x fill-rate win!)
  if (blend < 0.99) {
    drawRealmBackground(
      ctx,
      level,
      'present',
      assets,
      viewportW,
      viewportH,
      camX,
      time,
      reducedMotion,
      quality,
      1,
    );
  }
  if (blend > 0.01) {
    drawRealmBackground(
      ctx,
      level,
      'past',
      assets,
      viewportW,
      viewportH,
      camX,
      time,
      reducedMotion,
      quality,
      blend,
    );
  }

  if (ambientOnly) {
    const vig = getVignetteOverlay(viewportW, viewportH);
    if (vig) ctx.drawImage(vig, 0, 0, viewportW, viewportH);
    return;
  }

  const viewW = viewportW / zoom;
  const viewH = viewportH / zoom;
  const biome =
    timeline === 'present'
      ? level.proceduralFallbackPresent
      : level.proceduralFallbackPast;

  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.translate(-Math.round(camX - shakeX), -Math.round(camY - shakeY));

  const viewLeft = camX - 180;
  const viewRight = camX + viewW + 180;
  const viewTop = camY - 160;
  const viewBottom = camY + viewH + 220;

  const presentTile = assets['stone_block_present'];
  const pastTile = assets['stone_block_past'];

  // Grounded carved stone rune-channel pips embedded directly along the supporting ledge surface
  // (ZERO detached curved turquoise arcs floating across open air/background trees!)
  const drawFloorRuneChannel = (
    srcX: number,
    floorY: number,
    gate: PlatformState,
    lit: boolean,
  ) => {
    const showDormantHint = hintHighlightTimer > 0;
    if (!lit && !showDormantHint) return;
    const dstX = gate.x + gate.w / 2;
    const startX = Math.min(srcX, dstX);
    const endX = Math.max(srcX, dstX);
    const span = endX - startX;
    if (span < 12) return;
    const channelY = Math.round(floorY) + 7;

    ctx.save();
    // Recessed carved stone groove along platform face
    ctx.fillStyle = 'rgba(6, 10, 14, 0.55)';
    ctx.fillRect(startX, channelY - 1.5, span, 3);

    const pipCount = Math.max(3, Math.floor(span / 28));
    const dir = dstX >= srcX ? 1 : -1;
    const wavePos = ((time * (lit ? 2.6 : 1.1)) % 1 + 1) % 1;
    for (let k = 0; k < pipCount; k++) {
      const frac = k / Math.max(1, pipCount - 1);
      const px = startX + frac * span;
      const orderedFrac = dir > 0 ? frac : 1 - frac;
      const distWave = Math.abs(orderedFrac - wavePos);
      const pulse = Math.max(0, 1 - distWave * 4.5);
      const alpha = lit ? 0.35 + pulse * 0.55 : 0.16 + pulse * 0.32;
      ctx.fillStyle = lit
        ? `rgba(148, 214, 178, ${alpha})`
        : `rgba(214, 178, 108, ${alpha})`;
      ctx.fillRect(px - 3, channelY - 1, 6, 2);
      if (lit && pulse > 0.45 && quality === 'high') {
        drawGlow(ctx, 'emerald', px, channelY, 7, pulse * 0.42);
      }
    }
    ctx.restore();
  };

  // 2. Sculpted Solid Terrain Slabs + True Ghostly Spectral Silhouettes (smooth timelineBlend!)
  const pal = BIOME_PALETTES[biome][timeline];
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (
      p.x + p.w < viewLeft ||
      p.x > viewRight ||
      p.y + p.h < viewTop ||
      p.y > viewBottom
    ) {
      continue;
    }

    if (p.kind === 'gate') {
      drawOrnateGate(ctx, p, highContrast);
      continue;
    }

    // Subtle boarding & end-stop travel rail indicator behind horizontal moving lifts
    if (p.kind === 'moving' && p.moveAxis === 'x' && p.moveRange && p.moveRange > 0) {
      const railLeft = Math.round(p.ox - p.moveRange);
      const railRight = Math.round(p.ox + p.moveRange + p.w);
      const railY = Math.round(p.y + p.h * 0.52);
      ctx.save();
      ctx.fillStyle = 'rgba(14, 18, 24, 0.42)';
      ctx.fillRect(railLeft, railY - 2, railRight - railLeft, 4);
      ctx.fillStyle = 'rgba(214, 182, 124, 0.48)';
      ctx.fillRect(railLeft, railY - 1, railRight - railLeft, 2);
      // End-stop dwell bumper brackets
      ctx.fillStyle = 'rgba(222, 192, 133, 0.85)';
      ctx.fillRect(railLeft - 2, railY - 9, 4, 18);
      ctx.fillRect(railRight - 2, railY - 9, 4, 18);
      ctx.fillStyle = 'rgba(12, 16, 22, 0.72)';
      ctx.fillRect(railLeft - 1, railY - 7, 2, 14);
      ctx.fillRect(railRight - 1, railY - 7, 2, 14);
      ctx.restore();
    }

    const seed = i * 17.3 + 3.1;
    // How "solid" is this platform visually right now (0..1)?
    const solidWeight =
      p.timeline === 'both'
        ? 1
        : p.timeline === 'present'
          ? 1 - blend
          : blend;

    const platformTimeline: Timeline =
      p.timeline === 'both' ? timeline : p.timeline;
    const tileImg = platformTimeline === 'present' ? presentTile : pastTile;

    // Ghost silhouette pass (whenever platform is inactive OR mid-transition cross-fade)
    if (solidWeight < 0.99) {
      const ghostSlab = getCachedGhostSlab(
        level.levelNumber,
        p,
        biome,
        platformTimeline,
        tileImg,
        highContrast,
        quality,
        seed,
        level.height,
      );
      if (ghostSlab) {
        // Clear, unmistakable breathing opacity for intangible echo ledges (~0.32 - 0.48)
        const breath = reducedMotion
          ? 0.40
          : 0.32 + 0.09 * Math.sin(time * 2.3 + i * 1.15);
        const targetGhostAlpha = highContrast
          ? Math.max(0.54, breath + 0.18)
          : breath;
        const gAlpha = targetGhostAlpha * (1 - solidWeight) + solidWeight * (1 - solidWeight) * 0.45;
        if (gAlpha > 0.02) {
          const prevAlpha = ctx.globalAlpha;
          ctx.globalAlpha = prevAlpha * Math.min(0.92, gAlpha);
          ctx.drawImage(
            ghostSlab.canvas,
            Math.round(p.x - ghostSlab.padX),
            Math.round(p.y - ghostSlab.padTop),
          );
          ctx.globalAlpha = prevAlpha;
        }

        // Refined shimmering luminance along the top playable lip of inactive echo platforms
        if (solidWeight < 0.55) {
          const lipVis = (1 - solidWeight) * (highContrast ? 0.92 : 0.72);
          const sheenWave = reducedMotion
            ? 0.5
            : ((time * 0.55 + i * 0.37) % 1 + 1) % 1;
          const sheenX = p.x + sheenWave * p.w;
          const sheenW = Math.min(72, p.w * 0.45);
          const prevAlpha = ctx.globalAlpha;
          ctx.save();
          ctx.beginPath();
          ctx.rect(p.x + 1, p.y - 1.5, Math.max(0, p.w - 2), 4.5);
          ctx.clip();
          ctx.globalAlpha = prevAlpha * lipVis;
          ctx.fillStyle =
            platformTimeline === 'present' ? '#b8f2ee' : '#f8dba0';
          ctx.fillRect(p.x + 1, p.y, Math.max(0, p.w - 2), highContrast ? 3.2 : 2.2);
          const sheenGrad = ctx.createLinearGradient(
            sheenX - sheenW / 2,
            p.y,
            sheenX + sheenW / 2,
            p.y,
          );
          sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
          sheenGrad.addColorStop(
            0.5,
            platformTimeline === 'present'
              ? 'rgba(232,255,253,0.95)'
              : 'rgba(255,248,218,0.95)',
          );
          sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sheenGrad;
          ctx.fillRect(sheenX - sheenW / 2, p.y - 0.5, sheenW, 3.6);
          ctx.restore();
          ctx.globalAlpha = prevAlpha;
        }

        // Delicate rising spectral motes quietly drifting off echo platform lip
        if (!reducedMotion && quality !== 'low' && solidWeight < 0.65) {
          const moteKey: GlowKey =
            platformTimeline === 'present' ? 'verdigris' : 'gold';
          const moteCap = quality === 'high' ? 4 : 2;
          const moteCount = Math.min(moteCap, Math.max(1, Math.floor(p.w / 72)));
          for (let m = 0; m < moteCount; m++) {
            const mSeed = hash2(seed + m * 6.7);
            const cycle = (time * (0.28 + mSeed * 0.22) + mSeed * 3.1) % 1;
            const mx =
              p.x +
              12 +
              mSeed * Math.max(8, p.w - 24) +
              Math.sin(time * 1.4 + m * 2.3 + i) * 5;
            const my = p.y + 4 - cycle * 26;
            const fade = Math.sin(cycle * Math.PI) * (1 - solidWeight) * (highContrast ? 0.78 : 0.56);
            drawGlow(ctx, moteKey, mx, my, 4.5 + (m % 2) * 2.2, fade);
          }
        }
      }
    }

    // Solid sculpted slab pass
    if (solidWeight > 0.02) {
      const slab = getCachedPlatformSlab(
        level.levelNumber,
        p,
        biome,
        platformTimeline,
        tileImg,
        highContrast,
        quality,
        seed,
        level.height,
      );
      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = prevAlpha * solidWeight;

      if (slab) {
        if (slab.isGroundedToAbyss && p.y + p.h < viewBottom) {
          ctx.fillStyle = slab.bodyBot;
          ctx.fillRect(
            Math.round(p.x - 2),
            Math.round(p.y + p.h - 4),
            p.w + 4,
            viewBottom - (p.y + p.h) + 60,
          );
        }
        ctx.drawImage(
          slab.canvas,
          Math.round(p.x - slab.padX),
          Math.round(p.y - slab.padTop),
        );
      } else {
        ctx.fillStyle = pal.bodyMid;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = pal.rim;
        ctx.fillRect(p.x, p.y, p.w, 2.2);
      }

      // Soft harmonic shimmer along top lip ONLY while mid-transition solidifying/dissolving
      if (isTransitioning && p.timeline !== 'both') {
        const pulseA = Math.sin(solidWeight * Math.PI) * 0.42;
        ctx.globalAlpha = prevAlpha * pulseA;
        ctx.fillStyle =
          p.timeline === 'present' ? '#b8e0dc' : '#e5c98e';
        ctx.fillRect(p.x + 2, p.y - 0.5, Math.max(0, p.w - 4), 2.5);
      }

      // Subtle animated hanging vines trailing beneath static floating ledges
      const isFloating = p.kind === 'bridge' || p.kind === 'moving' || p.h < 90;
      if (
        isFloating &&
        p.kind !== 'moving' &&
        quality === 'high' &&
        (biome === 'forest' || biome === 'temple')
      ) {
        const vineCount = Math.min(3, Math.floor(p.w / 92));
        ctx.strokeStyle = pal.vine;
        ctx.lineWidth = biome === 'forest' ? 1.6 : 1.2;
        for (let v = 0; v < vineCount; v++) {
          const vx =
            p.x +
            26 +
            (v + hash2(seed + v * 4.3) * 0.35) *
              ((p.w - 52) / Math.max(1, vineCount));
          const vLen = 18 + hash2(i * 11 + v * 5.7) * 32;
          const sway = reducedMotion ? 0 : Math.sin(time * 1.4 + i + v * 1.9) * 4.5;
          ctx.beginPath();
          ctx.moveTo(vx, p.y + p.h + 2);
          ctx.quadraticCurveTo(
            vx + sway * 0.45,
            p.y + p.h + vLen * 0.5,
            vx + sway,
            p.y + p.h + vLen,
          );
          ctx.stroke();
        }
      }

      ctx.globalAlpha = prevAlpha;
    }
  }

  // 3. Echo portal at spawn (grounded flush on platform.y + soft atmospheric glow)
  if (portal && portal.x + portal.w >= viewLeft && portal.x <= viewRight) {
    const px = Math.round(portal.x);
    const py = Math.round(portal.y);
    const baseY = py + portal.h;
    drawGroundedShadow(
      ctx,
      timeline,
      px + portal.w / 2,
      portal.w * 0.86,
      portal.h,
      baseY,
      platforms,
      quality,
      baseY,
    );
    if (quality !== 'low') {
      drawGlow(
        ctx,
        timeline === 'present' ? 'verdigris' : 'gold',
        px + portal.w / 2,
        py + portal.h * 0.52,
        68,
        0.30,
      );
    }
    sprites.portal.draw(ctx, portal.animState, px, py, portal.w, portal.h, assets);
  }

  // 4. Corruption thorn hazards (organic grounded root shadow + restrained crimson-ember glow)
  for (let hIdx = 0; hIdx < hazards.length; hIdx++) {
    const hz = hazards[hIdx];
    if (hz.x + hz.w < viewLeft || hz.x > viewRight) continue;
    const active = hz.timeline === 'both' || hz.timeline === timeline;
    const hx = Math.round(hz.x);
    const hy = Math.round(hz.y);
    ctx.globalAlpha = active ? 1 : 0.22;
    if (active) {
      drawGroundedShadow(
        ctx,
        timeline,
        hx + hz.w / 2,
        hz.w * 0.96,
        24,
        hy + hz.h,
        platforms,
        quality,
        hy + hz.h,
      );
      // Dark earthy base root crease so thorns emerge naturally from rock
      ctx.fillStyle = 'rgba(18, 8, 12, 0.72)';
      ctx.fillRect(hx + 2, hy + hz.h - 4, Math.max(0, hz.w - 4), 5);
      // Subtle crimson-ember underglow stamps (never a rigid red line!)
      const emberCount = Math.max(1, Math.floor(hz.w / 56));
      const pulse = 0.20 + 0.12 * Math.sin(time * 3.8 + hIdx);
      for (let e = 0; e < emberCount; e++) {
        const ex = hx + (e + 0.5) * (hz.w / emberCount);
        drawGlow(ctx, 'crimson', ex, hy + hz.h - 10, 32, pulse);
      }
    }
    const segW = 70;
    const segs = Math.max(1, Math.ceil(hz.w / segW));
    const sw = hz.w / segs;
    for (let i = 0; i < segs; i++) {
      sprites.thorns.draw(ctx, hz.animState, hx + i * sw, hy + 3, sw, hz.h, assets);
    }
    ctx.globalAlpha = 1;
  }

  // 5. Pressure plates (flush grounded stone mechanism + embedded floor rune channel)
  for (let i = 0; i < plates.length; i++) {
    const pl = plates[i];
    if (pl.x + pl.w < viewLeft || pl.x > viewRight) continue;
    const px = Math.round(pl.x);
    const py = Math.round(pl.y);
    const surfaceY = py + pl.h;
    const gate = platformById.get(pl.targetGateId);
    if (gate) {
      drawFloorRuneChannel(px + pl.w / 2, surfaceY, gate, pl.active);
    }
    drawGroundedShadow(
      ctx,
      timeline,
      px + pl.w / 2,
      pl.w * 0.90,
      14,
      surfaceY,
      platforms,
      quality,
      surfaceY,
    );
    const plateDepress = pl.active ? 2 : 0;
    sprites.plate.draw(ctx, pl.animState, px, py + plateDepress, pl.w, pl.h, assets);
    if (pl.active) {
      drawGlow(ctx, 'emerald', px + pl.w / 2, surfaceY - 4, 34, 0.32);
    } else {
      if (pl.requiresBlock) {
        // Subtle diegetic carved monolith icon indicating heavy block weight required
        const icx = px + pl.w / 2;
        const icy = py - 8 + Math.sin(time * 2.4 + i) * 1.5;
        ctx.save();
        ctx.strokeStyle = 'rgba(222, 192, 133, 0.65)';
        ctx.fillStyle = 'rgba(26, 22, 18, 0.62)';
        ctx.lineWidth = 1.2;
        ctx.fillRect(icx - 7, icy - 7, 14, 14);
        ctx.strokeRect(icx - 7, icy - 7, 14, 14);
        ctx.fillStyle = 'rgba(222, 192, 133, 0.72)';
        ctx.fillRect(icx - 3, icy - 3, 6, 6);
        ctx.restore();
      }
      if (hintHighlightTimer > 0) {
        const a = 0.28 + 0.20 * Math.sin(time * 4.5);
        drawGlow(ctx, 'gold', px + pl.w / 2, surfaceY - 12, 30, a);
      }
    }
  }

  // 6. Lore tablets (rock-solid grounded + soft warm Aether wisp orb hint)
  for (let i = 0; i < loreTablets.length; i++) {
    const lt = loreTablets[i];
    if (lt.x + lt.w < viewLeft || lt.x > viewRight) continue;
    const lx = Math.round(lt.x);
    const ly = Math.round(lt.y);
    const surfaceY = ly + lt.h;
    drawGroundedShadow(
      ctx,
      timeline,
      lx + lt.w / 2,
      lt.w * 0.92,
      lt.h,
      surfaceY,
      platforms,
      quality,
      surfaceY,
    );
    if (!lt.read && quality !== 'low') {
      drawGlow(ctx, 'gold', lx + lt.w / 2, ly + lt.h * 0.44, 36, 0.28);
    }
    sprites.lore.draw(ctx, lt.animState, lx, ly, lt.w, lt.h, assets);
    if (!lt.read) {
      const wy = ly - 10 + Math.sin(time * 2.6 + i) * 3.5;
      drawGlow(ctx, 'gold', lx + lt.w / 2, wy, 12, 0.72);
      ctx.fillStyle = 'rgba(248, 240, 218, 0.9)';
      ctx.beginPath();
      ctx.arc(lx + lt.w / 2, wy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 7. Checkpoint lanterns (warm flickering dual-layer candle/aether bloom)
  for (let i = 0; i < checkpoints.length; i++) {
    const cp = checkpoints[i];
    if (cp.x + cp.w < viewLeft || cp.x > viewRight) continue;
    const cx = Math.round(cp.x);
    const cy = Math.round(cp.y);
    const surfaceY = cy + cp.h;
    drawGroundedShadow(
      ctx,
      timeline,
      cx + cp.w / 2,
      cp.w * 0.88,
      cp.h,
      surfaceY,
      platforms,
      quality,
      surfaceY,
    );
    if (cp.lit) {
      const flicker = 0.92 + 0.08 * Math.sin(time * 7.2 + i * 2.1);
      drawGlow(ctx, 'verdigris', cx + cp.w / 2, cy + 26, 68 * flicker, 0.42);
      drawGlow(ctx, 'gold', cx + cp.w / 2, cy + 26, 34 * flicker, 0.54);
    } else if (quality !== 'low') {
      // Subtle unlit pilot spark inviting the player to walk past and kindle this checkpoint
      const pilot = 0.16 + 0.10 * Math.sin(time * 3.4 + i * 1.7);
      drawGlow(ctx, 'amber', cx + cp.w / 2, cy + 28, 22, pilot);
    }
    sprites.lantern.draw(ctx, cp.animState, cx, cy, cp.w, cp.h, assets);
  }

  // 8. Conduit pylons & Mirror prisms (tapered antique-brass sight vane, embedded floor rune channel)
  for (let i = 0; i < pylons.length; i++) {
    const py = pylons[i];
    if (py.x + py.w < viewLeft || py.x > viewRight) continue;
    const x = Math.round(py.x);
    const y = Math.round(py.y);
    const surfaceY = y + py.h;
    const gate = platformById.get(py.targetGateId);
    if (gate) {
      drawFloorRuneChannel(x + py.w / 2, surfaceY, gate, py.powered);
    }
    drawGroundedShadow(
      ctx,
      timeline,
      x + py.w / 2,
      py.w * 0.92,
      py.h,
      surfaceY,
      platforms,
      quality,
      surfaceY,
    );
    const isBeamPowered = Boolean(py.beamPowered);
    const pulseRem = Math.max(0, py.pulseRemaining ?? 0);
    const isPulseBypass = !isBeamPowered && pulseRem > 0;
    const orbX = x + py.w / 2;
    const orbY = y + py.h * 0.36;

    if (isBeamPowered) {
      // Steady continuous calm emerald glow for permanent beam power
      drawGlow(ctx, 'emerald', orbX, orbY, 64, 0.58);
      drawGlow(ctx, 'ivory', orbX, orbY, 20, 0.50);
    } else if (isPulseBypass) {
      // Pulsing amber-teal aura distinctly signifying temporary pulse bypass
      const flicker = 0.8 + 0.2 * Math.sin(time * 10);
      drawGlow(ctx, 'cyan', orbX, orbY, 50 * flicker, 0.48);
    }
    sprites.pylon.draw(ctx, py.animState, x, y, py.w, py.h, assets);

    // Crisp radial timer ring + vertical drain bar when temporarily bypassed via Aether Pulse
    if (isPulseBypass) {
      const ratio = Math.max(0, Math.min(1, pulseRem / PYLON_PULSE_DURATION));
      const ringR = 26;
      ctx.save();
      ctx.strokeStyle = 'rgba(10, 14, 22, 0.72)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(orbX, orbY, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = ratio > 0.35 ? '#6ee7b7' : '#fbbf24';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(orbX, orbY, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();

      // Side vertical drain bar
      const barX = x + py.w + 6;
      const barY = y + 18;
      const barH = 54;
      ctx.fillStyle = 'rgba(10, 14, 22, 0.82)';
      ctx.fillRect(barX, barY, 5, barH);
      const fillH = Math.max(0, (barH - 2) * ratio);
      ctx.fillStyle = ratio > 0.35 ? '#56b8b0' : '#f59e0b';
      ctx.fillRect(barX + 1, barY + barH - 1 - fillH, 3, fillH);

      // Concise countdown readout
      ctx.font = `700 10px ${THEME.fontUI}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = ratio > 0.35 ? '#d4f7ef' : '#fde68a';
      ctx.strokeStyle = 'rgba(6, 8, 12, 0.9)';
      ctx.lineWidth = 2.8;
      const label = `${pulseRem.toFixed(1)}s`;
      ctx.strokeText(label, orbX, y - 8);
      ctx.fillText(label, orbX, y - 8);
      ctx.restore();
    } else if (
      (py.id === 'pylon_t1' || py.id === 'pylon_c1' || py.id === 'pylon_e1') &&
      !isBeamPowered &&
      Math.abs(player.x + player.w / 2 - orbX) < 680
    ) {
      // Restrained diegetic dual-solution cue clarifying Permanent Prism Beam vs Temporary Pulse Bypass
      const cueCx = orbX - 74;
      const cueY = y - 34;
      const pulseLine = data.isTouchMode
        ? 'Pulse: 4.5s Bypass'
        : 'Pulse (L/C/U): 4.5s Bypass';
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 22, 0.82)';
      ctx.fillRect(cueCx - 82, cueY - 14, 164, 30);
      ctx.strokeStyle = 'rgba(201, 162, 94, 0.48)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cueCx - 82, cueY - 14, 164, 30);
      ctx.font = `700 9.5px ${THEME.fontUI}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#c8f2de';
      ctx.fillText('Prism Beam: Permanent Open', cueCx, cueY - 2);
      ctx.fillStyle = '#f5dfa8';
      ctx.fillText(pulseLine, cueCx, cueY + 10);
      ctx.restore();
    }
  }

  for (let i = 0; i < prisms.length; i++) {
    const pr = prisms[i];
    if (pr.x + pr.w < viewLeft || pr.x > viewRight) continue;
    const x = Math.round(pr.x);
    const y = Math.round(pr.y);
    const surfaceY = y + pr.h;
    const cx = x + pr.w / 2;
    const cy = y + pr.h * 0.48;
    const angDeg = pr.angles[pr.angleIndex % pr.angles.length] ?? 0;
    const rad = (angDeg * Math.PI) / 180;
    drawGroundedShadow(
      ctx,
      timeline,
      cx,
      pr.w * 0.78,
      pr.h,
      surfaceY,
      platforms,
      quality,
      surfaceY,
    );
    if (hintHighlightTimer > 0 && !pr.isEmitter) {
      drawGlow(ctx, 'gold', cx, cy, 48, 0.32 + 0.16 * Math.sin(time * 4.5));
    }
    sprites.prismProp.draw(ctx, pr.animState, x, y, pr.w, pr.h, assets);

    // Tapered antique-brass sight vane + tiny glowing lens bead
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad);
    ctx.fillStyle = pr.isEmitter ? '#88b9b5' : '#c9a25e';
    ctx.beginPath();
    ctx.moveTo(15, -2.5);
    ctx.lineTo(40, 0);
    ctx.lineTo(15, 2.5);
    ctx.closePath();
    ctx.fill();
    drawGlow(ctx, pr.isEmitter ? 'verdigris' : 'gold', 38, 0, 10, 0.65);
    ctx.restore();
  }

  // Painterly volumetric light beams (layered tapered bloom + core + flares + dust glints!)
  if (beams.length > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < beams.length; i++) {
      const bm = beams[i];
      const breathe = 0.90 + 0.10 * Math.sin(time * 5.2 + i);
      const outerColor = bm.powered
        ? 'rgba(116, 186, 146, 0.14)'
        : 'rgba(156, 208, 206, 0.14)';
      const midColor = bm.powered
        ? 'rgba(182, 224, 196, 0.36)'
        : 'rgba(216, 232, 226, 0.34)';
      const coreColor = bm.powered ? '#e2f2e4' : '#f2ede0';

      // Wide diffused atmospheric haze shaft
      ctx.strokeStyle = outerColor;
      ctx.lineWidth = 22 * breathe;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      // Warm translucent inner beam
      ctx.strokeStyle = midColor;
      ctx.lineWidth = 7.5 * breathe;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      // Delicate crisp filament core
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      // Soft aperture & bounce/impact flares
      const flareKey: GlowKey = bm.powered ? 'emerald' : 'ivory';
      drawGlow(ctx, flareKey, bm.x1, bm.y1, 24 * breathe, 0.56);
      drawGlow(ctx, flareKey, bm.x2, bm.y2, (bm.powered ? 36 : 22) * breathe, bm.powered ? 0.72 : 0.44);

      // Subtle drifting illuminated dust glints along light beam
      if (!reducedMotion && quality !== 'low') {
        const len = Math.hypot(bm.x2 - bm.x1, bm.y2 - bm.y1);
        const glintCount = Math.min(6, Math.max(2, Math.floor(len / 95)));
        for (let g = 0; g < glintCount; g++) {
          const t = ((time * 0.42 + g / glintCount + i * 0.2) % 1 + 1) % 1;
          const gx = bm.x1 + (bm.x2 - bm.x1) * t;
          const gy = bm.y1 + (bm.y2 - bm.y1) * t + Math.sin(time * 3 + g * 2) * 3.5;
          drawGlow(ctx, flareKey, gx, gy, 5.5, 0.48 * Math.sin(t * Math.PI));
        }
      }
    }
    ctx.restore();
  }

  // 9. Movable Rune Monolith blocks (alpha-aligned bottom edge flush + soft gold hint glow)
  const blockImg = assets['movable_rune_block'];
  for (let i = 0; i < blocks.length; i++) {
    const blk = blocks[i];
    if (blk.x + blk.w < viewLeft || blk.x > viewRight) continue;
    const active = blk.timeline === 'both' || blk.timeline === timeline;
    ctx.globalAlpha = active ? 1 : 0.24;
    if (active) {
      drawGroundedShadow(
        ctx,
        timeline,
        blk.x + blk.w / 2,
        blk.w * 0.96,
        blk.h,
        blk.y + blk.h,
        platforms,
        quality,
      );
    }
    if (hintHighlightTimer > 0 && active) {
      drawGlow(
        ctx,
        'gold',
        blk.x + blk.w / 2,
        blk.y + blk.h / 2,
        46,
        0.34 + 0.16 * Math.sin(time * 4.5),
      );
    }
    drawStaticAligned(ctx, blockImg, blk.x, blk.y, blk.w, blk.h, (c) => {
      c.fillStyle = '#333840';
      c.fillRect(blk.x, blk.y, blk.w, blk.h);
      c.strokeStyle = THEME.gold;
      c.lineWidth = 1.6;
      c.strokeRect(blk.x + 2, blk.y + 2, blk.w - 4, blk.h - 4);
    });
    ctx.globalAlpha = 1;
  }

  // 10. Collectibles (Relics & Aether Fragments — ornate counter-rotating ward seal arcs!)
  const bossAliveBlockingFragment = Boolean(boss && !boss.defeated);
  const heroMidX = player.x + player.w / 2;
  const heroMidY = player.y + player.h / 2;
  for (let i = 0; i < collectibles.length; i++) {
    const col = collectibles[i];
    if (col.collected) {
      // Faint non-interactive ghost echo for already-recovered relics when player passes nearby
      if (col.kind === 'relic' && col.alreadyRecovered) {
        const gcx = col.x + col.w / 2;
        const gcy = col.y + col.h / 2;
        const dist = Math.hypot(gcx - heroMidX, gcy - heroMidY);
        if (dist < 165 && col.x + col.w >= viewLeft && col.x <= viewRight) {
          ctx.save();
          ctx.globalAlpha = Math.max(0.18, 0.45 * (1 - dist / 165));
          ctx.strokeStyle = 'rgba(222, 192, 133, 0.65)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(gcx, gcy, 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.font = `700 9px ${THEME.fontUI}`;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#e5cfa0';
          ctx.fillText('RECOVERED', gcx, col.y - 6);
          ctx.restore();
        }
      }
      continue;
    }
    if (col.x + col.w < viewLeft || col.x > viewRight) continue;
    const active = col.timeline === 'both' || col.timeline === timeline;
    const bob = Math.sin(time * 2.8 + col.bobPhase) * 5.5;
    const cx = col.x + col.w / 2;
    const cy = col.y + col.h / 2 + bob;
    const isSealed = col.kind === 'fragment' && bossAliveBlockingFragment;
    ctx.globalAlpha = isSealed ? 0.50 : active ? 1 : 0.24;
    if (active) {
      drawGroundedShadow(
        ctx,
        timeline,
        cx,
        col.w * 0.82,
        col.h,
        col.y + col.h + bob,
        platforms,
        quality,
        undefined,
        true,
      );
    }
    if (col.kind === 'fragment') {
      drawGlow(ctx, isSealed ? 'crimson' : 'verdigris', cx, cy, 70, 0.56);
      if (!isSealed) drawGlow(ctx, 'gold', cx, cy, 40, 0.42);
      sprites.fragment.draw(
        ctx,
        col.animState,
        col.x,
        col.y + bob,
        col.w,
        col.h,
        assets,
      );
      if (isSealed) {
        // Ornate translucent counter-rotating crimson/bronze ward arcs (ZERO dashed circle!)
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(time * 0.45);
        ctx.strokeStyle = 'rgba(201, 80, 92, 0.58)';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        for (let a = 0; a < 3; a++) {
          const start = (a * Math.PI * 2) / 3 + 0.18;
          ctx.beginPath();
          ctx.arc(0, 0, 48, start, start + 1.32);
          ctx.stroke();
        }
        ctx.rotate(-time * 0.9);
        ctx.strokeStyle = 'rgba(201, 162, 94, 0.42)';
        ctx.lineWidth = 1.4;
        for (let a = 0; a < 3; a++) {
          const start = (a * Math.PI * 2) / 3 + 0.35;
          ctx.beginPath();
          ctx.arc(0, 0, 42, start, start + 0.95);
          ctx.stroke();
        }
        ctx.restore();
      }
    } else {
      drawGlow(ctx, 'gold', cx, cy, 40, 0.58);
      sprites.relic.draw(
        ctx,
        col.animState,
        col.x,
        col.y + bob,
        col.w,
        col.h,
        assets,
      );
    }
    ctx.globalAlpha = 1;
  }

  // 11. Enemies (soft ember telegraph corona instead of flat red circle!)
  for (let i = 0; i < enemies.length; i++) {
    const en = enemies[i];
    if (!en.alive && en.dyingTimer <= 0) continue;
    if (en.x + en.w < viewLeft || en.x > viewRight) continue;
    const active = en.timeline === 'both' || en.timeline === timeline;
    const alpha = !en.alive
      ? Math.max(0, en.dyingTimer / 0.55)
      : active
        ? 1
        : 0.22;
    ctx.globalAlpha = alpha;

    if (en.alive && active) {
      drawGroundedShadow(
        ctx,
        timeline,
        en.x + en.w / 2,
        en.w * (en.kind === 'sentinel' ? 0.9 : 0.88),
        en.h,
        en.y + en.h,
        platforms,
        quality,
        undefined,
        en.kind === 'wisp',
      );
    }

    const isWispTelegraph = en.alive && en.kind === 'wisp' && en.state === 'telegraph';
    if (en.alive && en.state === 'telegraph') {
      const tcx = en.x + en.w / 2;
      const tcy = en.y + en.h / 2;
      const pulse = 0.52 + 0.28 * Math.sin(time * 22);
      if (isWispTelegraph) {
        // Distinct pre-attack anticipation progress (0 = start of charge, 1 = fire!)
        const chargeProg = Math.min(1, Math.max(0, 1 - en.stateTimer / 0.58));
        const aimAng = Math.atan2(
          player.y + player.h / 2 - tcy,
          player.x + player.w / 2 - tcx,
        );
        // Subtle contracting anticipation ring + bright core flash just before firing
        const ringR = Math.max(10, 44 - chargeProg * 28);
        drawGlow(
          ctx,
          chargeProg > 0.7 ? 'gold' : 'crimson',
          tcx,
          tcy,
          44 + chargeProg * 20,
          0.45 + chargeProg * 0.4,
        );
        ctx.save();
        ctx.strokeStyle =
          chargeProg > 0.72
            ? 'rgba(255, 240, 186, 0.92)'
            : `rgba(248, 128, 138, ${0.52 + chargeProg * 0.36})`;
        ctx.lineWidth = 2.0 + chargeProg * 1.4;
        ctx.beginPath();
        ctx.arc(tcx, tcy, ringR, 0, Math.PI * 2);
        ctx.stroke();
        // Aiming shimmer ray fading cleanly outward toward the locked target
        const rayLen = 115 + chargeProg * 55;
        const aimGrad = ctx.createLinearGradient(
          tcx,
          tcy,
          tcx + Math.cos(aimAng) * rayLen,
          tcy + Math.sin(aimAng) * rayLen,
        );
        aimGrad.addColorStop(
          0,
          chargeProg > 0.72
            ? 'rgba(255, 244, 198, 0.78)'
            : 'rgba(244, 118, 130, 0.52)',
        );
        aimGrad.addColorStop(1, 'rgba(244, 118, 130, 0)');
        ctx.strokeStyle = aimGrad;
        ctx.lineWidth = 1.6 + chargeProg * 1.2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(tcx + Math.cos(aimAng) * 16, tcy + Math.sin(aimAng) * 16);
        ctx.lineTo(tcx + Math.cos(aimAng) * rayLen, tcy + Math.sin(aimAng) * rayLen);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else {
        drawGlow(ctx, 'crimson', tcx, tcy, Math.max(en.w, en.h) * 0.72, pulse);
      }
    }

    const flipX =
      en.baseFacing === 'left' ? en.facing === 'right' : en.facing === 'left';
    const r =
      en.kind === 'wisp'
        ? sprites.wisp
        : en.kind === 'stalker'
          ? sprites.stalker
          : sprites.sentinel;

    const drawPadW = en.kind === 'sentinel' ? 16 : 12;
    const drawPadH = en.kind === 'sentinel' ? 12 : 8;
    if (isWispTelegraph) {
      // Visibly contract/coil the Wisp right before firing so the lunge is unmistakable
      const chargeProg = Math.min(1, Math.max(0, 1 - en.stateTimer / 0.58));
      const wobble = Math.sin(time * 38) * 0.04;
      const scale = 0.86 + (1 - chargeProg) * 0.08 + wobble;
      const ecx = en.x + en.w / 2;
      const ecy = en.y + en.h / 2;
      ctx.save();
      ctx.translate(ecx, ecy);
      ctx.scale(scale, scale);
      r.draw(
        ctx,
        en.animState,
        -(en.w + drawPadW) / 2,
        -(en.h + drawPadH) / 2,
        en.w + drawPadW,
        en.h + drawPadH,
        assets,
        flipX,
      );
      ctx.restore();
    } else {
      r.draw(
        ctx,
        en.animState,
        en.x - drawPadW / 2,
        en.y - drawPadH,
        en.w + drawPadW,
        en.h + drawPadH,
        assets,
        flipX,
      );
    }
    if (isWispTelegraph) {
      // Bright incandescent core spark at center of Wisp while charging
      const chargeProg = Math.min(1, Math.max(0, 1 - en.stateTimer / 0.58));
      drawGlow(ctx, 'ivory', en.x + en.w / 2, en.y + en.h / 2, 10 + chargeProg * 14, 0.5 + chargeProg * 0.45);
    }

    if (en.hurtFlash > 0) {
      const prevComp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(
        ctx,
        'ivory',
        en.x + en.w / 2,
        en.y + en.h / 2,
        Math.max(en.w, en.h) * 0.65,
        0.68,
      );
      ctx.globalCompositeOperation = prevComp;
    }

    // Readable Rift Sentinel shield-guard side cue & stunned vulnerability halo
    if (en.alive && active && en.kind === 'sentinel') {
      const scx = en.x + en.w / 2;
      const scy = en.y + en.h * 0.48;
      if (en.stunTimer > 0) {
        drawGlow(ctx, 'cyan', scx, scy, 44, 0.34 + 0.14 * Math.sin(time * 12));
        ctx.save();
        ctx.font = `700 9px ${THEME.fontUI}`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(6, 10, 14, 0.9)';
        ctx.lineWidth = 2.6;
        ctx.strokeText('OPEN', scx, en.y - 24);
        ctx.fillStyle = '#9ff4ee';
        ctx.fillText('OPEN', scx, en.y - 24);
        ctx.restore();
      } else {
        // Subtle metallic front-guard arc showing exactly which side blocks melee strikes
        const dirSign = en.facing === 'right' ? 1 : -1;
        ctx.save();
        ctx.strokeStyle = 'rgba(206, 224, 232, 0.52)';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(
          scx + dirSign * 6,
          scy,
          30,
          dirSign > 0 ? -0.68 : Math.PI - 0.68,
          dirSign > 0 ? 0.68 : Math.PI + 0.68,
        );
        ctx.stroke();
        ctx.restore();
      }
    }

    if (en.alive && active && en.hp < en.maxHp) {
      const bw = 46;
      const bx = en.x + en.w / 2 - bw / 2;
      const by = en.y - 16;
      ctx.fillStyle = 'rgba(8, 10, 14, 0.80)';
      ctx.fillRect(bx, by, bw, 5);
      ctx.strokeStyle = 'rgba(201, 162, 94, 0.40)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(bx, by, bw, 5);
      ctx.fillStyle = THEME.danger;
      ctx.fillRect(bx + 1, by + 1, Math.max(0, (bw - 2) * (en.hp / en.maxHp)), 3);
    }
    ctx.globalAlpha = 1;
  }

  // 12. Bosses (celestial translucent multi-arc ward instead of dashed ring!)
  if (boss && (boss.active || boss.dyingTimer > 0)) {
    const bAlpha = boss.defeated ? Math.max(0, boss.dyingTimer / 1.1) : 1;
    ctx.globalAlpha = bAlpha;
    const bcx = boss.x + boss.w / 2;
    const bcy = boss.y + boss.h / 2;

    if (!boss.defeated) {
      drawGroundedShadow(
        ctx,
        timeline,
        bcx,
        boss.w * 0.72,
        boss.h,
        boss.y + boss.h,
        platforms,
        quality,
        undefined,
        true,
      );
    }

    if (boss.kind === 'sky') {
      drawGlow(ctx, 'amber', bcx, bcy, 142, 0.34);
      if (quality !== 'low') {
        drawGlow(ctx, 'cyan', bcx, bcy - 12, 82, 0.24);
      }
    } else if (boss.kind === 'sovereign' && quality !== 'low') {
      drawGlow(ctx, 'crimson', bcx, bcy, 160, 0.28);
      drawGlow(ctx, 'gold', bcx, bcy, 108, 0.26);
    }

    if (!boss.defeated && boss.state === 'telegraph') {
      const isCleave = boss.telegraphKind === 'cleave';
      const pulse = 0.55 + 0.28 * Math.sin(time * 22);
      drawGlow(ctx, isCleave ? 'crimson' : 'amber', bcx, bcy, boss.w * 0.72, pulse);
      // High-contrast dark outer rim + color-coded inner ring so cleave vs volley pops on bright & dark backdrops!
      ctx.save();
      const tr = Math.max(26, boss.w * 0.56 - Math.max(0, 0.65 - boss.stateTimer) * 28);
      ctx.strokeStyle = 'rgba(10, 7, 16, 0.88)';
      ctx.lineWidth = isCleave ? 7.5 : 6.5;
      ctx.beginPath();
      ctx.arc(bcx, bcy, tr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = isCleave ? '#ff4d63' : '#f5a623';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(bcx, bcy, tr, 0, Math.PI * 2);
      ctx.stroke();
      if (isCleave) {
        // Directional lunge sweep chevrons pointing toward player side
        const dirSign = boss.facing === 'left' ? -1 : 1;
        const baseX = bcx + dirSign * (boss.w * 0.48 + Math.sin(time * 26) * 5);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let k = 0; k < 2; k++) {
          const cx = baseX + dirSign * k * 20;
          ctx.strokeStyle = 'rgba(10, 7, 16, 0.86)';
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(cx - dirSign * 14, bcy - 26);
          ctx.lineTo(cx + dirSign * 10, bcy);
          ctx.lineTo(cx - dirSign * 14, bcy + 26);
          ctx.stroke();
          ctx.strokeStyle = '#ff6b7d';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(cx - dirSign * 14, bcy - 26);
          ctx.lineTo(cx + dirSign * 10, bcy);
          ctx.lineTo(cx - dirSign * 14, bcy + 26);
          ctx.stroke();
        }
      } else {
        // Three dark-rimmed converging fan markers signaling projectile volley
        const baseAng = Math.atan2(player.y + player.h / 2 - bcy, player.x + player.w / 2 - bcx);
        for (const off of [-0.26, 0, 0.26]) {
          const ax = bcx + Math.cos(baseAng + off) * (tr + 8);
          const ay = bcy + Math.sin(baseAng + off) * (tr + 8);
          ctx.fillStyle = '#140c18';
          ctx.beginPath();
          ctx.arc(ax, ay, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffbf47';
          ctx.beginPath();
          ctx.arc(ax, ay, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (!boss.defeated && isBossVulnerableWindow(boss)) {
      // Calm golden-cyan stun aura signaling contact-safe vulnerable / recovery punish window
      const vPulse = 0.32 + 0.14 * Math.sin(time * 7.5);
      drawGlow(ctx, 'cyan', bcx, bcy, boss.w * 0.68, vPulse);
      drawGlow(ctx, 'gold', bcx, bcy + 6, boss.w * 0.48, vPulse * 0.82);
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 232, 224, 0.62)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(bcx, bcy + 4, boss.w * 0.44 + Math.sin(time * 5) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(248, 224, 146, 0.56)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bcx, bcy + 4, boss.w * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (!boss.defeated && boss.shieldActive) {
      const isShieldSolid = boss.shieldTimeline === timeline;
      const wardRadius = boss.w * 0.58;
      ctx.save();
      ctx.translate(bcx, bcy);
      ctx.rotate(time * (isShieldSolid ? 0.5 : -0.25));
      ctx.lineCap = 'round';
      const arcColor =
        boss.shieldTimeline === 'present'
          ? isShieldSolid
            ? 'rgba(148, 212, 206, 0.76)'
            : 'rgba(148, 212, 206, 0.22)'
          : isShieldSolid
            ? 'rgba(222, 182, 112, 0.78)'
            : 'rgba(222, 182, 112, 0.22)';
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = isShieldSolid ? 3.5 : 1.5;
      for (let a = 0; a < 4; a++) {
        const start = (a * Math.PI) / 2 + 0.2;
        ctx.beginPath();
        ctx.arc(0, 0, wardRadius, start, start + 1.08);
        ctx.stroke();
      }
      ctx.rotate(-time * 0.8);
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = isShieldSolid ? 1.8 : 1.0;
      for (let a = 0; a < 4; a++) {
        const start = (a * Math.PI) / 2 + 0.45;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, wardRadius - 8), start, start + 0.66);
        ctx.stroke();
      }
      ctx.restore();
    }

    const bFlipX =
      boss.baseFacing === 'left'
        ? boss.facing === 'right'
        : boss.facing === 'left';
    const br =
      boss.kind === 'sovereign'
        ? sprites.sovereignBoss
        : boss.kind === 'sky'
          ? sprites.skyColossusBoss
          : sprites.prismBoss;
    const isStaggerPose = !boss.defeated && isBossVulnerableWindow(boss);
    if (boss.kind === 'sky') {
      const drawW = getConfig('assetSkyBossDrawWidth') as number;
      const drawH = getConfig('assetSkyBossDrawHeight') as number;
      const drawX = bcx - drawW / 2;
      const drawY = boss.y + boss.h - drawH + (isStaggerPose ? 6 : 0);
      br.draw(ctx, boss.animState, drawX, drawY, drawW, drawH, assets, bFlipX);
    } else if (isStaggerPose) {
      // Subtle lowered-guard recovery posture so players visually read safe punish windows
      ctx.save();
      ctx.translate(bcx, boss.y + boss.h + 8);
      ctx.scale(1.02, 0.96);
      br.draw(
        ctx,
        boss.animState,
        -boss.w / 2,
        -boss.h,
        boss.w,
        boss.h,
        assets,
        bFlipX,
      );
      ctx.restore();
    } else {
      br.draw(ctx, boss.animState, boss.x, boss.y, boss.w, boss.h, assets, bFlipX);
    }
    if (boss.hurtFlash > 0) {
      const prevComp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 'ivory', bcx, bcy, Math.max(boss.w, boss.h) * 0.56, 0.62);
      ctx.globalCompositeOperation = prevComp;
    }
    ctx.globalAlpha = 1;
  }

  // 13. Dash afterimages
  if (afterimages.length > 0) {
    const prevComp = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < afterimages.length; i++) {
      const img = afterimages[i];
      if (img.life <= 0) continue;
      ctx.globalAlpha = Math.max(0, (img.life / img.maxLife) * 0.28);
      sprites.hero.draw(
        ctx,
        img.animState,
        img.x,
        img.y,
        img.w,
        img.h,
        assets,
        img.facing === 'left',
      );
    }
    ctx.globalCompositeOperation = prevComp;
    ctx.globalAlpha = 1;
  }

  // 14. Player Guardian scarf ribbon, grounded directional shadow, sprite & blade arc
  if (player.deadTimer <= 0 || Math.floor(time * 20) % 2 === 0) {
    const heroCx = player.x + player.w / 2;
    const heroCy = player.y + player.h * 0.48;

    // Refined neck-anchored tapered cloth cloak ribbon (drapes softly at rest, trails cleanly when moving)
    if (player.scarf.length > 1) {
      const nodes = player.scarf;
      const count = nodes.length;
      const leftSide: Array<{x: number; y: number}> = [];
      const rightSide: Array<{x: number; y: number}> = [];
      for (let i = 0; i < count; i++) {
        const prev = nodes[Math.max(0, i - 1)];
        const next = nodes[Math.min(count - 1, i + 1)];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.max(0.001, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        const t = i / (count - 1);
        const halfW = (1 - t) * 2.5 + 0.55;
        leftSide.push({x: nodes[i].x + nx * halfW, y: nodes[i].y + ny * halfW});
        rightSide.push({x: nodes[i].x - nx * halfW, y: nodes[i].y - ny * halfW});
      }
      ctx.save();
      ctx.fillStyle =
        timeline === 'present'
          ? 'rgba(72, 162, 156, 0.78)'
          : 'rgba(190, 146, 82, 0.82)';
      ctx.beginPath();
      ctx.moveTo(leftSide[0].x, leftSide[0].y);
      for (let i = 1; i < count; i++) ctx.lineTo(leftSide[i].x, leftSide[i].y);
      for (let i = count - 1; i >= 0; i--) ctx.lineTo(rightSide[i].x, rightSide[i].y);
      ctx.closePath();
      ctx.fill();

      // Delicate woven highlight edge along upper ribbon
      ctx.strokeStyle = 'rgba(242, 232, 210, 0.34)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(nodes[0].x, nodes[0].y);
      for (let i = 1; i < count - 1; i++) ctx.lineTo(nodes[i].x, nodes[i].y);
      ctx.stroke();
      ctx.restore();
    }

    if (quality !== 'low') {
      const isCitadelPast = level.bgPastKey === 'bg_citadel_past' && timeline === 'past';
      drawGlow(
        ctx,
        isCitadelPast ? 'ivory' : timeline === 'present' ? 'verdigris' : 'gold',
        heroCx,
        heroCy,
        isCitadelPast ? 52 : 42,
        isCitadelPast ? 0.26 : 0.16,
      );
    }

    // Subtle rising golden Surge sparks while Aether Surge is active (zero shadowBlur!)
    if (player.aetherSurgeTimer > 0) {
      const surgePulse = 0.24 + 0.10 * Math.sin(time * 9);
      drawGlow(ctx, 'gold', heroCx, heroCy, 46, surgePulse);
      if (!reducedMotion && quality !== 'low') {
        const sparkCount = quality === 'high' ? 6 : 4;
        ctx.save();
        for (let s = 0; s < sparkCount; s++) {
          const cycle = ((time * 1.45 + s / sparkCount) % 1 + 1) % 1;
          const sx = heroCx + Math.sin(time * 4.2 + s * 2.1) * 22;
          const sy = player.y + player.h - cycle * (player.h + 18);
          ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.85;
          ctx.fillStyle = s % 2 === 0 ? '#fde68a' : '#fff7dc';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Restrained shimmering golden hexagonal Aether Ward halo around Guardian (zero shadowBlur!)
    if (player.aetherWard) {
      const pulse = reducedMotion ? 0.72 : 0.62 + 0.22 * Math.sin(time * 4.8);
      const rOuter = 44;
      const rot = reducedMotion ? 0 : time * 0.42;
      ctx.save();
      ctx.translate(heroCx, heroCy);
      // Soft ambient golden backing fill
      ctx.globalAlpha = pulse * 0.12;
      ctx.fillStyle = '#f5d27a';
      ctx.beginPath();
      for (let side = 0; side < 6; side++) {
        const a = rot + (side * Math.PI) / 3;
        const px = Math.cos(a) * rOuter;
        const py = Math.sin(a) * rOuter;
        if (side === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      // Crisp translucent golden hexagonal stroke
      ctx.globalAlpha = pulse * 0.82;
      ctx.strokeStyle = '#f7df99';
      ctx.lineWidth = 2.0;
      ctx.stroke();
      // Inner delicate ring shimmer
      ctx.globalAlpha = pulse * 0.42;
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter - 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Brief golden expanding shatter flash ring when Aether Ward absorbs a hit
    if ((player.wardFlashTimer ?? 0) > 0) {
      const wf = Math.max(0, Math.min(1, (player.wardFlashTimer ?? 0) / 0.45));
      const r = 42 + (1 - wf) * 44;
      ctx.save();
      ctx.globalAlpha = wf * 0.9;
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2 + wf * 4;
      ctx.beginPath();
      ctx.arc(heroCx, heroCy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const feetY = player.y + player.h;
    const shadowSurfaceY = player.grounded ? feetY : playerGroundY;
    drawGroundedShadow(
      ctx,
      timeline,
      heroCx,
      player.w * 1.05,
      player.h,
      feetY,
      platforms,
      quality,
      shadowSurfaceY,
    );

    const heroW = getConfig('assetHeroWidth') as number;
    const heroH = getConfig('assetHeroHeight') as number;
    const footX = heroCx;
    const footY = feetY;
    ctx.save();
    if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }
    ctx.translate(footX, footY);
    ctx.scale(player.squashX, player.squashY);
    sprites.hero.draw(
      ctx,
      player.animState,
      -heroW / 2,
      -heroH,
      heroW,
      heroH,
      assets,
      player.facing === 'left',
    );
    ctx.restore();

    // Crisp painterly blade slash arc strictly attached to current Guardian hand/blade offset
    if (player.attackTimer > 0) {
      const progress = Math.min(1, Math.max(0, 1 - player.attackTimer / 0.2));
      const fade = Math.pow(1 - progress, 1.38);
      const dirSign = player.facing === 'right' ? 1 : -1;
      const sx = heroCx + dirSign * 18;
      const sy = player.y + player.h * (player.attackCombo === 2 ? 0.48 : 0.42);
      const radius = (player.attackCombo === 3 ? 60 : player.attackCombo === 2 ? 48 : 45) * (0.94 + progress * 0.12);
      const tilt = player.attackCombo === 1 ? -0.18 * dirSign : player.attackCombo === 2 ? 0.22 * dirSign : 0;
      const baseAngle = (player.facing === 'right' ? 0 : Math.PI) + tilt;
      const span = player.attackCombo === 3 ? 1.42 : player.attackCombo === 2 ? 1.08 : 0.98;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle =
        player.attackCombo === 3
          ? 'rgba(218, 174, 92, 0.48)'
          : 'rgba(130, 198, 194, 0.44)';
      ctx.lineWidth = Math.max(1.5, (1 - progress) * (player.attackCombo === 3 ? 16 : 12));
      ctx.globalAlpha = fade;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1, radius), baseAngle - span, baseAngle + span);
      ctx.stroke();
      ctx.strokeStyle = player.attackCombo === 3 ? '#f7e7c0' : '#eaf5f3';
      ctx.lineWidth = Math.max(0.8, (1 - progress) * 4.8);
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1, radius), baseAngle - span * 0.85, baseAngle + span * 0.85);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 15. Projectiles
  for (let i = 0; i < projectiles.length; i++) {
    const proj = projectiles[i];
    if (proj.owner === 'player') {
      const size = proj.radius * 2.5;
      drawGlow(ctx, 'verdigris', proj.x, proj.y, proj.radius * 2.1, 0.48);
      sprites.orb.draw(
        ctx,
        proj.animState,
        proj.x - size / 2,
        proj.y - size / 2,
        size,
        size,
        assets,
      );
    } else {
      const isGold = proj.color === '#fbbf24';
      const r = Math.max(4, proj.radius);
      const glowKey: GlowKey = isGold ? 'amber' : 'crimson';
      // Soft ambient outer bloom
      drawGlow(ctx, glowKey, proj.x, proj.y, r * 1.95, isGold ? 0.62 : 0.72);
      // Crisp dark outer rim/halo so pale golden orbs pop cleanly against bright Present Citadel backdrop
      ctx.fillStyle = isGold ? 'rgba(20, 11, 24, 0.88)' : 'rgba(18, 7, 16, 0.86)';
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, r * 0.96, 0, Math.PI * 2);
      ctx.fill();
      // Saturated mid ring
      ctx.fillStyle = isGold ? '#d97706' : '#d62f4b';
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, r * 0.76, 0, Math.PI * 2);
      ctx.fill();
      // Dark inner contrast ring
      ctx.fillStyle = isGold ? '#2e1608' : '#2c0a14';
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, r * 0.50, 0, Math.PI * 2);
      ctx.fill();
      // Crisp bright inner spark core
      ctx.fillStyle = isGold ? '#fff2b2' : '#ffd8de';
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, Math.max(2, r * 0.29), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 16. Pooled Particles (soft round motes instead of harsh square pixels)
  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    if (pt.life <= 0) continue;
    const ratio = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = ratio * 0.9;
    ctx.fillStyle = pt.color;
    const sz = Math.max(1, pt.size * (0.45 + ratio * 0.55));
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, sz, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 17. Floating combat/pickup texts (high-contrast dark outline for bright forest/sky readability)
  ctx.font = `700 15px ${THEME.fontUI}`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(6, 8, 12, 0.94)';
  ctx.lineWidth = 3.5;
  for (let i = 0; i < floatingTexts.length; i++) {
    const ft = floatingTexts[i];
    if (ft.life <= 0) continue;
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  // 18. Refined double harmonic Echo Shift shockwave ripple
  for (let i = 0; i < shockwaves.length; i++) {
    const sw = shockwaves[i];
    const alpha = Math.max(0, sw.life / sw.maxLife);
    const col =
      sw.toTimeline === 'present'
        ? `rgba(148, 208, 204, ${alpha * 0.62})`
        : `rgba(218, 182, 118, ${alpha * 0.64})`;
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1.5, 10 * alpha);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, Math.max(1, sw.radius), 0, Math.PI * 2);
    ctx.stroke();

    if (sw.radius > 16) {
      ctx.strokeStyle =
        sw.toTimeline === 'present'
          ? `rgba(220, 240, 236, ${alpha * 0.42})`
          : `rgba(244, 224, 178, ${alpha * 0.44})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(1, sw.radius - 10), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 19. Refined contextual Hint Beacon (delicate antique-gold tapered chevron + soft wisp!)
  if (hintHighlightTimer > 0) {
    let targetX: number | null = null;
    let targetY: number | null = null;
    const unlitPlate = plates.find((pl) => !pl.active);
    const unpowPylon = pylons.find((py) => !py.powered);
    const frag = collectibles.find((c) => c.kind === 'fragment' && !c.collected);
    if (unlitPlate) {
      targetX = unlitPlate.x + unlitPlate.w / 2;
      targetY = unlitPlate.y - 36;
    } else if (unpowPylon) {
      targetX = unpowPylon.x + unpowPylon.w / 2;
      targetY = unpowPylon.y - 32;
    } else if (boss && boss.active && !boss.defeated) {
      targetX = boss.x + boss.w / 2;
      targetY = boss.y - 24;
    } else if (frag) {
      targetX = frag.x + frag.w / 2;
      targetY = frag.y - 24;
    }
    if (targetX !== null && targetY !== null) {
      const dx = targetX - (player.x + player.w / 2);
      const dy = targetY - (player.y + player.h / 2);
      const ang = Math.atan2(dy, dx);
      const ax = player.x + player.w / 2 + Math.cos(ang) * 70;
      const ay = player.y + player.h / 2 + Math.sin(ang) * 70;
      const pulse = 0.56 + 0.34 * Math.sin(time * 5.2);
      drawGlow(ctx, 'gold', ax, ay, 14, pulse * 0.6);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.strokeStyle = `rgba(222, 192, 133, ${pulse})`;
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(5, 0);
      ctx.lineTo(-6, 6);
      ctx.stroke();
      ctx.restore();

      // Gentle drifting wisp pulsing above target mechanism itself
      drawGlow(
        ctx,
        'gold',
        targetX,
        targetY + Math.sin(time * 3.0) * 4,
        22,
        0.42 + 0.2 * Math.sin(time * 4.2),
      );
    }
  }

  ctx.restore();

  // Subtle edge vignette uniting world depth
  const vig = getVignetteOverlay(viewportW, viewportH);
  if (vig) ctx.drawImage(vig, 0, 0, viewportW, viewportH);

  // Restrained atmospheric veil tint during Echo Shift
  if (shiftFlashTimer > 0) {
    ctx.globalAlpha = Math.min(0.10, shiftFlashTimer * 0.45);
    ctx.fillStyle = timeline === 'present' ? '#7ec4be' : '#cfa25c';
    ctx.fillRect(0, 0, viewportW, viewportH);
    ctx.globalAlpha = 1;
  }

  // 20. Mature ornate dark-fantasy Boss Health Bar (persistent Phase, Ward & Vulnerable HUD pills!)
  if (boss && boss.active && !boss.defeated) {
    const bw = Math.min(460, viewportW - 56);
    const narrow = bw < 360;
    const bh = 9;
    const bx = viewportW / 2 - bw / 2;
    const by = (data.inHeaderOffset ?? 48) + 28;
    const isWardShattered = (boss.wardShatteredTimer ?? 0) > 0;
    const isVulnerable = isWardShattered || boss.state === 'hurt' || boss.state === 'recover';
    const boxTop = by - 23;
    const boxH = narrow ? bh + 44 : bh + 32;
    ctx.save();

    // High-contrast obsidian-slate backing plate
    ctx.fillStyle = 'rgba(7, 11, 19, 0.96)';
    ctx.fillRect(bx - 16, boxTop, bw + 32, boxH);
    ctx.strokeStyle = boss.shieldActive
      ? boss.shieldTimeline === 'present'
        ? 'rgba(110, 214, 206, 0.88)'
        : 'rgba(232, 184, 96, 0.90)'
      : isWardShattered
        ? 'rgba(110, 228, 166, 0.88)'
        : boss.state === 'telegraph'
          ? boss.telegraphKind === 'cleave'
            ? 'rgba(255, 92, 114, 0.86)'
            : 'rgba(245, 166, 35, 0.86)'
          : 'rgba(201, 162, 94, 0.68)';
    ctx.lineWidth = boss.shieldActive || isWardShattered ? 1.8 : 1.1;
    ctx.strokeRect(bx - 16, boxTop, bw + 32, boxH);

    // Subtle antique-gold corner ticks
    ctx.fillStyle = '#dec085';
    ctx.fillRect(bx - 18, boxTop - 1, 8, 1.5);
    ctx.fillRect(bx + bw + 10, boxTop - 1, 8, 1.5);
    ctx.fillRect(bx - 18, boxTop + boxH - 0.5, 8, 1.5);
    ctx.fillRect(bx + bw + 10, boxTop + boxH - 0.5, 8, 1.5);

    // Left persistent phase badge (PHASE 1 / 2 / 3)
    ctx.font = `700 9.5px ${THEME.fontUI}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = boss.phase === 3 ? '#f8a880' : '#ebd094';
    ctx.fillText(narrow ? `P${boss.phase}` : `PHASE ${boss.phase}`, bx - 10, by - 8);

    // Centered boss title
    ctx.font = `700 11px ${THEME.fontDisplay}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = boss.hurtFlash > 0 ? '#fde68a' : '#f8f4ea';
    ctx.fillText(boss.name.toUpperCase(), viewportW / 2, by - 8);

    // Persistent high-contrast tactical status badge (NEVER blank or fading prematurely!)
    let statusLabel = 'WATCH TELEGRAPH';
    let statusBg = 'rgba(24, 30, 42, 0.90)';
    let statusBorder = 'rgba(201, 162, 94, 0.45)';
    let statusText = '#e8dec8';
    if (boss.shieldActive) {
      const targetEra = boss.shieldTimeline === 'present' ? 'PAST' : 'PRESENT';
      statusLabel = `SHIFT → ${targetEra}`;
      statusBg = boss.shieldTimeline === 'present' ? 'rgba(54, 38, 14, 0.96)' : 'rgba(12, 42, 44, 0.96)';
      statusBorder = boss.shieldTimeline === 'present' ? 'rgba(245, 207, 132, 0.92)' : 'rgba(126, 226, 218, 0.92)';
      statusText = boss.shieldTimeline === 'present' ? '#ffdfa0' : '#bdf5ee';
    } else if (isWardShattered) {
      statusLabel = 'WARD SHATTERED · VULNERABLE';
      statusBg = 'rgba(14, 42, 28, 0.96)';
      statusBorder = 'rgba(116, 226, 166, 0.92)';
      statusText = '#c4fae0';
    } else if (isVulnerable) {
      statusLabel = 'VULNERABLE';
      statusBg = 'rgba(18, 42, 30, 0.95)';
      statusBorder = 'rgba(136, 218, 174, 0.85)';
      statusText = '#d8fce8';
    } else if (boss.state === 'telegraph') {
      const isCleave = boss.telegraphKind === 'cleave';
      statusLabel = isCleave ? 'CLEAVE · JUMP/DASH' : 'VOLLEY · DODGE';
      statusBg = isCleave ? 'rgba(54, 16, 24, 0.96)' : 'rgba(52, 34, 12, 0.96)';
      statusBorder = isCleave ? 'rgba(255, 96, 118, 0.92)' : 'rgba(245, 166, 35, 0.92)';
      statusText = isCleave ? '#ffc4cc' : '#ffe2a4';
    }

    ctx.font = `700 9px ${THEME.fontUI}`;
    const pillPadX = 6;
    const pillW = Math.ceil(ctx.measureText(statusLabel).width) + pillPadX * 2;
    const pillH = 14;
    if (narrow) {
      const pillX = viewportW / 2 - pillW / 2;
      const pillY = by + bh + 4;
      ctx.fillStyle = statusBg;
      ctx.fillRect(pillX, pillY, pillW, pillH);
      ctx.strokeStyle = statusBorder;
      ctx.lineWidth = 1;
      ctx.strokeRect(pillX, pillY, pillW, pillH);
      ctx.textAlign = 'center';
      ctx.fillStyle = statusText;
      ctx.fillText(statusLabel, viewportW / 2, pillY + 10);
    } else {
      const pillX = bx + bw + 10 - pillW;
      const pillY = by - 18;
      // Only show right-aligned if clear of title; otherwise dock neatly below HP bar
      const titleHalfW = 104;
      if (pillX > viewportW / 2 + titleHalfW) {
        ctx.fillStyle = statusBg;
        ctx.fillRect(pillX, pillY, pillW, pillH);
        ctx.strokeStyle = statusBorder;
        ctx.lineWidth = 1;
        ctx.strokeRect(pillX, pillY, pillW, pillH);
        ctx.textAlign = 'center';
        ctx.fillStyle = statusText;
        ctx.fillText(statusLabel, pillX + pillW / 2, pillY + 10);
      } else {
        // Expand cleanly below bar without crowding boss name
        ctx.fillStyle = 'rgba(7, 11, 19, 0.96)';
        ctx.fillRect(bx - 16, by + bh + 2, bw + 32, 18);
        ctx.strokeStyle = statusBorder;
        ctx.lineWidth = 1;
        ctx.strokeRect(viewportW / 2 - pillW / 2, by + bh + 4, pillW, pillH);
        ctx.fillStyle = statusBg;
        ctx.fillRect(viewportW / 2 - pillW / 2 + 0.5, by + bh + 4.5, pillW - 1, pillH - 1);
        ctx.textAlign = 'center';
        ctx.fillStyle = statusText;
        ctx.fillText(statusLabel, viewportW / 2, by + bh + 14);
      }
    }

    ctx.fillStyle = 'rgba(24, 28, 36, 0.92)';
    ctx.fillRect(bx, by, bw, bh);
    const hpRatio = Math.max(0, boss.hp / boss.maxHp);
    const barGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
    if (boss.hurtFlash > 0) {
      barGrad.addColorStop(0, '#fde68a');
      barGrad.addColorStop(1, '#d97706');
    } else if (hpRatio > 0.35) {
      barGrad.addColorStop(0, '#d85562');
      barGrad.addColorStop(1, '#7a2530');
    } else {
      barGrad.addColorStop(0, '#e0a558');
      barGrad.addColorStop(1, '#8c5a26');
    }
    ctx.fillStyle = barGrad;
    ctx.fillRect(bx, by, bw * hpRatio, bh);
    ctx.fillStyle = 'rgba(248, 236, 214, 0.28)';
    ctx.fillRect(bx, by, bw * hpRatio, 1.8);

    ctx.strokeStyle = 'rgba(201, 162, 94, 0.58)';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.restore();
  }
}
