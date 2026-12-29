export interface FocalPoint {
  x: number;
  y: number;
}

/**
 * Samples the central 60% of the image to find a vibrant, high-contrast pixel
 * (avoiding pure black/white margins) so Attempt 1 is always a real color from the art.
 */
export function pickFocalPoint(img: HTMLImageElement, seed: number): FocalPoint {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const ctx = offscreen.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { x: Math.floor(w / 2), y: Math.floor(h / 2) };
  }

  ctx.drawImage(img, 0, 0, w, h);

  const xMin = Math.floor(w * 0.22);
  const xMax = Math.floor(w * 0.78);
  const yMin = Math.floor(h * 0.18);
  const yMax = Math.floor(h * 0.75);

  const stepX = Math.max(4, Math.floor((xMax - xMin) / 16));
  const stepY = Math.max(4, Math.floor((yMax - yMin) / 16));

  const candidates: Array<{ x: number; y: number; score: number }> = [];

  for (let y = yMin; y <= yMax; y += stepY) {
    for (let x = xMin; x <= xMax; x += stepX) {
      const data = ctx.getImageData(x, y, 1, 1).data;
      const r = data[0];
      const g = data[1];
      const b = data[2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC - minC;
      const lum = (r + g + b) / 3;

      // Prefer saturated, mid-luminance pixels (not near-black or near-white)
      if (lum > 28 && lum < 232) {
        const lumScore = 1 - Math.abs(lum - 128) / 128;
        const score = sat * 1.4 + lumScore * 50;
        candidates.push({ x, y, score });
      }
    }
  }

  if (candidates.length === 0) {
    return { x: Math.floor(w / 2), y: Math.floor(h / 2) };
  }

  candidates.sort((a, b) => b.score - a.score);
  const topPool = candidates.slice(0, Math.min(12, candidates.length));
  const chosen = topPool[Math.abs(seed) % topPool.length];
  return { x: chosen.x, y: chosen.y };
}

/**
 * Draws the anime artwork at the requested zoom stage:
 * - stage 1: 1x1 pixel magnified to fill the canvas
 * - stage 2: ~14% crop around the focal pixel
 * - stage 3: ~44% crop around the focal pixel
 * - stage 4: Full reveal (100% of image, contained cleanly)
 */
export function drawZoomStage(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  focal: FocalPoint,
  stage: 1 | 2 | 3 | 4
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cw = canvas.width;
  const ch = canvas.height;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const minDim = Math.min(iw, ih);

  ctx.clearRect(0, 0, cw, ch);

  if (stage === 1) {
    // Exact 1x1 pixel stretched to fill the entire viewport
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, focal.x, focal.y, 1, 1, 0, 0, cw, ch);
    return;
  }

  if (stage === 2 || stage === 3) {
    const ratio = stage === 2 ? 0.14 : 0.44;
    const cropSize = Math.max(12, Math.round(minDim * ratio));
    const half = Math.floor(cropSize / 2);

    const sx = Math.max(0, Math.min(iw - cropSize, focal.x - half));
    const sy = Math.max(0, Math.min(ih - cropSize, focal.y - half));

    ctx.imageSmoothingEnabled = stage === 3;
    ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, cw, ch);
    return;
  }

  // Stage 4: Full reveal — clean dark manga backdrop + crisp centered full scene
  ctx.fillStyle = '#181822';
  ctx.fillRect(0, 0, cw, ch);

  ctx.imageSmoothingEnabled = true;
  const containScale = Math.min((cw * 0.94) / iw, (ch * 0.94) / ih);
  const fgW = iw * containScale;
  const fgH = ih * containScale;
  const fgX = (cw - fgW) / 2;
  const fgY = (ch - fgH) / 2;

  // Crisp manga frame around revealed scene
  ctx.fillStyle = '#111111';
  ctx.fillRect(fgX - 4, fgY - 4, fgW + 8, fgH + 8);
  ctx.drawImage(img, fgX, fgY, fgW, fgH);
}

/**
 * Draws the anime artwork for Pixelate Reveal mode:
 * - stage 1: Very heavily pixelated (10x6 blocks)
 * - stage 2: Medium pixelated (24x14 blocks)
 * - stage 3: Lightly pixelated (54x32 blocks)
 * - stage 4: Full crisp reveal
 */
export function drawPixelateStage(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  stage: 1 | 2 | 3 | 4,
  _seed = 42
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cw = canvas.width;
  const ch = canvas.height;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;

  ctx.clearRect(0, 0, cw, ch);

  if (stage === 4) {
    drawZoomStage(canvas, img, { x: Math.floor(iw / 2), y: Math.floor(ih / 2) }, 4);
    return;
  }

  const grid =
    stage === 1
      ? { cols: 10, rows: 6 }
      : stage === 2
        ? { cols: 24, rows: 14 }
        : { cols: 54, rows: 32 };

  const tiny = document.createElement('canvas');
  tiny.width = grid.cols;
  tiny.height = grid.rows;
  const tctx = tiny.getContext('2d');
  if (!tctx) return;

  const coverScale = Math.max(grid.cols / iw, grid.rows / ih);
  const dw = iw * coverScale;
  const dh = ih * coverScale;
  tctx.imageSmoothingEnabled = true;
  tctx.drawImage(img, (grid.cols - dw) / 2, (grid.rows - dh) / 2, dw, dh);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tiny, 0, 0, grid.cols, grid.rows, 0, 0, cw, ch);
}
