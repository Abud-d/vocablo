// Zeichnet die App-Symbole (PNG) ohne externe Abhängigkeiten. Aufruf: node tools/icons.mjs <Zielordner>
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
function png(size) {
  const S = size / 512, ss = 3;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = hex('#2340c8'), B = hex('#4a23b5'), Y = hex('#f6b40e');
  const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const X = (x + (sx + .5) / ss) / S, Yp = (y + (sy + .5) / ss) / S;
        const t = (X + Yp) / 1024; let c = A.map((v, i) => v + (B[i] - v) * t);
        // Kachelmuster: Raute + Viertelkreise, dezent weiß
        const lx = ((X % 128) + 128) % 128, ly = ((Yp % 128) + 128) % 128;
        const dia = Math.abs(Math.abs(lx - 64) + Math.abs(ly - 64) - 52) / Math.SQRT2;
        const arc = Math.min(Math.abs(Math.hypot(lx, ly) - 24), Math.abs(Math.hypot(128 - lx, ly) - 24), Math.abs(Math.hypot(lx, 128 - ly) - 24), Math.abs(Math.hypot(128 - lx, 128 - ly) - 24));
        if (Math.min(dia, arc) < 2) c = c.map(v => v + (255 - v) * .14);
        // „V“
        const dv = Math.min(segDist(X, Yp, 168, 160, 256, 360), segDist(X, Yp, 256, 360, 344, 160));
        if (dv < 34) c = [255, 255, 255];
        // Safran-Punkt
        if (Math.hypot(X - 352, Yp - 116) < 30) c = Y;
        r += c[0]; g += c[1]; b += c[2];
      }
      const n = ss * ss, o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = Math.round(r / n); raw[o + 1] = Math.round(g / n); raw[o + 2] = Math.round(b / n); raw[o + 3] = 255;
    }
  }
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = buf => { let c = -1; for (const v of buf) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const out = process.argv[2] || 'icons';
mkdirSync(out, { recursive: true });
for (const [name, size] of [["icon-192.png",192],["icon-512.png",512],["apple-touch-icon.png",180]]) writeFileSync(out + '/' + name, png(size));
