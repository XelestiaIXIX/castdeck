#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const OUT_DIR = path.join(__dirname, '..', 'assets', 'icons');
const SIZES = [16, 48, 128];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0; // filter none
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function roundedRectSdf(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function rotatePoint(px, py, cx, cy, angle) {
  const dx = px - cx;
  const dy = py - cy;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [dx * c - dy * s + cx, dx * s + dy * c + cy];
}

function blendPixel(buf, idx, r, g, b, alpha) {
  const a = clamp(alpha);
  if (a <= 0) return;
  const dstA = buf[idx + 3] / 255;
  const outA = a + dstA * (1 - a);
  if (outA <= 0) return;
  buf[idx] = Math.round((r * a + buf[idx] * dstA * (1 - a)) / outA);
  buf[idx + 1] = Math.round((g * a + buf[idx + 1] * dstA * (1 - a)) / outA);
  buf[idx + 2] = Math.round((b * a + buf[idx + 2] * dstA * (1 - a)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const aa = 1.2 / size;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const idx = (y * size + x) * 4;

      // Background rounded square with indigo -> teal-emerald gradient
      const bgDist = roundedRectSdf(u, v, 0.5, 0.5, 0.46, 0.46, 0.21);
      const bgAlpha = clamp(0.5 - bgDist / aa);
      if (bgAlpha > 0) {
        const gt = clamp(u * 0.65 + v * 0.55 - 0.1);
        const r = mix(37, 16, gt);
        const g = mix(42, 163, gt);
        const b = mix(142, 127, gt);
        blendPixel(rgba, idx, r, g, b, bgAlpha);
      }

      // Back tilted reference card (emerald tint)
      const [bx, by] = rotatePoint(u, v, 0.45, 0.52, -0.22);
      const backDist = roundedRectSdf(bx, by, 0.42, 0.50, 0.20, 0.25, 0.055);
      const backAlpha = clamp(0.5 - backDist / aa);
      if (backAlpha > 0) {
        blendPixel(rgba, idx, 167, 243, 208, backAlpha * 0.48);
      }

      // Middle tilted reference card (lavender-indigo tint)
      const [mx, my] = rotatePoint(u, v, 0.51, 0.50, -0.06);
      const midDist = roundedRectSdf(mx, my, 0.50, 0.49, 0.20, 0.25, 0.055);
      const midAlpha = clamp(0.5 - midDist / aa);
      if (midAlpha > 0) {
        blendPixel(rgba, idx, 224, 231, 255, midAlpha * 0.72);
      }

      // Front upright portrait card (crisp white)
      const [fx, fy] = rotatePoint(u, v, 0.56, 0.53, 0.11);
      const frontDist = roundedRectSdf(fx, fy, 0.55, 0.52, 0.205, 0.26, 0.058);
      const frontAlpha = clamp(0.5 - frontDist / aa);
      if (frontAlpha > 0) {
        blendPixel(rgba, idx, 255, 255, 255, frontAlpha * 0.98);

        // Minimal portrait avatar head inside front card
        const headDist = Math.hypot(fx - 0.55, fy - 0.445) - 0.068;
        const headAlpha = clamp(0.5 - headDist / aa);
        if (headAlpha > 0) {
          blendPixel(rgba, idx, 55, 48, 163, headAlpha * 0.92);
        }

        // Minimal shoulders silhouette
        const shoulderDist = Math.hypot((fx - 0.55) / 1.45, fy - 0.62) - 0.072;
        const shoulderMask = fy >= 0.53 && fy <= 0.65 ? clamp(0.5 - shoulderDist / aa) : 0;
        if (shoulderMask > 0) {
          blendPixel(rgba, idx, 16, 163, 127, shoulderMask * 0.9);
        }

        // Small card accent line at bottom
        const barDist = roundedRectSdf(fx, fy, 0.55, 0.70, 0.10, 0.016, 0.008);
        const barAlpha = clamp(0.5 - barDist / aa);
        if (barAlpha > 0) {
          blendPixel(rgba, idx, 99, 102, 241, barAlpha * 0.55);
        }
      }

      // Sparkle dot top-right
      const spDist = Math.hypot(u - 0.78, v - 0.24) - 0.042;
      const spAlpha = clamp(0.5 - spDist / aa);
      if (spAlpha > 0) {
        blendPixel(rgba, idx, 253, 230, 138, spAlpha * 0.96);
      }
    }
  }

  return encodePng(size, size, rgba);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const size of SIZES) {
  const file = path.join(OUT_DIR, `icon-${size}.png`);
  fs.writeFileSync(file, renderIcon(size));
}
console.log(`Generated ${SIZES.length} CastDeck icons in ${OUT_DIR}`);
