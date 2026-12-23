// Pack the Poly Haven masters into runtime KTX2: node build_textures.mjs <sourcesDir> [set ... | manifest]
// ETC1S: color (sRGB), normal (OpenGL), orh = AO | roughness | height.
// Needs `npm i sharp ktx2-encoder`. Images are stored bottom row first, the orientation three.js expects.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(path.join(process.cwd(), 'x.js')), sharp = req('sharp');
const { encodeToKTX2 } = await import(pathToFileURL(path.join(process.cwd(), 'node_modules/ktx2-encoder/dist/node/index.js')));
const [src, ...only] = process.argv.slice(2), out = path.resolve(import.meta.dirname, '../../campus/materials/pbr'), all = JSON.parse(fs.readFileSync(path.join(src, 'sources.json')));
fs.mkdirSync(out, { recursive: true });
const raw = (f, S, grey) => { let i = sharp(f).resize(S, S, { kernel: 'lanczos3' }).flip().removeAlpha(); if (grey) i = i.greyscale(); return i.toColourspace(grey ? 'b-w' : 'srgb').raw().toBuffer(); };
async function pack(name, ch, S, o) {
  const m = all[name], file = c => path.join(src, name, m.files[c]), px = Buffer.alloc(S * S * 4, 255);
  if (ch === 'orh') { const [a, r, h] = await Promise.all(['ao', 'rough', 'height'].map(c => raw(file(c), S, true))), s = Uint8Array.from(h).sort(), lo = s[(s.length * .01) | 0], hi = Math.max(lo + 1, s[(s.length * .99) | 0]);
    for (let i = 0; i < S * S; i++) { px[i * 4] = a[i]; px[i * 4 + 1] = r[i]; px[i * 4 + 2] = Math.max(0, Math.min(255, (h[i] - lo) / (hi - lo) * 255)); } }
  else { const d = await raw(file(ch), S), k = d.length / (S * S); for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) px[i * 4 + c] = d[i * k + c];
    if (name === 'metal' && ch === 'color') { let mean = 0; for (let i = 0; i < S * S; i++) mean += px[i * 4 + 1]; mean /= S * S; for (let i = 0; i < S * S; i++) { const v = Math.max(0, Math.min(255, 200 + (px[i * 4 + 1] - mean) * .35)); px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; } } }
  const buf = await encodeToKTX2(px, { imageDecoder: async () => ({ width: S, height: S, data: new Uint8Array(px) }), isKTX2File: true, generateMipmap: true, isSetKTX2SRGBTransferFunc: ch === 'color', isPerceptual: ch === 'color', isNormalMap: ch === 'normal', isUASTC: false, compressionLevel: 1, ...o });
  fs.writeFileSync(path.join(out, `${name}-${ch}-${S / 1024}k.ktx2`), buf); return buf.length;
}
for (const n of only[0] === 'manifest' ? [] : only.length ? only : Object.keys(all)) { const r = []; for (const S of [1024, 2048]) for (const [ch, q] of [['color', 180], ['normal', 225], ['orh', 150]]) r.push(Math.round(await pack(n, ch, S, { qualityLevel: q }) / 1024)); console.log(n, r.join(' '), 'KB'); }
const man = {}; for (const [n, m] of Object.entries(all)) man[n] = { asset: m.asset, authors: m.authors, metres: m.metres, gain: n === 'metal' ? [1, 1, 1] : m.gain, levels: [1, 2] };
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(man, null, 1));
