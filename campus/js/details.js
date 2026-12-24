// Sculpted architectural detail. Everything here is dressing on top of the campus layout in index.html:
// it never touches collisions or the layout's random sequence (own seed below).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { snowUniforms } from './snow.js';

let s0 = 90127;
export const rand = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rand() * (b - a);
const V2 = (x, y) => new THREE.Vector2(x, y);

/* ---------- geometry helpers (UVs in metres) ---------- */
export function box(sx, sy, sz, x = 0, y = 0, z = 0, ry = 0, turn = false) {
  const g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv, D = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k, u = uv.getX(i) * D[f][0], v = uv.getY(i) * D[f][1]; turn ? uv.setXY(i, v, u) : uv.setXY(i, u, v); }
  if (ry) g.rotateY(ry); return g.translate(x, y, z);
}
const extrude = (shape, depth, bevel = 0, seg = 8) => new THREE.ExtrudeGeometry(shape, { depth, curveSegments: seg, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
const join = list => mergeGeometries(list.map(g => { const e = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(e.attributes)) if (!['position', 'normal', 'uv'].includes(k)) e.deleteAttribute(k); e.clearGroups(); return e; }));
const tube = (a, b, r0, r1 = r0, seg = 8) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, seg, 1); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6.28 * r0, uv.getY(i) * L);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); };
const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(p => V2(...p)), seg);

// Moulding run around a rectangular plan with mitred corners. prof: [[out, y], ...] from bottom to top.
export function moulding(x, z, w, d, prof) {
  const pos = [], uv = [], C = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let e = 0; e < 4; e++) { const a = C[e], b = C[(e + 1) % 4], len = e % 2 ? d : w; let run = 0;
    for (let i = 1; i < prof.length; i++) { const [o0, y0] = prof[i - 1], [o1, y1] = prof[i], P = (c, o, y) => [x + c[0] * (w / 2 + o), y, z + c[1] * (d / 2 + o)];
      const h = Math.hypot(o1 - o0, y1 - y0), q = [P(a, o0, y0), P(b, o0, y0), P(b, o1, y1), P(a, o1, y1)];
      for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(...q[k]); uv.push(k === 1 || k === 2 ? len : 0, k > 1 ? run + h : run); } run += h; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

/* ---------- pointed-arch joinery ---------- */
function archPts(a, base, spring, rise, off = 0, n = 8) {
  const R = (a * a + rise * rise) / (2 * a), c = a - R, r = R + off, th = Math.acos(Math.min(1, -c / r)), p = [[a + off, base]];
  for (let i = 0; i <= n; i++) p.push([c + r * Math.cos(th * i / n), spring + r * Math.sin(th * i / n)]);
  return p.concat(p.slice(0, -1).reverse().map(([x, y]) => [-x, y]));
}
const poly = pts => new THREE.Shape(pts.map(p => V2(...p)));
function ring(outer, inner, z0, depth, bevel = 0) { const s = poly(outer); s.holes.push(new THREE.Path(inner.map(p => V2(...p)))); const g = extrude(s, depth, bevel); return g.translate(0, 0, z0); }
// Two-light window: splayed surround, hood mould, sill, mullion, sub-arches and an oculus. Origin = sill centre, +z = out.
function gothicWindow(w, h, fine) {
  const a = w / 2, rise = w * .82, sp = h - rise, n = [3, 4, 8][fine], bv = fine > 1, A = o => archPts(a, 0, sp, rise, o, n), st = [], q = w / 4;
  const sill = new THREE.Shape([V2(0, -.2), V2(.2, -.2), V2(.27, -.12), V2(.27, -.05), V2(.02, .03), V2(0, .03)]);
  const sg = extrude(sill, w + .5); sg.rotateY(-Math.PI / 2); sg.translate((w + .5) / 2, 0, 0);
  if (!fine) { st.push(ring(archPts(a, -.02, sp, rise, .17, n), A(0), 0, .15), box(.09, h - .1, .08, 0, h / 2, .06), sg); return { stone: join(st) }; }
  st.push(ring(archPts(a, -.02, sp, rise, .2, n), A(.05), .03, .14, bv ? .025 : 0), ring(A(.055), A(-.035), 0, .08, bv ? .012 : 0), sg);
  { const o = archPts(a, sp - .28, sp, rise, .31, n), i = archPts(a, sp - .28, sp, rise, .215, n); st.push(extrude(poly([...o, ...i.reverse()]), .2, bv ? .02 : 0).translate(0, 0, .03));
    for (const s of [-1, 1]) st.push(box(.17, .15, .24, s * (a + .27), sp - .33, .13)); }
  st.push(box(.075, sp + .02, .09, 0, sp / 2, .055));
  for (const s of [-1, 1]) { const sub = o => archPts(q - .02, sp - .3, sp - .06, q * 1.45, o, bv ? 6 : 3).map(([x, y]) => [x + s * q, y]);
    st.push(ring(sub(.03), sub(-.035), .012, .06)); }
  const oy = sp + rise * .5; st.push(new THREE.TorusGeometry(w * .115, .035, bv ? 5 : 3, bv ? 14 : 8).translate(0, oy, .05));
  if (bv) for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2 + Math.PI / 4; st.push(new THREE.TorusGeometry(w * .05, .016, 4, 8).translate(Math.cos(t) * w * .055, oy + Math.sin(t) * w * .055, .045)); }
  const iron = []; for (let y = .42; y < sp - .3; y += .42) iron.push(box(w - .02, .022, .022, 0, y, .028));
  return { stone: join(st), iron: iron.length ? join(iron) : null };
}
const windowPane = (w, h) => { const g = new THREE.ShapeGeometry(poly(archPts(w / 2, 0, h - w * .82, w * .82, 0, 7))); return g.translate(0, 0, .015); };

function leadedTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(${rr(195, 215)},${rr(10, 22)}%,${rr(20, 34)}%)`; g.fillRect(x * 16, y * 16, 16, 16); }
  g.strokeStyle = '#1a1b1c'; g.lineWidth = 2; for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 128, 128); g.moveTo(i * 16 + 128, 0); g.lineTo(i * 16, 128); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.15, .85); t.anisotropy = 8; return t;
}

/* ================= historic core ================= */
export function historic(L, M, blocks, nightMats) {
  const lead = leadedTexture();
  const dark = new THREE.MeshStandardMaterial({ map: lead, metalness: .55, roughness: .16, envMapIntensity: 1.1 });
  const lit = new THREE.MeshStandardMaterial({ map: lead, metalness: .55, roughness: .16, emissive: '#ffb060', emissiveMap: lead, emissiveIntensity: 0 }); nightMats.push({ m: lit, k: 15 });
  const wins = new Map(), corbels = [], butts = [];
  const inside = (b, x, y, z) => blocks.some(o => o !== b && y < o.h && Math.abs(x - o.x) < o.w / 2 && Math.abs(z - o.z) < o.d / 2);
  for (const b of blocks) {
    const F = [[0, 1, b.w, b.d / 2], [0, -1, b.w, b.d / 2], [1, 0, b.d, b.w / 2], [-1, 0, b.d, b.w / 2]];
    for (const [nx, nz, len, off] of F) { const ry = Math.atan2(nx, nz), tx = Math.cos(ry), tz = -Math.sin(ry);
      const at = (u, o = 0) => [b.x + nx * (off + o) + tx * u, b.z + nz * (off + o) + tz * u], long = b.butt && b.butt.includes(nx ? 'x' : 'z');
      let us = [];
      if (long) { for (const c of b.centers) for (const e of b.pair) us.push(c + e); }
      else { const n = Math.max(1, Math.round((len - 1.4) / 3.3)), p = len / n; for (let i = 0; i < n; i++) us.push((i + .5) * p - len / 2); }
      for (const [sill, w, h] of b.rows) for (const u of us) { const [x, z] = at(u);
        if (Math.abs(u) + w / 2 > len / 2 - .35) continue;
        const pr = at(u, .6); if (inside(b, pr[0], sill + .5, pr[1])) continue;
        if (b.skip && b.skip(x, sill, z, nx, nz)) continue;
        const k = w + ',' + h; if (!wins.has(k)) wins.set(k, []); wins.get(k).push({ x, y: sill, z, ry, lit: rand() < .5 }); }
      if (b.butt && long) for (const c of b.buttAt) { const [x, z] = at(c); butts.push({ x, y: 0, z, ry, s: [1, b.buttH / 14, 1] }); }
      for (let u = -len / 2 + .3; u < len / 2; u += .62) { const [x, z] = at(u, .12), pr = at(u, .7); if (!inside(b, pr[0], b.h - .5, pr[1])) corbels.push({ x, y: b.h - .86, z, ry }); }
    }
    const cell = 'stone' + b.id;
    L.put(cell, moulding(b.x, b.z, b.w, b.d, [[0, b.h - .7], [.16, b.h - .62], [.16, b.h - .5], [.3, b.h - .36], [.34, b.h - .2], [.44, b.h - .12], [.44, b.h], [.02, b.h + .02]]), M.trim, { dist: 330 });
    L.put(cell, moulding(b.x, b.z, b.w, b.d, [[.34, 0], [.34, .62], [.24, .78], [.24, .9], [.1, 1.02], [0, 1.04]]), M.sandstone);
    for (const y of b.strings || []) L.put(cell, moulding(b.x, b.z, b.w, b.d, [[0, y - .12], [.13, y - .06], [.15, y + .04], [0, y + .16]]), M.trim);
    // quoins: alternating long and short dressed corner stones
    for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const px = b.x + cx * b.w / 2, pz = b.z + cz * b.d / 2; if (inside(b, px + cx * .3, 2, pz + cz * .3)) continue;
      for (let y = 1.05, i = 0; y < b.h - 1.1; y += .5, i++) { const l = i % 2 ? .95 : .55, m = i % 2 ? .55 : .95; L.put(cell, box(l, .47, m, px - cx * (l / 2 - .06), y + .25, pz - cz * (m / 2 - .06)), M.trim); } }
    if (b.roofH) roofTrim(L, M, b, cell);
  }
  for (const [k, list] of wins) { const [w, h] = k.split(',').map(Number), hi = gothicWindow(w, h, 2), mid = gothicWindow(w, h, 1), lo = gothicWindow(w, h, 0), pane = windowPane(w, h);
    const near = [{ geo: hi.stone, mat: M.trim }]; if (hi.iron) near.push({ geo: hi.iron, mat: M.frame, cast: false });
    L.add(list, [{ to: 32, parts: near }, { to: 95, parts: [{ geo: mid.stone, mat: M.trim }] }, { to: 1200, parts: [{ geo: lo.stone, mat: M.trim, cast: false }] }]);
    L.add(list.filter(e => e.lit), [{ parts: [{ geo: pane, mat: lit, cast: false }] }]); L.add(list.filter(e => !e.lit), [{ parts: [{ geo: pane, mat: dark, cast: false }] }]); }
  { const s = new THREE.Shape([V2(0, 0), V2(.1, .02), V2(.24, .16), V2(.24, .3), V2(0, .3)]), g = extrude(s, .22); g.rotateY(-Math.PI / 2); g.translate(.11, 0, -.12); L.add(corbels, [{ to: 70, parts: [{ geo: g, mat: M.trim }] }]); }
  { // stepped buttress with weathered offsets and a gabled cap
    const s = new THREE.Shape([[-.05, 0], [1.42, 0], [1.42, .8], [1.28, 1], [1.28, 5.1], [.94, 5.8], [.94, 9.7], [.56, 10.5], [.56, 12.5], [-.05, 13.6]].map(p => V2(...p)));
    const g = extrude(s, 1.06, .04); g.rotateY(-Math.PI / 2); g.translate(.53, 0, 0);
    const parts = [g]; for (const [y, o] of [[5.35, 1.16], [10.05, .8]]) parts.push(box(1.3, .1, .72, 0, y, o - .28));
    for (const y of [1.9, 7.4]) parts.push(box(1.22, .07, .06, 0, y, y < 5 ? 1.33 : .99));
    L.add(butts, [{ to: 120, parts: [{ geo: join(parts), mat: M.sandstone }] }, { parts: [{ geo: join([box(1.14, 5.4, 1.3, 0, 2.7, .65), box(1.14, 4.7, .94, 0, 7.8, .47), box(1.14, 3, .56, 0, 11.6, .28)]), mat: M.sandstone }] }]); }
}
function roofTrim(L, M, b, cell) {
  const { x, z, w, d, h, roofH, alongZ } = b, span = alongZ ? w : d, len = (alongZ ? d : w), half = span / 2 + .6, sl = Math.atan2(roofH, half);
  const T = g => { if (!alongZ) g.rotateY(Math.PI / 2); return g.translate(x, h, z); };
  const put = (g, m) => L.put(cell + 'r', T(g), m, { dist: 210 });
  for (const s of [-1, 1]) { // half-round gutter, rainwater pipes, snow guard
    const gut = new THREE.CylinderGeometry(.11, .11, len + 1, 8, 1, true, 0, Math.PI); gut.rotateX(Math.PI / 2); gut.rotateZ(-Math.PI / 2); put(gut.translate(s * (half + .06), -.02, 0), M.zinc);
    for (const y of [.13, .25]) put(tube([s * (half - .75), .28 + y + Math.tan(sl) * .75, -len / 2 + .5], [s * (half - .75), .28 + y + Math.tan(sl) * .75, len / 2 - .5], .018, .018, 5), M.zinc);
  }
  for (let k = -len / 2; k < len / 2 + .4; k += .42) put(tube([0, roofH + .06, k], [0, roofH + .06, k + .4], .13, .12, 7), M.ridge);
  if (!b.dormers) return;
  const n = b.dormers, at = roofH * .3, out = half * (1 - at / roofH);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const k = (i + .5) * len / n - len / 2, dh = 1.7, dw = 1.5, depth = (dh + .9) / Math.tan(sl) + .3;
    const G = (g) => { g.rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2); return g.translate(s * out, at, k); };
    put(G(box(dw, dh, depth, 0, dh / 2, -depth / 2)), M.zinc);
    const f = new THREE.Shape([V2(-dw / 2 - .16, dh), V2(0, dh + 1), V2(dw / 2 + .16, dh)]); put(G(extrude(f, depth + .25).translate(0, 0, -depth)), M.slate);
    put(G(box(.12, dh, .1, -dw / 2 + .05, dh / 2, .05)), M.trim); put(G(box(.12, dh, .1, dw / 2 - .05, dh / 2, .05)), M.trim); put(G(box(dw + .2, .12, .24, 0, .1, .08)), M.trim); put(G(box(dw + .1, .14, .14, 0, dh, .06)), M.trim);
    put(G(box(dw - .2, dh - .25, .02, 0, dh / 2 + .05, .012)), M.dormerGlass); put(G(box(.05, dh - .2, .05, 0, dh / 2, .03)), M.trim); put(G(box(dw - .2, .05, .05, 0, dh * .62, .03)), M.trim); }
}

// Clock tower: portal, belfry gables, clock surrounds, open parapet, crocketed pinnacles and a ribbed spire.
export function clockTower(L, M, TW) {
  const put = (g, m, far = 420) => L.put('tower' + far, g.translate(TW.x, 0, TW.z), m, { dist: far });
  const trim = M.trim;
  put(moulding(0, 0, 10, 10, [[0, 29.2], [.2, 29.4], [.28, 29.7], [.62, 30.1], [.7, 30.5], [.7, 31.05], [.3, 31.1]]), trim);
  for (let e = 0; e < 4; e++) { const r = e * Math.PI / 2, R = g => g.rotateY(r);
    for (let i = -5; i <= 5; i++) { // pierced parapet
      put(R(box(.52, .85, .26, i * .96, 31.4, 5.45)), trim, 260); }
    put(R(box(10.9, .16, .4, 0, 31.88, 5.45)), trim, 260);
    // clock surround: gilt bezel on a carved square panel under a crocketed gable
    put(R(box(6.5, .3, .32, 0, 32.35, 4.3)), trim); for (const s of [-1, 1]) put(R(box(.34, 6.3, .34, s * 3.25, 35.4, 4.3)), trim);
    put(R(new THREE.TorusGeometry(2.92, .16, 8, 48).translate(0, 35.5, 4.28)), M.gilt); put(R(new THREE.TorusGeometry(3.1, .07, 6, 48).translate(0, 35.5, 4.25)), trim);
    const gable = new THREE.Shape([V2(-3.7, 0), V2(0, 5.4), V2(3.7, 0)]); gable.holes.push(new THREE.Path().absarc(0, 1.65, .85, 0, Math.PI * 2, true));
    put(R(extrude(gable, .5, .05, 14).translate(0, 38.75, 3.95)), trim);
    put(R(new THREE.TorusGeometry(.85, .09, 6, 24).translate(0, 40.4, 4.5)), trim, 200);
    for (const s of [-1, 1]) { put(R(tube([s * 3.95, 38.65, 4.25], [0, 44.4, 4.25], .17, .14, 6)), trim);
      for (let k = 1; k < 8; k++) { const t = k / 8; put(R(new THREE.IcosahedronGeometry(.2, 0).translate(s * 3.95 * (1 - t) + s * .16, 38.85 + 5.6 * t, 4.25)), trim, 200); } }
    put(R(lathe([[0, 0], [.1, 0], [.12, .5], [.3, .72], [.12, .95], [.2, 1.2], [0, 1.5]], 8).translate(0, 44.2, 4.25)), trim, 260);
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) put(R(box(.9, .08, .3, s * 3.62, 33 + j * 1.6, 4.3)), trim, 160);
  }
  // octagonal corner pinnacles with crockets
  for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const px = cx * 4.6, pz = cz * 4.6;
    for (const y of [33.2, 36.4, 39.6]) put(lathe([[.7, 0], [.88, .1], [.88, .25], [.7, .36]], 8).translate(px, y, pz), trim, 260);
    for (let k = 0; k < 6; k++) for (let j = 0; j < 4; j++) { const r = .82 * (1 - k / 6.6), a = j * Math.PI / 2 + Math.PI / 4; put(new THREE.IcosahedronGeometry(.13, 0).translate(px + Math.cos(a) * r, 41.4 + k * .74, pz + Math.sin(a) * r), trim, 160); }
    put(lathe([[0, 0], [.08, 0], [.26, .22], [.08, .42], [0, .7]], 8).translate(px, 45.9, pz), trim, 260); }
  // spire: eight lead rolls, two tiers of lucarnes, gilded finial
  const y0 = 39, H = 17, R0 = 6.4; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; put(tube([Math.sin(a) * R0, y0, Math.cos(a) * R0], [0, y0 + H, 0], .13, .06, 6), M.zinc); }
  for (const [y, k] of [[42.6, 1], [47.6, .6]]) for (let e = 0; e < 4; e++) { const a = e * Math.PI / 2 + Math.PI / 4, r = R0 * Math.cos(Math.PI / 8) * (1 - (y - y0) / H), R = g => g.scale(k, k, k).translate(0, y, r - .5 * k).rotateY(a);
    put(R(box(1, 1.3, 1.3, 0, .65, .1)), trim, 300); put(R(extrude(new THREE.Shape([V2(-.68, 0), V2(0, 1.35), V2(.68, 0)]), 1.5).translate(0, 1.3, -.7)), M.slate, 300); for (let j = 0; j < 4; j++) put(R(box(.72, .06, .12, 0, .3 + j * .25, .76)), M.frame, 200); }
  put(lathe([[0, 0], [.18, 0], [.1, .5], [.42, .9], [.42, 1.1], [.08, 1.5], [.06, 2.7], [0, 2.8]], 12).translate(0, 55.7, 0), M.gilt);
  // west portal: three receding orders, planked oak doors with strap hinges, steps
  const W = g => g.rotateY(-Math.PI / 2), P = o => archPts(1.8, 0, 3.4, 2.05, o, 12);
  for (let k = 0; k < 3; k++) put(W(ring(P(.24 * (k + 1)), P(.24 * k + (k ? .02 : 0)), 5 + .04, .2 + k * .2, .03)), trim, 160);
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { put(W(tube([s * (1.96 + .24 * k), .3, 5.3 + .2 * k], [s * (1.96 + .24 * k), 3.35, 5.3 + .2 * k], .075, .075, 10)), trim, 160); put(W(box(.26, .16, .26, s * (1.96 + .24 * k), 3.42, 5.3 + .2 * k)), trim, 160); }
  for (let i = 0; i < 12; i++) { const u = -1.65 + i * .3, h = 3.4 + 2 * Math.sqrt(Math.max(0, 1 - Math.abs(u) / 1.85)); put(W(box(.27, h, .07, u, h / 2, 5.06)), M.oak, 160); }
  for (const s of [-1, 1]) { for (const y of [.8, 2.3, 3.6]) put(W(box(1.4, .09, .03, s * .95, y, 5.12)), M.iron, 120); put(W(new THREE.TorusGeometry(.13, .02, 6, 16).translate(s * .22, 1.55, 5.14)), M.iron, 120); }
  for (let i = 0; i < 3; i++) put(W(box(6.4 - i * .7, .15, 1.7 - i * .45, 0, .075 + i * .15 - .02, 5.85 - i * .22)), trim, 160);
}

/* ================= modern buildings ================= */
export function modern(L, M, B, i) {
  const { x, z, w, d, y0, H, gf, fh, floors, style, F, nx, nz, ins, top } = B, cell = 'mod' + i, put = (g, m, o) => L.put(cell, g, m, o);
  const T = .7, W2 = w + F.pd * 2 - .2, D2 = d + F.pd * 2 - .2, faces = [[0, 1, nx, w, d], [0, -1, nx, w, d], [1, 0, nz, d, w], [-1, 0, nz, d, w]];
  for (const [fx, fz, n, len, dep] of faces) { const ry = Math.atan2(fx, fz), R = g => g.rotateY(ry).translate(x, y0, z), glass = dep / 2 - ins / 2, bay = len / n;
    if (style === 'brick') for (let f = 0; f < floors; f++) { const yb = f ? gf + (f - 1) * fh + F.band / 2 : .5, yt = f < floors - 1 ? gf + f * fh - F.band / 2 : H, hf = yt - yb;
      // soldier course over every opening: the same brick scan turned upright, proud of the wall by 25 mm
      put(R(box(len + 1, .24, .06, 0, yt + .13, dep / 2 + F.pd - .11, 0, true)), M.clinker);
      for (let k = 0; k < n; k++) { const c = (k + .5) * bay - len / 2, bw = bay - F.pw, tr = f ? 1.05 : 2.9;
        for (const s of [-1, 1]) { const cx = c + s * bw / 4, hw = bw / 2 - .1, y1 = yb + tr + .06, hh = yt - y1 - .06;
          for (const e of [-1, 1]) put(R(box(.05, hh, .07, cx + e * (hw / 2 - .02), y1 + hh / 2, glass + .06)), M.alu, { dist: 90, cast: false });
          put(R(box(hw, .05, .07, cx, y1 + .02, glass + .06)), M.alu); put(R(box(hw, .05, .07, cx, yt - .06, glass + .06)), M.alu); put(R(box(.02, .16, .05, cx - s * (hw / 2 - .02), y1 + hh * .45, glass + .13)), M.steel); }
        put(R(box(bw + .04, .035, .1, c, yt - .02, dep / 2 + F.pd - .32)), M.steel);                       // steel lintel edge
        if (f) for (const y of [.35, .95]) put(R(box(bw, .035, .035, c, yb + y, dep / 2 + .1)), M.steel); }  // guard rail in the reveal
    }
    else for (let f = 1; f < floors; f++) put(R(box(len + .3, .05, .08, 0, gf + (f - 1) * fh - F.band / 2 - .02, dep / 2 + F.pd - .06)), M.alu);
    if (style === 'timber') for (let f = 0; f < floors; f++) { const y = (f ? gf + (f - 1) * fh : 0) + fh * .5; put(R(box(len, .06, .12, 0, y, dep / 2 + .05)), M.steel); }
    if (style === 'concrete' || style === 'whiteband') for (let f = 1; f < floors; f++) { const y = gf + (f - 1) * fh; for (let k = 0; k < n; k += 1) if ((k * 7 + f * 3) % 4 === 0) { const c = (k + .5) * bay - len / 2; put(R(box(bay - .3, .9, .03, c, y + .85, dep / 2 + F.pd + .02)), M.perf); put(R(box(bay - .2, .045, .06, c, y + 1.32, dep / 2 + F.pd + .02)), M.steel); } }
  }
  // roof edge: standing seam, safety rail, membrane laps, gullies
  for (const [fx, fz, , len, dep] of faces) { const ry = Math.atan2(fx, fz), L2 = fx ? D2 : W2, off = (fx ? W2 : D2) / 2, R = g => g.rotateY(ry).translate(x, 0, z);
    for (let u = -L2 / 2 + 1; u < L2 / 2; u += 2) put(R(box(.03, .13, T + .14, u, top + 1.02, off - T / 2)), M.zinc);
    if (B.rail !== false) { const o = off - T - .12; for (const y of [1.45, 1.95]) L.put('roof' + i, R(tube([-L2 / 2 + 1, top + y - .4, o], [L2 / 2 - 1, top + y - .4, o], .02, .02, 5)), M.steel, { dist: 120 }); for (let u = -L2 / 2 + 1; u <= L2 / 2 - 1; u += 2.4) L.put('roof' + i, R(tube([u, top, o], [u, top + 1.56, o], .022, .022, 5)), M.steel); } }
  if (B.roof === 'plain') for (let u = -w / 2 + 2; u < w / 2 - 1; u += 2) put(box(.09, .015, d - 1, x + u, top + .012, z), M.lap, { cast: false });
  if (B.roof === 'green') put(moulding(x, z, w - 2, d - 2, [[.42, top], [.42, top + .07], [0, top + .09], [0, top + .1]]), M.pebble, { dist: 260 });
  if (B.entrance && !y0) { // glazed entrance: portal frame, two leaves with pull handles, mat, canopy spots
    const [ex, ez] = B.entrance, ax = Math.abs(ez - z) > Math.abs(ex - x), sd = Math.sign(ax ? ez - z : ex - x), ry = ax ? (sd > 0 ? 0 : Math.PI) : sd * Math.PI / 2, px = ax ? ex : x + sd * (w / 2 + F.pd - .08), pz = ax ? z + sd * (d / 2 + F.pd - .08) : ez, R = g => g.rotateY(ry).translate(px, 0, pz);
    put(R(box(3.7, 3.05, .16, 0, 1.53, -.04)), M.frame); for (const s of [-1, 1]) { put(R(box(1.62, 2.55, .04, s * .85, 1.33, .06)), M.doorGlass, { cast: false }); put(R(tube([s * .16, .75, .16], [s * .16, 1.75, .16], .022, .022, 8)), M.steel); for (const y of [.85, 1.65]) put(R(tube([s * .16, y, .08], [s * .16, y, .16], .014, .014, 6)), M.steel); put(R(box(1.66, .12, .07, s * .85, .1, .06)), M.steel); }
    put(R(box(3.4, .022, 1.7, 0, .045, 1.2)), M.dark, { cast: false }); for (const u of [-3, -1, 1, 3]) put(R(new THREE.CylinderGeometry(.09, .09, .03, 12).translate(u, gf - .59, .9)), M.spot, { cast: false }); }
}
export function hvacUnits(L, M, list) {
  const fan = [], cab = [], dark = []; cab.push(box(1, .82, 1, 0, .5, 0), box(1.03, .03, 1.03, 0, .925, 0)); dark.push(box(.94, .1, .94, 0, .05, 0));
  for (let y = .2; y < .82; y += .075) for (const s of [-1, 1]) { const a = box(.4, .012, .05, -.24, y, s * .512), b = box(.05, .012, .4, s * .512, y, .24); cab.push(a, b); }
  for (const s of [-1, 1]) { dark.push(box(.42, .64, .004, -.24, .5, s * .502), box(.004, .64, .42, s * .502, .5, .24)); }
  for (const s of [-1, 1]) { fan.push(new THREE.TorusGeometry(.17, .022, 5, 20).rotateX(Math.PI / 2).translate(s * .24, .96, 0)); for (let k = 0; k < 3; k++) fan.push(box(.34, .008, .01, 0, 0, 0, k * Math.PI / 3).translate(s * .24, .975, 0)); dark.push(new THREE.CylinderGeometry(.165, .165, .01, 18).translate(s * .24, .943, 0)); }
  L.add(list, [{ to: 190, parts: [{ geo: join(cab), mat: M.zinc }, { geo: join(fan), mat: M.steel, cast: false }, { geo: join(dark), mat: M.dark, cast: false }] }, { parts: [{ geo: box(1, .95, 1, 0, .47, 0), mat: M.zinc }] }]);
}

/* ================= vegetation ================= */
// Leaf-cluster alpha card. Transparent texels keep a leaf colour so mip levels do not fringe black.
export function cardTexture(draw, base) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); draw(g, S);
  const im = g.getImageData(0, 0, S, S), d = im.data, out = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, o = ((S - 1 - y) * S + x) * 4, a = d[i + 3]; const k = a > 8; for (let q = 0; q < 3; q++) out[o + q] = k ? d[i + q] : base[q]; out[o + 3] = a; }
  const t = new THREE.DataTexture(out, S, S); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const leafCard = () => cardTexture((g, S) => {
  const leaf = (x, y, a, l, w, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -l * .25, w * .8, -l * .75, 0, -l); g.bezierCurveTo(-w * .8, -l * .75, -w, -l * .25, 0, 0); g.fill(); g.strokeStyle = 'rgba(225,235,180,.35)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * .92); g.stroke(); g.restore(); };
  g.strokeStyle = '#6d6a50'; for (let t = 0; t < 9; t++) { const a = t / 9 * 6.28 + rr(-.2, .2), L = rr(150, 215); g.lineWidth = 4; g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(S / 2 + Math.cos(a) * L, S / 2 + Math.sin(a) * L); g.stroke();
    for (let k = 1; k <= 7; k++) for (const s of [-1, 1]) { const r = L * k / 7, v = rr(150, 235) | 0; leaf(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, a + Math.PI / 2 + s * rr(.5, 1.2), rr(42, 62), rr(15, 22), `rgb(${v * .86 | 0},${v},${v * .66 | 0})`); } } }, [170, 195, 130]);
const needleCard = () => cardTexture((g, S) => { g.strokeStyle = '#75634c'; g.lineWidth = 7; g.beginPath(); g.moveTo(S / 2, S); g.lineTo(S / 2, 24); g.stroke();
  for (let i = 0; i < 15; i++) for (const s of [-1, 1]) { const y = S - 20 - i * 32, L = (S / 2 - 14) * (.35 + .65 * Math.sin(Math.PI * Math.min(1, (i + 2.5) / 15))); const ex = S / 2 + s * L, ey = y - L * .55; g.strokeStyle = '#75634c'; g.lineWidth = 3; g.beginPath(); g.moveTo(S / 2, y); g.lineTo(ex, ey); g.stroke();
    for (let k = 0; k < 26; k++) { const t = k / 26, px = S / 2 + (ex - S / 2) * t, py = y + (ey - y) * t, v = rr(130, 225) | 0; g.strokeStyle = `rgb(${v * .72 | 0},${v},${v * .74 | 0})`; g.lineWidth = 3.4; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + s * 9 + e * 5, py - 7 + e * 19); g.stroke(); } } } }, [130, 180, 135]);
function card(w, h, p, n, roll, bend, pivot = .5) { // quad facing n at p, normals bent towards the crown's outward direction
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h * (.5 - pivot), 0); g.rotateZ(roll); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)); g.translate(p.x, p.y, p.z);
  const N = g.attributes.normal; for (let i = 0; i < 4; i++) N.setXYZ(i, bend.x, bend.y, bend.z); return g; }
export function forest(L, M, types, trees, low) {
  const summer = [], shapes = [];
  const leaves = new THREE.MeshStandardMaterial({ map: leafCard(), alphaTest: .38, side: THREE.DoubleSide, roughness: .72, color: '#a9ad8c' }), needles = new THREE.MeshStandardMaterial({ map: needleCard(), alphaTest: .36, side: THREE.DoubleSide, roughness: .8, color: '#c2c8b4' });
  const flip = m => { m.onBeforeCompile = s => { snowUniforms(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0 // sunlight glowing through thin leaves
      #ifdef WARM
        #define LEAF_GLOW vec3( .8, .62, .5 )
      #else
        #define LEAF_GLOW vec3( .55, .75, .2 )
      #endif
      reflectedLight.directDiffuse += diffuseColor.rgb * LEAF_GLOW * directionalLights[ 0 ].color * .1 * pow( saturate( dot( -geometryViewDir, directionalLights[ 0 ].direction ) ), 3. );
    #endif`); }; m.customProgramCacheKey = () => 'leaf'; return m; };
  flip(leaves); flip(needles);
  const trunk = (H, r, n, reach) => { const p = [lathe([[r * 2.1, -.05], [r * 1.35, .16], [r * 1.06, .55], [r * .9, H * .5], [r * .62, H]], 12)]; p[0].attributes.uv.array.forEach((v, i, a) => { a[i] = i % 2 ? v * H : v * 6.28 * r; });
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + rr(-.3, .3), y = H * rr(.62, .92), q = [Math.cos(a) * reach * .5, y + reach * .55, Math.sin(a) * reach * .5]; p.push(tube([0, y, 0], q, r * .38, r * .22, 6), tube(q, [q[0] * 1.9, q[1] + reach * .5, q[2] * 1.9], r * .22, r * .07, 5)); } return join(p); };
  types.forEach((T, k) => { const cards = [], src = T.balls;
    src.forEach((b, bi) => { const n = Math.round(760 / src.length); for (let i = 0; i < n; i++) { const u = rr(-.75, 1), t = rr(0, 6.28), s = Math.sqrt(1 - u * u), n3 = new THREE.Vector3(s * Math.cos(t), u, s * Math.sin(t)), p = n3.clone().multiply(new THREE.Vector3(b[0], b[0] * .9, b[0])).multiplyScalar(rr(.84, 1.06)).add(new THREE.Vector3(b[1], b[2], b[3]));
      if (src.some((o, oi) => oi !== bi && Math.hypot(p.x - o[1], (p.y - o[2]) / .9, p.z - o[3]) < o[0] * .84)) continue;
      const out = p.clone().setY(p.y * 1.1 + .5).normalize().lerp(n3, .5).normalize(), face = n3.clone().add(new THREE.Vector3(rr(-.8, .8), rr(-.5, .8), rr(-.8, .8))).normalize(), z = rr(.95, 1.35); cards.push(card(z, z, p, face, rr(0, 6.28), out)); } });
    const near = join(cards).translate(0, T.y, 0), core = T.crown.clone().scale(.7, .7, .7).translate(0, T.y, 0), bark = trunk(T.trunkH, .3, 6, 2.1), stem = new THREE.CylinderGeometry(.22, .38, T.trunkH, 6).translate(0, T.trunkH / 2, 0);
    const lowG = low(k).translate(0, T.y, 0), mid = T.crown.clone().translate(0, T.y, 0);
    shapes[k] = { near, core, bark, stem, mid, low: lowG, balls: src, y: T.y };
    summer.push(L.add(trees[k], [{ to: 62, parts: [{ geo: near, mat: leaves }, { geo: core, mat: M.leafCore, cast: false }, { geo: bark, mat: M.bark, tint: false }] },
      { to: 140, parts: [{ geo: mid, mat: M.leafFar }, { geo: stem, mat: M.trunk, tint: false }] }, { parts: [{ geo: lowG, mat: M.leafFar }, { geo: stem, mat: M.trunk, tint: false }] }])); });
  { const c = []; for (let i = 0; i < 17; i++) { const y = 1.7 + i * .46, R = 2.9 * Math.pow(1 - i / 17.5, .85) + .15, n = 11 - (i >> 1); for (let j = 0; j < n; j++) { const a = j / n * 6.28 + i * 1.3 + rr(-.1, .1), o = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), g = new THREE.PlaneGeometry(R * .95, R * 1.15); g.translate(0, R * .575, 0); g.rotateZ(rr(-.08, .08)); g.rotateX(Math.PI / 2 + rr(.12, .32)); g.rotateY(-a + Math.PI / 2); g.translate(0, y, 0);
      const N = g.attributes.normal, P = g.attributes.position; for (let q = 0; q < 4; q++) { const v = new THREE.Vector3(P.getX(q), .9, P.getZ(q)).normalize(); N.setXYZ(q, v.x, v.y, v.z); } c.push(g); } }
    const core = new THREE.ConeGeometry(1.15, 7.4, 9).translate(0, 5.2, 0), far = types.pine.clone().translate(0, 4.2, 0), stem = new THREE.CylinderGeometry(.18, .32, 2.4, 6).translate(0, 1.2, 0);
    L.add(trees[2], [{ to: 80, parts: [{ geo: join(c), mat: needles }, { geo: core, mat: M.leafCore, cast: false }, { geo: trunk(2.6, .27, 0, 0), mat: M.bark, tint: false }] }, { parts: [{ geo: far, mat: M.leafFar }, { geo: stem, mat: M.trunk, tint: false }] }]); }
  M.leafNear = leaves; return { summer, needles, shapes, leafy: flip };
}
// Wind-blown grass blades that follow the viewer over mown lawns; `isLawn(x,z)` is a cheap mask lookup.
export class Grass {
  constructor(scene, isLawn, time) { this.isLawn = isLawn; this.N = 15000; this.at = new THREE.Vector2(1e9, 0);
    const g = [], n = 4; for (let i = 0; i < n; i++) { const h = rr(.07, .13), a = rr(0, 6.28), b = new THREE.BufferGeometry(), w = .007, lx = rr(-.05, .05), lz = rr(-.05, .05), ox = rr(-.07, .07), oz = rr(-.07, .07), c = Math.cos(a) * w, s = Math.sin(a) * w; b.setAttribute('position', new THREE.Float32BufferAttribute([ox - c, 0, oz - s, ox + c, 0, oz + s, ox + lx, h, oz + lz], 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.push(b); }
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: .8 });
    m.onBeforeCompile = s => { snowUniforms(s); s.uniforms.uT = time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.xz += position.y * .35 * vec2( sin( uT * 1.7 + instanceMatrix[3].x * .7 ), cos( uT * 1.3 + instanceMatrix[3].z * .6 ) );`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); };
    this.im = new THREE.InstancedMesh(mergeGeometries(g), m, this.N); this.im.frustumCulled = false; this.im.receiveShadow = true; this.im.count = 0; this.im.setColorAt(0, new THREE.Color()); scene.add(this.im); }
  update(cam, focus, on) { const im = this.im; if (!on || cam.y > 14) { im.visible = false; this.at.set(1e9, 0); return; } im.visible = im.count > 0;
    const cx = cam.x + (focus.x - cam.x) * .4, cz = cam.z + (focus.z - cam.z) * .4; if (Math.hypot(cx - this.at.x, cz - this.at.y) < 2.5) return; this.at.set(cx, cz);
    const R = 17, st = .24, m = new THREE.Matrix4(), c = new THREE.Color(); let n = 0, h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = Math.floor((cx - R) / st); i * st < cx + R; i++) for (let j = Math.floor((cz - R) / st); j * st < cz + R; j++) { const a = h(i, j), b = h(j, i + 9), x = (i + a) * st, z = (j + b) * st, d = Math.hypot(x - cx, z - cz); if (d > R * (.55 + .45 * a) || n >= this.N) continue; const y = this.isLawn(x, z); if (y === false) continue;
      const s = (.75 + b * .7) * (1.05 - .5 * d / R); m.makeRotationY(a * 6.28).scale(new THREE.Vector3(1.6, s, 1.6)).setPosition(x, y, z); im.setMatrixAt(n, m); im.setColorAt(n++, c.setHSL(.21 + .05 * a, .44, .11 + .07 * b)); }
    im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
}
