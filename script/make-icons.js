#!/usr/bin/env node
// Genera los iconos de la app (PNG para la PWA/Android y ICO para Windows) sin dependencias.
// Uso: node scripts/make-icons.js   (también: npm run icons)
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const raiz = path.join(__dirname, '..');
const TEAL = [15, 118, 110], MARINO = [11, 59, 87], BLANCO = [255, 255, 255], SUAVE = [217, 240, 236];

const dentroRR = (x, y, x0, y0, x1, y1, r) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
};

// Color de un punto (u,v en 0..1). `pad` agranda el margen (iconos "maskable"); `redondo` recorta esquinas.
function color(u, v, pad, redondo) {
  if (redondo && !dentroRR(u, v, 0, 0, 1, 1, 0.22)) return null;
  const m = 0.2 + pad, W = 1 - 2 * m;
  const X = (f) => m + W * f, Y = (f) => m + W * f;
  const toldoY0 = 0.05, toldoY1 = 0.35;
  if (dentroRR(u, v, X(0), Y(toldoY0), X(1), Y(toldoY1), 0.06 * W)) {
    const franja = Math.floor((u - X(0)) / (W / 5));
    return franja % 2 === 1 ? SUAVE : BLANCO;
  }
  if (dentroRR(u, v, X(0.06), Y(0.40), X(0.94), Y(1), 0.05 * W)) {
    if (dentroRR(u, v, X(0.16), Y(0.52), X(0.40), Y(1.02), 0.03 * W)) return TEAL;
    if (dentroRR(u, v, X(0.52), Y(0.52), X(0.84), Y(0.78), 0.03 * W)) return TEAL;
    return BLANCO;
  }
  const t = v; // degradado vertical
  return [0, 1, 2].map((i) => Math.round(TEAL[i] + (MARINO[i] - TEAL[i]) * t));
}

function pixeles(tam, pad, redondo) {
  const buf = Buffer.alloc(tam * tam * 4), SS = 3;
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const c = color((x + (sx + 0.5) / SS) / tam, (y + (sy + 0.5) / SS) / tam, pad, redondo);
      if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
    }
    const o = (y * tam + x) * 4, n = SS * SS;
    if (a) { buf[o] = Math.round(r / a); buf[o + 1] = Math.round(g / a); buf[o + 2] = Math.round(b / a); buf[o + 3] = Math.round((255 * a) / n); }
  }
  return buf;
}

const TABLA = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b) => { let c = -1; for (const x of b) c = TABLA[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function trozo(tipo, datos) {
  const t = Buffer.from(tipo), len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(datos.length); crc.writeUInt32BE(crc32(Buffer.concat([t, datos])));
  return Buffer.concat([len, t, datos, crc]);
}
function png(tam, pad, redondo) {
  const px = pixeles(tam, pad, redondo), filas = Buffer.alloc((tam * 4 + 1) * tam);
  for (let y = 0; y < tam; y++) px.copy(filas, y * (tam * 4 + 1) + 1, y * tam * 4, (y + 1) * tam * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(tam, 0); ihdr.writeUInt32BE(tam, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ihdr), trozo('IDAT', zlib.deflateSync(filas, { level: 9 })), trozo('IEND', Buffer.alloc(0))]);
}
function ico(imagenes) { // imagenes: [{tam, datos(PNG)}]
  const cab = Buffer.alloc(6); cab.writeUInt16LE(1, 2); cab.writeUInt16LE(imagenes.length, 4);
  let off = 6 + 16 * imagenes.length; const ents = [], cuerpos = [];
  for (const im of imagenes) {
    const e = Buffer.alloc(16); e[0] = im.tam >= 256 ? 0 : im.tam; e[1] = e[0]; e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
    e.writeUInt32LE(im.datos.length, 8); e.writeUInt32LE(off, 12); off += im.datos.length; ents.push(e); cuerpos.push(im.datos);
  }
  return Buffer.concat([cab, ...ents, ...cuerpos]);
}
const escribir = (rel, datos) => { const p = path.join(raiz, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, datos); console.log('  ' + rel); };

console.log('Generando iconos…');
for (const s of [192, 512]) {
  escribir(`www/icons/icon-${s}.png`, png(s, 0, true));
  escribir(`www/icons/maskable-${s}.png`, png(s, 0.06, false));
}
escribir('resources/icon.png', png(1024, 0, false));
escribir('resources/icon.ico', ico([16, 32, 48, 64, 128, 256].map((t) => ({ tam: t, datos: png(t, 0, true) }))));
