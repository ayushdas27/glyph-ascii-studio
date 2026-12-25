/* ==========================================================================
   GLYPH ASCII Engine
   Combines:
   - Exact Python monochrome ramp: " .:-=+*#%@" (default)
   - Anti-flicker 5th-95th percentile contrast normalization (from ascii_processor.py)
   - Interactive glyph field + gravitational cursor warp + shockwave ripple
   - Particle scatter-to-image assembly intro (from main.py build_intro_particles)
   ========================================================================== */

export const CHARSETS = {
  // Exact ramp from config.py: dark (deep black) -> bright (highlights)
  classic: " .:-=+*#%@",
  detailed: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/*tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: " ░▒▓█",
  matrix: " 01",
  minimal: " .:=+#",
};

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Reusable offscreen canvas for pixel sampling
 */
const sampleCanvas = document.createElement('canvas');
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

/**
 * Computes 5th and 95th percentile luminance values to prevent flicker
 * and maximize dynamic range — ported directly from ascii_processor.py.
 */
function computePercentileRange(luminances, lowPct = 5, highPct = 95) {
  const hist = new Uint32Array(256);
  const n = luminances.length;
  for (let i = 0; i < n; i++) {
    const bin = Math.min(255, Math.max(0, Math.round(luminances[i])));
    hist[bin]++;
  }
  const lowTarget = (n * lowPct) / 100;
  const highTarget = (n * highPct) / 100;
  let cum = 0;
  let lo = 0;
  let hi = 255;
  let foundLo = false;
  for (let i = 0; i < 256; i++) {
    cum += hist[i];
    if (!foundLo && cum >= lowTarget) {
      lo = i;
      foundLo = true;
    }
    if (cum >= highTarget) {
      hi = i;
      break;
    }
  }
  if (hi - lo < 1) hi = lo + 1;
  return { lo, hi };
}

/**
 * Builds an interactive glyph particle array for an Image source.
 * Used for real-time mouse warping, shockwaves, and scatter-to-image intro.
 */
export function buildInteractiveField(source, options = {}) {
  const srcW = source.videoWidth || source.naturalWidth || source.width;
  const srcH = source.videoHeight || source.naturalHeight || source.height;
  if (!srcW || !srcH) return null;

  const {
    cols = 150,
    charset = 'classic',
    colorMode = 'color',
    monoTint = '#f5f5f5',
    brightness = 0,
    contrast = 1.2,
    saturation = 1.25,
    invert = false,
  } = options;

  const chars = CHARSETS[charset] || CHARSETS.classic;
  const charLen = chars.length;

  const cellW = Math.max(5, Math.min(14, Math.round(1220 / cols)));
  const cellH = Math.round(cellW * 1.32); // closer to Consolas 7x12 metric from config.py
  const rows = Math.max(12, Math.round((srcH / srcW) * cols * (cellW / cellH)));

  if (sampleCanvas.width !== cols || sampleCanvas.height !== rows) {
    sampleCanvas.width = cols;
    sampleCanvas.height = rows;
  }
  sampleCtx.drawImage(source, 0, 0, cols, rows);
  const data = sampleCtx.getImageData(0, 0, cols, rows).data;

  // Compute global 5th-95th percentile range across frame for crisp normalization
  const rawLums = new Float32Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    const idx = i * 4;
    rawLums[i] = 0.2126 * data[idx] + 0.7152 * data[idx + 1] + 0.0722 * data[idx + 2];
  }
  const { lo, hi } = computePercentileRange(rawLums, 5, 95);

  const targetW = cols * cellW;
  const targetH = rows * cellH;
  const fontSize = Math.round(cellH * 0.96);
  const tintRgb = hexToRgb(monoTint);
  const isColor = colorMode === 'color';

  const glyphs = [];
  for (let y = 0; y < rows; y++) {
    const ty = y * cellH + cellH * 0.52;
    for (let x = 0; x < cols; x++) {
      const pIdx = y * cols + x;
      const idx = pIdx * 4;

      let r = data[idx];
      let g = data[idx + 1];
      let b = data[idx + 2];

      // Brightness & Contrast
      r = clampByte((r - 128) * contrast + 128 + brightness);
      g = clampByte((g - 128) * contrast + 128 + brightness);
      b = clampByte((b - 128) * contrast + 128 + brightness);

      // Normalized luminance using 5th-95th percentile (like ascii_processor.py)
      const baseLum = rawLums[pIdx];
      let lum = Math.min(1, Math.max(0, (baseLum - lo) / (hi - lo)));
      // Apply user brightness/contrast bias gently on top
      lum = Math.min(1, Math.max(0, (lum - 0.5) * contrast + 0.5 + brightness / 255));
      if (invert) lum = 1 - lum;

      const charIdx = Math.min(charLen - 1, Math.max(0, Math.floor(lum * charLen)));
      const ch = chars[charIdx];
      if (ch === ' ') continue;

      const tx = x * cellW + cellW * 0.5;

      let color = '#f5f5f5';
      if (isColor) {
        const avg = 0.299 * r + 0.587 * g + 0.114 * b;
        let cr = clampByte(avg + (r - avg) * saturation);
        let cg = clampByte(avg + (g - avg) * saturation);
        let cb = clampByte(avg + (b - avg) * saturation);
        if (invert) {
          cr = 255 - cr;
          cg = 255 - cg;
          cb = 255 - cb;
        }
        cr = clampByte(cr * 1.1);
        cg = clampByte(cg * 1.1);
        cb = clampByte(cb * 1.1);
        color = `rgb(${cr},${cg},${cb})`;
      } else {
        const shade = Math.max(0.22, Math.pow(lum, 0.88));
        const mr = Math.round(tintRgb.r * shade);
        const mg = Math.round(tintRgb.g * shade);
        const mb = Math.round(tintRgb.b * shade);
        color = `rgb(${mr},${mg},${mb})`;
      }

      // Scatter start position for particle assembly intro (from main.py)
      const sx = (Math.random() * 1.12 - 0.06) * targetW;
      const sy = (Math.random() * 1.12 - 0.06) * targetH;
      const delay = Math.random() * 0.28;

      glyphs.push({
        ch,
        tx,
        ty,
        sx,
        sy,
        delay,
        color,
        lum,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  return {
    cols,
    rows,
    cellW,
    cellH,
    targetW,
    targetH,
    fontSize,
    glyphs,
  };
}

/**
 * Draws the interactive glyph field onto `outCanvas`, applying:
 * - Optional scatter-to-image intro easing
 * - Cursor gravitational lens/swirl displacement
 * - Click shockwave ripple pulse
 * - Subtle idle living shimmer
 */
export function renderInteractiveField(
  field,
  outCanvas,
  interaction,
  glow = true,
  nowMs = performance.now(),
  animateRotation = false
) {
  if (!field) return;

  if (outCanvas.width !== field.targetW || outCanvas.height !== field.targetH) {
    outCanvas.width = field.targetW;
    outCanvas.height = field.targetH;
  }

  const ctx = outCanvas.getContext('2d', { alpha: true });
  ctx.clearRect(0, 0, field.targetW, field.targetH);

  ctx.font = `600 ${field.fontSize}px Consolas, "JetBrains Mono", "Courier New", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const useGlow = glow && field.cols <= 170;
  ctx.shadowBlur = useGlow ? Math.max(2, Math.round(field.cellW * 0.38)) : 0;

  const {
    pointerActive,
    px,
    py,
    rippleActive,
    rx,
    ry,
    rippleAge,
    introActive,
    introElapsed,
    introDuration,
    interactiveEnabled,
  } = interaction;

  const radius = Math.max(85, field.targetW * 0.145);
  const radiusSq = radius * radius;
  const rippleRadius = rippleAge * field.targetW * 0.85;
  const rippleWidth = 54;
  const t = nowMs * 0.0018;

  const glyphs = field.glyphs;
  const cx = field.targetW * 0.5;
  const cy = field.targetH * 0.5;
  const ringChars = ' .:-=+*#%@';
  const ringCharLen = ringChars.length;
  const rotTime = nowMs * 0.0014;

  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i];
    let x = g.tx;
    let y = g.ty;
    let drawCh = g.ch;
    let drawColor = g.color;

    if (introActive) {
      const localT = Math.max(
        0,
        Math.min(1, (introElapsed - g.delay) / Math.max(0.01, introDuration - g.delay))
      );
      const eased = easeOutCubic(localT);
      x = g.sx + (g.tx - g.sx) * eased;
      y = g.sy + (g.ty - g.sy) * eased;
    } else {
      // Smooth stationary black hole rotation animation (accretion disk + photon ring)
      if (animateRotation) {
        const rx = g.tx - cx;
        const ry = g.ty - cy;
        const dist = Math.sqrt(rx * rx + ry * ry);
        const angle = Math.atan2(ry, rx);

        // Tilted accretion disk ellipse factor (~ -10 deg tilt matches Gargantua)
        const tilt = -0.17;
        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);
        const lx = rx * cosT - ry * sinT;
        const ly = rx * sinT + ry * cosT;
        const diskBand = Math.exp(-(ly * ly) / Math.max(180, field.targetH * field.targetH * 0.0065));
        const innerR = Math.min(field.targetW, field.targetH) * 0.14;
        const diskActive = dist > innerR ? diskBand : 0;

        // Traveling plasma waves spinning around the photon ring
        const ringSpin = 0.5 + 0.5 * Math.sin(angle * 3.0 - rotTime * 2.2 + g.phase * 0.25);
        // Horizontal accretion stream sliding left-to-right across front & back
        const diskFlow = 0.5 + 0.5 * Math.sin(lx * 0.032 - rotTime * 3.8 + dist * 0.014);
        // Subtle tangential orbital drift keeping the silhouette locked in place
        const swirlAmt = (0.35 + diskActive * 1.15) * (0.4 + 0.6 * ringSpin);
        const nx = dist > 1 ? -ry / dist : 0;
        const ny = dist > 1 ? rx / dist : 0;
        x += nx * Math.sin(rotTime * 1.6 + g.phase) * swirlAmt;
        y += ny * Math.cos(rotTime * 1.4 + g.phase) * swirlAmt;

        // Modulate glyph density slightly so the rings visibly shimmer & rotate
        const energy = diskActive * 0.65 * (diskFlow - 0.5) + (1 - diskActive) * 0.36 * (ringSpin - 0.5);
        if (g.lum > 0.16) {
          const modLum = Math.max(0.1, Math.min(0.99, g.lum + energy * 0.42));
          drawCh = ringChars[Math.min(ringCharLen - 1, Math.max(0, Math.floor(modLum * ringCharLen)))];
          if (drawCh === ' ') drawCh = '.';

          // Gentle warm doppler glow pulse on approaching bright streaks
          if (diskActive > 0.38 && diskFlow > 0.78 && g.lum > 0.32) {
            drawColor = '#fff1cc';
          }
        }
      } else if (interactiveEnabled) {
        // Gentle living shimmer for other images
        x += Math.sin(t + g.phase) * 0.35;
        y += Math.cos(t * 0.85 + g.phase) * 0.35;
      }

      if (interactiveEnabled) {
        // Cursor gravitational swirl + repulsion
        if (pointerActive) {
          const dx = x - px;
          const dy = y - py;
          const dSq = dx * dx + dy * dy;
          if (dSq < radiusSq && dSq > 0.1) {
            const d = Math.sqrt(dSq);
            const falloff = 1 - d / radius;
            const strength = falloff * falloff;
            const nx = dx / d;
            const ny = dy / d;
            const push = strength * 18;
            const swirl = strength * 11;
            x += nx * push - ny * swirl;
            y += ny * push + nx * swirl;

            if (strength > 0.35) {
              drawColor = '#fff6dc';
            }
          }
        }

        // Expanding click shockwave ripple
        if (rippleActive) {
          const rdx = x - rx;
          const rdy = y - ry;
          const rDist = Math.sqrt(rdx * rdx + rdy * rdy);
          const band = Math.abs(rDist - rippleRadius);
          if (band < rippleWidth) {
            const fade = Math.max(0, 1 - rippleAge / 1.1);
            const wave = (1 - band / rippleWidth) * fade;
            const inv = rDist > 0.001 ? 1 / rDist : 0;
            x += rdx * inv * wave * 18;
            y += rdy * inv * wave * 18;
            if (wave > 0.42) drawColor = '#fff6dc';
          }
        }
      }
    }

    ctx.fillStyle = drawColor;
    if (useGlow) ctx.shadowColor = drawColor;
    ctx.fillText(drawCh, x, y);
  }

  ctx.shadowBlur = 0;
}

/**
 * Fast direct frame renderer (used for Video mode & Split Compare original paint)
 */
export function renderAsciiFrame(
  source,
  outCanvas,
  options = {},
  origCanvas = null,
  interaction = null
) {
  const srcW = source.videoWidth || source.naturalWidth || source.width;
  const srcH = source.videoHeight || source.naturalHeight || source.height;
  if (!srcW || !srcH) return { cols: 0, rows: 0 };

  const {
    cols = 150,
    charset = 'classic',
    colorMode = 'color',
    monoTint = '#f5f5f5',
    brightness = 0,
    contrast = 1.2,
    saturation = 1.25,
    invert = false,
    glow = true,
  } = options;

  const chars = CHARSETS[charset] || CHARSETS.classic;
  const charLen = chars.length;

  const cellW = Math.max(5, Math.min(14, Math.round(1220 / cols)));
  const cellH = Math.round(cellW * 1.32);
  const rows = Math.max(12, Math.round((srcH / srcW) * cols * (cellW / cellH)));

  if (sampleCanvas.width !== cols || sampleCanvas.height !== rows) {
    sampleCanvas.width = cols;
    sampleCanvas.height = rows;
  }
  sampleCtx.drawImage(source, 0, 0, cols, rows);
  const imgData = sampleCtx.getImageData(0, 0, cols, rows).data;

  const targetW = cols * cellW;
  const targetH = rows * cellH;
  if (outCanvas.width !== targetW || outCanvas.height !== targetH) {
    outCanvas.width = targetW;
    outCanvas.height = targetH;
  }

  const ctx = outCanvas.getContext('2d', { alpha: true });
  ctx.clearRect(0, 0, targetW, targetH);

  if (origCanvas) {
    if (origCanvas.width !== targetW || origCanvas.height !== targetH) {
      origCanvas.width = targetW;
      origCanvas.height = targetH;
    }
    const oCtx = origCanvas.getContext('2d');
    oCtx.drawImage(source, 0, 0, targetW, targetH);
  }

  const fontSize = Math.round(cellH * 0.96);
  ctx.font = `600 ${fontSize}px Consolas, "JetBrains Mono", "Courier New", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const tintRgb = hexToRgb(monoTint);
  const isColor = colorMode === 'color';
  const useGlow = glow && cols <= 170;
  ctx.shadowBlur = useGlow ? Math.max(2, Math.round(cellW * 0.38)) : 0;

  // Anti-flicker 5-95 percentile normalization (per frame for live video)
  const rawLums = new Float32Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    const idx = i * 4;
    rawLums[i] = 0.2126 * imgData[idx] + 0.7152 * imgData[idx + 1] + 0.0722 * imgData[idx + 2];
  }
  const { lo, hi } = computePercentileRange(rawLums, 5, 95);

  const useInteract = interaction && interaction.interactiveEnabled;
  const radius = Math.max(90, targetW * 0.13);
  const radiusSq = radius * radius;
  const rippleActive = useInteract && interaction.rippleActive;
  const rippleRadius = rippleActive ? interaction.rippleAge * targetW * 0.85 : 0;
  const rippleWidth = 54;

  for (let y = 0; y < rows; y++) {
    const pyBase = y * cellH + cellH * 0.52;
    for (let x = 0; x < cols; x++) {
      const pIdx = y * cols + x;
      const idx = pIdx * 4;
      let r = clampByte((imgData[idx] - 128) * contrast + 128 + brightness);
      let g = clampByte((imgData[idx + 1] - 128) * contrast + 128 + brightness);
      let b = clampByte((imgData[idx + 2] - 128) * contrast + 128 + brightness);

      let lum = Math.min(1, Math.max(0, (rawLums[pIdx] - lo) / (hi - lo)));
      lum = Math.min(1, Math.max(0, (lum - 0.5) * contrast + 0.5 + brightness / 255));
      if (invert) lum = 1 - lum;

      const charIdx = Math.min(charLen - 1, Math.max(0, Math.floor(lum * charLen)));
      const ch = chars[charIdx];
      if (ch === ' ') continue;

      let px = x * cellW + cellW * 0.5;
      let py = pyBase;
      let highlight = false;

      if (useInteract) {
        if (interaction.pointerActive) {
          const dx = px - interaction.px;
          const dy = py - interaction.py;
          const dSq = dx * dx + dy * dy;
          if (dSq < radiusSq && dSq > 0.1) {
            const d = Math.sqrt(dSq);
            const f = 1 - d / radius;
            const s = f * f;
            const nx = dx / d;
            const ny = dy / d;
            px += nx * s * 16 - ny * s * 11;
            py += ny * s * 16 + nx * s * 11;
            if (s > 0.36) highlight = true;
          }
        }
        if (rippleActive) {
          const rdx = px - interaction.rx;
          const rdy = py - interaction.ry;
          const rDist = Math.sqrt(rdx * rdx + rdy * rdy);
          const band = Math.abs(rDist - rippleRadius);
          if (band < rippleWidth) {
            const fade = Math.max(0, 1 - interaction.rippleAge / 1.1);
            const wave = (1 - band / rippleWidth) * fade;
            const inv = rDist > 0.001 ? 1 / rDist : 0;
            px += rdx * inv * wave * 18;
            py += rdy * inv * wave * 18;
            if (wave > 0.42) highlight = true;
          }
        }
      }

      if (highlight) {
        ctx.fillStyle = '#fff6dc';
        if (useGlow) ctx.shadowColor = '#ffcf6e';
      } else if (isColor) {
        const avg = 0.299 * r + 0.587 * g + 0.114 * b;
        let cr = clampByte((avg + (r - avg) * saturation) * 1.1);
        let cg = clampByte((avg + (g - avg) * saturation) * 1.1);
        let cb = clampByte((avg + (b - avg) * saturation) * 1.1);
        if (invert) {
          cr = 255 - cr;
          cg = 255 - cg;
          cb = 255 - cb;
        }
        const colStr = `rgb(${cr},${cg},${cb})`;
        ctx.fillStyle = colStr;
        if (useGlow) ctx.shadowColor = colStr;
      } else {
        const shade = Math.max(0.22, Math.pow(lum, 0.88));
        const monoStr = `rgb(${Math.round(tintRgb.r * shade)},${Math.round(tintRgb.g * shade)},${Math.round(tintRgb.b * shade)})`;
        ctx.fillStyle = monoStr;
        if (useGlow) ctx.shadowColor = monoStr;
      }

      ctx.fillText(ch, px, py);
    }
  }

  ctx.shadowBlur = 0;
  return { cols, rows };
}

/**
 * Generates plain ASCII text for Clipboard / .TXT export
 */
export function extractAsciiText(source, options = {}) {
  const srcW = source.videoWidth || source.naturalWidth || source.width;
  const srcH = source.videoHeight || source.naturalHeight || source.height;
  if (!srcW || !srcH) return '';

  const {
    cols = 150,
    charset = 'classic',
    brightness = 0,
    contrast = 1.2,
    invert = false,
  } = options;

  const chars = CHARSETS[charset] || CHARSETS.classic;
  const charLen = chars.length;
  const rows = Math.max(10, Math.round((srcH / srcW) * cols * 0.5));

  const c = document.createElement('canvas');
  c.width = cols;
  c.height = rows;
  const cCtx = c.getContext('2d', { willReadFrequently: true });
  cCtx.drawImage(source, 0, 0, cols, rows);
  const data = cCtx.getImageData(0, 0, cols, rows).data;

  const lines = [];
  for (let y = 0; y < rows; y++) {
    let line = '';
    for (let x = 0; x < cols; x++) {
      const idx = (y * cols + x) * 4;
      const r = clampByte((data[idx] - 128) * contrast + 128 + brightness);
      const g = clampByte((data[idx + 1] - 128) * contrast + 128 + brightness);
      const b = clampByte((data[idx + 2] - 128) * contrast + 128 + brightness);
      let lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      if (invert) lum = 1 - lum;
      const charIdx = Math.min(charLen - 1, Math.max(0, Math.floor(lum * charLen)));
      line += chars[charIdx];
    }
    lines.push(line);
  }
  return lines.join('\n');
}
