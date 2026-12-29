export type Dir8 = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';
export type Dir4 = 'n' | 'e' | 's' | 'w';

export interface SpriteContentBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SpriteActionConfig {
  imageUrl: string;
  totalFrames: number;
  frameWidth: number;
  frameHeight: number;
  fps: number;
  loop?: boolean;
  contentBox?: SpriteContentBox;
  anchor?: 'grounded' | 'center';
  /** Optional per-strip horizontal flip to normalize a mis-oriented strip relative to baseFacing. */
  flipX?: boolean;
  /** Optional per-strip uniform scale correction when a strip was painted smaller/larger inside its cell relative to idle. */
  visualScale?: number;
}

export interface SpriteAnimationState {
  currentAction: string;
  currentFrame: number;
  timer: number;
}

// Global weak caches so alpha bounds & image lookups are computed at most ONCE per asset image!
const singleImageBoxCache = new WeakMap<
  HTMLImageElement,
  SpriteContentBox | null
>();
const spriteSheetBoxCache = new Map<
  string,
  {box: SpriteContentBox; anchor: 'grounded' | 'center'}
>();

let sharedProbeCanvas: HTMLCanvasElement | null = null;
function getProbeCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  if (!sharedProbeCanvas) {
    sharedProbeCanvas = document.createElement('canvas');
  }
  if (sharedProbeCanvas.width !== w) sharedProbeCanvas.width = w;
  if (sharedProbeCanvas.height !== h) sharedProbeCanvas.height = h;
  const ctx = sharedProbeCanvas.getContext('2d', {willReadFrequently: true});
  if (!ctx) return null;
  return {canvas: sharedProbeCanvas, ctx};
}

/**
 * Measures the exact non-transparent painted bounding box (`alpha > 16`)
 * of a standalone static image (like `movable_rune_block`), cached per HTMLImageElement.
 * Falls back cleanly to the full image rect if tainted/CORS-blocked.
 */
export function measureImageAlphaBounds(
  img: HTMLImageElement | null | undefined,
): SpriteContentBox | null {
  if (!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return null;
  }
  if (singleImageBoxCache.has(img)) {
    return singleImageBoxCache.get(img) ?? null;
  }
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const fullBox: SpriteContentBox = {x: 0, y: 0, width: w, height: h};
  const probe = getProbeCanvas(w, h);
  if (!probe) {
    singleImageBoxCache.set(img, fullBox);
    return fullBox;
  }
  try {
    const {ctx} = probe;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const step = Math.max(1, Math.floor(Math.min(w, h) / 256));
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let found = false;
    for (let py = 0; py < h; py += step) {
      const rowOffset = py * w * 4;
      for (let px = 0; px < w; px += step) {
        if (data[rowOffset + px * 4 + 3] > 16) {
          found = true;
          if (px < minX) minX = px;
          if (py < minY) minY = py;
          if (px + step > maxX) maxX = Math.min(w, px + step);
          if (py + step > maxY) maxY = Math.min(h, py + step);
        }
      }
    }
    const result =
      found && maxX > minX && maxY > minY
        ? {x: minX, y: minY, width: maxX - minX, height: maxY - minY}
        : fullBox;
    singleImageBoxCache.set(img, result);
    return result;
  } catch {
    singleImageBoxCache.set(img, fullBox);
    return fullBox;
  }
}

export interface SpriteDrawRect {
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  scale: number;
  anchor: 'grounded' | 'center';
}

/**
 * Pure canonical sprite scaling calculator shared by runtime rendering AND
 * deterministic regression tests.
 *
 * Computes ONE uniform screen-pixels-per-source-pixel scale from the entity's
 * canonical `idle` contentBox fitting inside `(width, height)`. Every action
 * strip (`walk`, `run`, `attack`, `cast_spell`, `hurt`, `death`) renders at
 * that exact same uniform scale so weapon overhangs or crouched poses NEVER
 * visually shrink or balloon the character mid-fight!
 */
export function computeCanonicalSpriteDrawRect(
  box: SpriteContentBox,
  baselineBox: SpriteContentBox,
  x: number,
  y: number,
  width: number,
  height: number,
  anchor: 'grounded' | 'center',
  visualScale = 1,
): SpriteDrawRect {
  const baseW = Math.max(1, baselineBox.width);
  const baseH = Math.max(1, baselineBox.height);
  const boxW = Math.max(1, box.width);
  const boxH = Math.max(1, box.height);
  const safeMult =
    Number.isFinite(visualScale) && visualScale > 0 ? visualScale : 1;
  const scale = Math.min(width / baseW, height / baseH) * safeMult;
  const drawW = boxW * scale;
  const drawH = boxH * scale;
  const drawX = x + (width - drawW) / 2;
  const drawY =
    anchor === 'grounded' ? y + height - drawH : y + (height - drawH) / 2;
  return {drawX, drawY, drawW, drawH, scale, anchor};
}

export class SpriteRenderer {
  private configs: Record<string, SpriteActionConfig>;
  private resolvedImgCache: Map<
    string,
    {img: HTMLImageElement; effectiveConfig: SpriteActionConfig}
  > = new Map();

  constructor(configs: Record<string, SpriteActionConfig>) {
    this.configs = configs;
  }

  getActionConfigs(): Readonly<Record<string, SpriteActionConfig>> {
    return this.configs;
  }

  getBaselineActionKey(): string {
    return this.resolveAction('idle');
  }

  static get8DirFromVector(
    vx: number,
    vy: number,
    fallback: Dir8 = 's',
  ): Dir8 {
    if (Math.hypot(vx, vy) < 0.01) return fallback;
    const octant = Math.round(Math.atan2(vy, vx) / (Math.PI / 4));
    const octantMap: Record<number, Dir8> = {
      0: 'e',
      1: 'se',
      2: 's',
      3: 'sw',
      4: 'w',
      [-4]: 'w',
      [-3]: 'nw',
      [-2]: 'n',
      [-1]: 'ne',
    };
    return octantMap[octant] ?? fallback;
  }

  static get4DirFromVector(
    vx: number,
    vy: number,
    fallback: Dir4 = 's',
  ): Dir4 {
    if (Math.hypot(vx, vy) < 0.01) return fallback;
    if (Math.abs(vx) >= Math.abs(vy)) {
      return vx >= 0 ? 'e' : 'w';
    }
    return vy >= 0 ? 's' : 'n';
  }

  resolveAction(preferredAction: string, fallbackAction = 'idle'): string {
    if (this.configs[preferredAction]) return preferredAction;
    if (this.configs[fallbackAction]) return fallbackAction;
    const firstKey = Object.keys(this.configs)[0];
    return firstKey ?? preferredAction;
  }

  /**
   * Zero-allocation in-place animation stepping for 60 FPS GC-free simulation.
   */
  stepState(state: SpriteAnimationState, deltaTime: number): void {
    const actionKey = this.resolveAction(state.currentAction);
    const config = this.configs[actionKey];
    if (!config) return;
    if (actionKey !== state.currentAction) {
      state.currentAction = actionKey;
      state.currentFrame = 0;
      state.timer = 0;
    }
    state.timer += deltaTime;
    const frameDuration = 1 / Math.max(1, config.fps);
    if (state.timer >= frameDuration) {
      const framesToAdvance = Math.floor(state.timer / frameDuration);
      state.timer %= frameDuration;
      const rawNext = state.currentFrame + framesToAdvance;
      if (config.loop === false && rawNext >= config.totalFrames) {
        state.currentFrame = config.totalFrames - 1;
      } else {
        state.currentFrame = rawNext % Math.max(1, config.totalFrames);
      }
    }
  }

  getNextState(
    currentState: SpriteAnimationState,
    deltaTime: number,
  ): SpriteAnimationState {
    const nextState: SpriteAnimationState = {
      currentAction: currentState.currentAction,
      currentFrame: currentState.currentFrame,
      timer: currentState.timer,
    };
    this.stepState(nextState, deltaTime);
    return nextState;
  }

  /**
   * Automatically measures each loaded spritesheet's exact non-transparent painted bounds (`alpha > 16`)
   * across sampled frames (cached once per URL) so grounded feet/bases rest EXACTLY flush on terrain!
   * Falls back to `config.contentBox` only if cross-origin pixel access is blocked.
   */
  private getEffectiveBounds(
    img: HTMLImageElement,
    config: SpriteActionConfig,
  ): {box: SpriteContentBox; anchor: 'grounded' | 'center'} {
    const cacheKey = `${config.imageUrl}|${config.frameWidth}x${config.frameHeight}|${config.totalFrames}`;
    const cached = spriteSheetBoxCache.get(cacheKey);
    if (cached) {
      return {
        box: cached.box,
        anchor: config.anchor ?? cached.anchor,
      };
    }

    const fallbackBox =
      config.contentBox && config.contentBox.width > 0 && config.contentBox.height > 0
        ? config.contentBox
        : {x: 0, y: 0, width: config.frameWidth, height: config.frameHeight};
    const fallbackBounds = {
      box: fallbackBox,
      anchor: (config.anchor ?? 'center') as 'grounded' | 'center',
    };

    const fw = config.frameWidth;
    const fh = config.frameHeight;
    // Downscale probe to max 128px per frame edge for blazing-fast one-time startup scan
    const probeScale = Math.min(1, 128 / Math.max(fw, fh));
    const pw = Math.max(16, Math.round(fw * probeScale));
    const ph = Math.max(16, Math.round(fh * probeScale));
    const probe = getProbeCanvas(pw, ph);
    if (!probe) {
      spriteSheetBoxCache.set(cacheKey, fallbackBounds);
      return fallbackBounds;
    }

    try {
      const {ctx: pctx} = probe;
      const framesPerRow = Math.max(1, Math.floor(img.naturalWidth / fw));
      const totalRows = Math.max(1, Math.floor(img.naturalHeight / fh));
      const maxValidFrames = Math.min(
        Math.max(1, config.totalFrames),
        framesPerRow * totalRows,
      );
      const sampleCount = Math.min(maxValidFrames, 8);
      const stride = Math.max(1, Math.floor(maxValidFrames / sampleCount));

      let minX = pw;
      let minY = ph;
      let maxX = 0;
      let maxY = 0;
      let found = false;

      for (let i = 0; i < maxValidFrames; i += stride) {
        const sx = (i % framesPerRow) * fw;
        const sy = Math.floor(i / framesPerRow) * fh;
        pctx.clearRect(0, 0, pw, ph);
        pctx.drawImage(img, sx, sy, fw, fh, 0, 0, pw, ph);
        const data = pctx.getImageData(0, 0, pw, ph).data;
        for (let py = 0; py < ph; py++) {
          const rowOff = py * pw * 4;
          for (let px = 0; px < pw; px++) {
            if (data[rowOff + px * 4 + 3] > 16) {
              found = true;
              if (px < minX) minX = px;
              if (py < minY) minY = py;
              if (px + 1 > maxX) maxX = px + 1;
              if (py + 1 > maxY) maxY = py + 1;
            }
          }
        }
      }

      if (found && maxX > minX && maxY > minY) {
        const inv = 1 / probeScale;
        // Convert back to exact source frame coordinates (tight bottom edge so +0px gap!)
        const rx = Math.max(0, Math.floor(minX * inv));
        const ry = Math.max(0, Math.floor(minY * inv));
        const rw = Math.min(fw - rx, Math.ceil((maxX - minX) * inv));
        const rh = Math.min(fh - ry, Math.ceil((maxY - minY) * inv));
        const bottomPad = fh - (ry + rh);
        const inferredAnchor: 'grounded' | 'center' =
          bottomPad <= 48 && ry >= bottomPad - 8 ? 'grounded' : 'center';
        const measured = {
          box: {x: rx, y: ry, width: rw, height: rh},
          anchor: config.anchor ?? inferredAnchor,
        };
        spriteSheetBoxCache.set(cacheKey, measured);
        return measured;
      }
    } catch {
      // Cross-origin or tainted canvas fallback to static contentBox
    }

    spriteSheetBoxCache.set(cacheKey, fallbackBounds);
    return fallbackBounds;
  }

  /**
   * Eagerly pre-measures alpha bounds once assets are ready so first gameplay frame has zero hitch.
   */
  warmCache(loadedImages: Record<string, HTMLImageElement | null>): void {
    for (const key of Object.keys(this.configs)) {
      const cfg = this.configs[key];
      const resolved = this.resolveLoadedImage(cfg, loadedImages);
      if (resolved) {
        this.getEffectiveBounds(resolved.img, resolved.effectiveConfig);
      }
    }
  }

  private resolveLoadedImage(
    config: SpriteActionConfig,
    loadedImages: Record<string, HTMLImageElement | null>,
  ): {img: HTMLImageElement; effectiveConfig: SpriteActionConfig} | null {
    const cached = this.resolvedImgCache.get(config.imageUrl);
    if (
      cached &&
      cached.img.complete &&
      cached.img.naturalWidth > 0
    ) {
      return cached;
    }

    const isReady = (
      el: HTMLImageElement | null | undefined,
    ): el is HTMLImageElement =>
      Boolean(el && el.complete && el.naturalWidth > 0);

    const lookupSingleImage = (url: string): HTMLImageElement | null => {
      const direct = loadedImages[url];
      if (isReady(direct)) return direct;
      const rawName = url.split('?')[0].split('/').pop() ?? '';
      const stem = rawName.replace(/\.[a-z0-9]+$/i, '');
      if (stem && isReady(loadedImages[stem])) return loadedImages[stem]!;
      if (rawName) {
        for (const candidate of Object.values(loadedImages)) {
          if (isReady(candidate) && candidate.src.includes(rawName)) {
            return candidate;
          }
        }
      }
      return null;
    };

    const primaryImg = lookupSingleImage(config.imageUrl);
    if (primaryImg) {
      const result = {img: primaryImg, effectiveConfig: config};
      this.resolvedImgCache.set(config.imageUrl, result);
      return result;
    }

    for (const fallbackKey of ['idle', 'walk_s', 'walk', 'other']) {
      const siblingCfg = this.configs[fallbackKey];
      if (siblingCfg) {
        const siblingImg = lookupSingleImage(siblingCfg.imageUrl);
        if (siblingImg) {
          const result = {img: siblingImg, effectiveConfig: siblingCfg};
          this.resolvedImgCache.set(config.imageUrl, result);
          return result;
        }
      }
    }
    for (const siblingCfg of Object.values(this.configs)) {
      const siblingImg = lookupSingleImage(siblingCfg.imageUrl);
      if (siblingImg) {
        const result = {img: siblingImg, effectiveConfig: siblingCfg};
        this.resolvedImgCache.set(config.imageUrl, result);
        return result;
      }
    }
    return null;
  }

  /**
   * Draws the current frame scaled neatly inside `(x, y, width, height)`.
   * When `anchor === 'grounded'`, the exact measured bottom non-transparent edge sits
   * flush at `y + height` (`+0px` gap).
   */
  draw(
    ctx: CanvasRenderingContext2D,
    state: SpriteAnimationState,
    x: number,
    y: number,
    width: number,
    height: number,
    loadedImages: Record<string, HTMLImageElement | null>,
    flipX = false,
  ) {
    const actionKey = this.resolveAction(state.currentAction);
    const config = this.configs[actionKey];
    if (!config) return;

    const resolved = this.resolveLoadedImage(config, loadedImages);
    if (!resolved) return;
    const {img, effectiveConfig} = resolved;

    const framesPerRow = Math.max(
      1,
      Math.floor(img.naturalWidth / effectiveConfig.frameWidth),
    );
    const frameIdx =
      state.currentFrame % Math.max(1, effectiveConfig.totalFrames);
    const cellX = (frameIdx % framesPerRow) * effectiveConfig.frameWidth;
    const cellY =
      Math.floor(frameIdx / framesPerRow) * effectiveConfig.frameHeight;

    const {box, anchor} = this.getEffectiveBounds(img, effectiveConfig);
    // Clamp strictly inside the single 512px frame cell so neighboring frames never bleed
    const sx = Math.max(cellX, Math.min(cellX + effectiveConfig.frameWidth - 1, cellX + Math.floor(box.x)));
    const sy = Math.max(cellY, Math.min(cellY + effectiveConfig.frameHeight - 1, cellY + Math.floor(box.y)));
    const sw = Math.max(1, Math.min(cellX + effectiveConfig.frameWidth - sx, Math.ceil(box.width)));
    const sh = Math.max(1, Math.min(cellY + effectiveConfig.frameHeight - sy, Math.ceil(box.height)));

    // Use ONE canonical uniform scale from the entity's `idle` strip so weapon overhangs
    // or crouched poses NEVER visually shrink or balloon across action transitions!
    let baselineBox: SpriteContentBox = {x: 0, y: 0, width: sw, height: sh};
    const baseKey = this.getBaselineActionKey();
    const baseCfg = this.configs[baseKey];
    if (baseCfg) {
      if (baseCfg.imageUrl === effectiveConfig.imageUrl) {
        baselineBox = {x: 0, y: 0, width: sw, height: sh};
      } else {
        const baseResolved = this.resolveLoadedImage(baseCfg, loadedImages);
        if (baseResolved) {
          const baseMeasured = this.getEffectiveBounds(
            baseResolved.img,
            baseResolved.effectiveConfig,
          );
          const bx = Math.max(0, Math.min(baseResolved.effectiveConfig.frameWidth - 1, Math.floor(baseMeasured.box.x)));
          const by = Math.max(0, Math.min(baseResolved.effectiveConfig.frameHeight - 1, Math.floor(baseMeasured.box.y)));
          baselineBox = {
            x: bx,
            y: by,
            width: Math.max(1, Math.min(baseResolved.effectiveConfig.frameWidth - bx, Math.ceil(baseMeasured.box.width))),
            height: Math.max(1, Math.min(baseResolved.effectiveConfig.frameHeight - by, Math.ceil(baseMeasured.box.height))),
          };
        } else if (baseCfg.contentBox && baseCfg.contentBox.width > 0 && baseCfg.contentBox.height > 0) {
          baselineBox = baseCfg.contentBox;
        }
      }
    }

    const rect = computeCanonicalSpriteDrawRect(
      {x: 0, y: 0, width: sw, height: sh},
      baselineBox,
      x,
      y,
      width,
      height,
      anchor,
      effectiveConfig.visualScale ?? 1,
    );
    const drawW = rect.drawW;
    const drawH = rect.drawH;
    const drawX = Math.round(rect.drawX);
    const drawY = Math.round(rect.drawY);

    const effectiveFlipX = Boolean(flipX) !== Boolean(effectiveConfig.flipX);
    if (effectiveFlipX) {
      ctx.save();
      ctx.translate(drawX + drawW / 2, drawY);
      ctx.scale(-1, 1);
      ctx.drawImage(
        img,
        sx,
        sy,
        sw,
        sh,
        -drawW / 2,
        0,
        drawW,
        drawH,
      );
      ctx.restore();
      return;
    }

    ctx.drawImage(
      img,
      sx,
      sy,
      sw,
      sh,
      drawX,
      drawY,
      drawW,
      drawH,
    );
  }
}
