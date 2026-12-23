// Street furniture and landscape edging at real-world dimensions (metres).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, rand } from './details.js';

const rr = (a, b) => a + rand() * (b - a), V3 = (...a) => new THREE.Vector3(...a);
const join = l => mergeGeometries(l.map(g => { const e = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(e.attributes)) if (!['position', 'normal', 'uv'].includes(k)) e.deleteAttribute(k); e.clearGroups(); return e; }));
const pipe = (pts, r, seg = 6, n) => new THREE.TubeGeometry(pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map(p => V3(...p))) : new THREE.LineCurve3(V3(...pts[0]), V3(...pts[1])), n || (pts.length > 2 ? 12 : 1), r, seg);
const lathe = (p, s = 16) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), s);

export function benches(L, M, list) { // 2.2 m slatted park bench on cast-iron legs, long axis = x
  const slat = [], iron = [];
  for (let i = 0; i < 5; i++) slat.push(box(2.2, .035, .085, 0, .45 + (i === 0 ? -.008 : 0), -.2 + i * .1));
  for (let i = 0; i < 3; i++) { const g = box(2.2, .085, .032); g.rotateX(-.22); slat.push(g.translate(0, .6 + i * .115, -.29 - i * .026)); }
  for (const x of [-.88, 0, .88]) iron.push(pipe([[x, 0, .22], [x, .2, .18], [x, .42, .22]], .021), pipe([[x, 0, -.3], [x, .22, -.22], [x, .43, -.25], [x, .9, -.37]], .021), pipe([[x, .425, -.26], [x, .425, .24]], .018), box(.07, .012, .1, x, .006, .22), box(.07, .012, .1, x, .006, -.3));
  for (const x of [-.99, .99]) iron.push(pipe([[x, .43, .2], [x, .66, .21], [x, .69, .05], [x, .67, -.31]], .017));
  L.add(list, [{ to: 95, parts: [{ geo: join(slat), mat: M.oak }, { geo: join(iron), mat: M.iron }] }, { to: 380, parts: [{ geo: join([box(2.2, .06, .5, 0, .45, 0), box(2.2, .32, .05, 0, .72, -.32)]), mat: M.oak }] }]);
}
export function beerTables(L, M, list) { // Biergarten set, folding steel legs
  const w = [], s = [];
  for (let i = 0; i < 6; i++) w.push(box(4, .032, .142, 0, .765, -.375 + i * .15)); for (const z of [-.9, .9]) for (let i = 0; i < 2; i++) w.push(box(4, .032, .145, 0, .46, z - .078 + i * .156));
  for (const x of [-1.55, 1.55]) { for (const z of [-1, 1]) s.push(pipe([[x, .02, z * .38], [x, .74, z * .24]], .016), pipe([[x, .02, z * 1.04], [x, .44, z * .97]], .014), pipe([[x, .02, z * .76], [x, .44, z * .83]], .014), pipe([[x, .03, z * .76], [x, .03, z * 1.04]], .012)); s.push(pipe([[x, .3, -.32], [x, .3, .32]], .012), pipe([[x, .72, 0], [x * .55, .3, 0]], .012), box(.05, .03, .84, x, .735, 0)); for (const z of [-.9, .9]) s.push(box(.05, .02, .3, x, .435, z)); }
  L.add(list, [{ to: 110, parts: [{ geo: join(w), mat: M.pine }, { geo: join(s), mat: M.iron }] }, { to: 420, parts: [{ geo: join([box(4, .04, .9, 0, .765, 0), box(4, .04, .3, 0, .46, .9), box(4, .04, .3, 0, .46, -.9)]), mat: M.pine }] }]);
}
export function lamps(L, M, list, head) {
  const m = [lathe([[.17, 0], [.17, .05], [.1, .09], [.092, .9], [.1, .92], [.1, .98], [.074, 1.02], [.048, 5.9], [0, 5.92]], 14), box(.09, .13, .02, 0, .55, .088)], arm = [box(.34, .07, .95, 0, 5.96, .42), box(.2, .045, .5, 0, 6.01, .4)];
  for (let i = 0; i < 6; i++) arm.push(box(.012, .05, .42, -.1 + i * .04, 6.04, .4)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; m.push(new THREE.CylinderGeometry(.014, .014, .03, 6).translate(Math.cos(a) * .135, .06, Math.sin(a) * .135)); }
  const glow = box(.26, .012, .78, 0, 5.92, .45);
  L.add(list, [{ to: 90, parts: [{ geo: join([...m, ...arm]), mat: M.frame }, { geo: glow, mat: head, cast: false }] }, { parts: [{ geo: join([new THREE.CylinderGeometry(.05, .1, 5.95, 5).translate(0, 2.97, 0), box(.34, .09, .95, 0, 5.98, .42)]), mat: M.frame }, { geo: glow, mat: head, cast: false }] }]);
}
export function bikes(L, M, list) { // 28" city bike, wheels along x; leaning on a steel hoop stand
  const fr = [], dk = [], st = [], R = .34, A = [-.52, .35], B = [.53, .35], bb = [-.08, .29], seat = [-.24, .82], hd = [.33, .85], hb = [.37, .68], P = p => [p[0], p[1], 0];
  fr.push(pipe([P(bb), P(seat)], .016), pipe([P(bb), P(hb)], .019), pipe([[-.22, .74, 0], P(hd)], .015), pipe([P(hd), P(hb)], .02));
  for (const z of [-.045, .045]) fr.push(pipe([P(bb), [A[0], A[1], z]], .009), pipe([[-.22, .74, 0], [A[0], A[1], z]], .008), pipe([P(hb), [.44, .5, z * .9], [B[0], B[1], z]], .011));
  for (const c of [A, B]) { dk.push(new THREE.TorusGeometry(R, .019, 6, 26).translate(c[0], c[1], 0)); st.push(new THREE.TorusGeometry(R - .025, .008, 4, 26).translate(c[0], c[1], 0), new THREE.CylinderGeometry(.018, .018, .09, 8).rotateX(Math.PI / 2).translate(c[0], c[1], 0));
    for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; st.push(pipe([[c[0], c[1], k % 2 ? .025 : -.025], [c[0] + Math.cos(a) * (R - .03), c[1] + Math.sin(a) * (R - .03), 0]], .0017, 3)); }
    dk.push(new THREE.TorusGeometry(R + .035, .02, 4, 14, 2.5).rotateZ(.5).translate(c[0], c[1], 0)); }
  dk.push(box(.25, .05, .14, -.26, .92, 0), box(.1, .04, .06, -.1, .92, 0)); st.push(pipe([P(seat), [-.26, .9, 0]], .012), pipe([P(hd), [.31, 1, 0]], .012), pipe([[.18, 1.02, -.28], [.3, 1.03, -.1], [.3, 1.03, .1], [.18, 1.02, .28]], .011), new THREE.TorusGeometry(.085, .008, 4, 20).translate(bb[0], bb[1], .05), pipe([[-.08, .29, .06], [.02, .15, .08]], .009), pipe([[-.08, .29, -.06], [-.18, .43, -.08]], .009), box(.36, .015, .12, -.55, .73, 0));
  dk.push(pipe([[.18, 1.02, -.28], [.1, 1.01, -.3]], .016), pipe([[.18, 1.02, .28], [.1, 1.01, .3]], .016), box(.09, .02, .08, .02, .15, .12), box(.09, .02, .08, -.18, .43, -.12));
  const stand = pipe([[-.4, 0, .16], [-.4, .7, .16], [-.32, .8, .16], [.32, .8, .16], [.4, .7, .16], [.4, 0, .16]], .024, 8, 24);
  L.add(list, [{ to: 70, parts: [{ geo: join(fr), mat: M.paint }, { geo: join(dk), mat: M.rubber, tint: false }, { geo: join([...st, stand]), mat: M.steel, tint: false }] }, { to: 260, parts: [{ geo: join([...fr.slice(0, 4), new THREE.TorusGeometry(R, .025, 3, 12).translate(A[0], A[1], 0), new THREE.TorusGeometry(R, .025, 3, 12).translate(B[0], B[1], 0)]), mat: M.paint }] }]);
}
export function parasols(L, M, list) { // 8-rib market parasol; canopy is woven fabric with a hanging valance
  const pos = [], uv = [], R = 1.9, n = 8, seg = 6, tri = (...v) => v.forEach(([p, t]) => { pos.push(...p); uv.push(...t); });
  const S = (i, k, r) => { const a = (i + k / seg) / n * 6.2832, sag = Math.sin(Math.PI * k / seg) * .055 * r, q = r * R * (1 - .035 * Math.sin(Math.PI * k / seg)); return [[Math.cos(a) * q, .72 * (1 - r) - sag, Math.sin(a) * q], [q * Math.sin((k / seg - .5) * .785) + i, r * R]]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) { for (let j = 0; j < 4; j++) { const r0 = Math.max(.03, j / 4), r1 = (j + 1) / 4, a = S(i, k, r0), b = S(i, k + 1, r0), c = S(i, k + 1, r1), d = S(i, k, r1); tri(a, b, c, a, c, d); }
    const a = S(i, k, 1), b = S(i, k + 1, 1), dr = q => .17 + .03 * Math.sin(Math.PI * q / seg), dn = (v, q) => [[v[0][0] * 1.01, v[0][1] - dr(q), v[0][2] * 1.01], [v[1][0], v[1][1] + .2]]; tri(a, b, dn(b, k + 1), a, dn(b, k + 1), dn(a, k)); }
  const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); c.computeVertexNormals(); c.translate(0, 2.4, 0);
  const w = [new THREE.CylinderGeometry(.026, .026, 3.15, 10).translate(0, 1.58, 0), new THREE.SphereGeometry(.05, 10, 8).translate(0, 3.17, 0)], m = [lathe([[0, 0], [.3, 0], [.3, .05], [.08, .08], [.05, .3], [0, .3]], 20), new THREE.CylinderGeometry(.055, .055, .1, 10).translate(0, 2.2, 0)];
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = Math.cos(a), z = Math.sin(a); w.push(pipe([[0, 3.08, 0], [x * R * .99, 2.375, z * R * .99]], .011, 4), pipe([[x * .05, 2.2, z * .05], [x * .95, 2.72, z * .95]], .009, 4)); }
  L.add(list, [{ to: 110, parts: [{ geo: c, mat: M.canvas }, { geo: join(w), mat: M.oak, tint: false }, { geo: join(m), mat: M.iron, tint: false }] }, { parts: [{ geo: join([new THREE.ConeGeometry(1.9, .75, 8, 1, true).translate(0, 2.72, 0)]), mat: M.canvas }] }]);
}
export function cafeSets(L, M, list) { // round bistro table and four slatted folding chairs
  const w = [], s = [lathe([[0, 0], [.24, 0], [.24, .02], [.04, .06], [.028, .1], [.028, .7], [.12, .72], [0, .72]], 16), new THREE.TorusGeometry(.4, .012, 6, 28).rotateX(Math.PI / 2).translate(0, .735, 0)];
  w.push(new THREE.CylinderGeometry(.4, .4, .025, 28).translate(0, .735, 0));
  for (let k = 0; k < 4; k++) { const R = g => g.translate(0, 0, .78).rotateY(k * Math.PI / 2 + .4); for (let i = 0; i < 5; i++) w.push(R(box(.4, .016, .062, 0, .45, -.16 + i * .078))); for (let i = 0; i < 2; i++) w.push(R(box(.4, .07, .014, 0, .68 + i * .11, .25 + i * .012))); for (const x of [-.2, .2]) s.push(R(pipe([[x, 0, -.2], [x, .45, .17]], .01, 5)), R(pipe([[x, 0, .22], [x, .45, .14], [x, .85, .28]], .01, 5))); }
  L.add(list, [{ to: 80, parts: [{ geo: join(w), mat: M.oak }, { geo: join(s), mat: M.iron }] }, { to: 300, parts: [{ geo: box(.8, .74, .8, 0, .37, 0), mat: M.oak }] }]);
}
export function bins(L, M, list) { const b = [], d = []; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; b.push(box(.05, .72, .018, Math.sin(a) * .24, .46, Math.cos(a) * .24, a)); }
  d.push(new THREE.CylinderGeometry(.215, .215, .74, 16).translate(0, .45, 0), lathe([[.0, .98], [.12, .97], [.27, .9], [.27, .87], [0, .87]], 20), new THREE.CylinderGeometry(.05, .08, .1, 10).translate(0, .05, 0)); L.add(list, [{ to: 80, parts: [{ geo: join(b), mat: M.oak }, { geo: join(d), mat: M.iron }] }]); }

export function flowerBeds(L, M, beds) { // [{x,z,r,col}] : foliage mound plus individual blooms, stone edging
  const bloom = []; for (let k = 0; k < 6; k++) { const g = new THREE.CircleGeometry(.036, 5); g.scale(1, .7, 1).rotateX(-1.05).translate(0, .008, .034).rotateY(k * Math.PI / 3); bloom.push(g); }
  const leaf = []; for (let k = 0; k < 7; k++) { const g = new THREE.PlaneGeometry(.045, .2, 1, 2); g.translate(0, .1, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y * 3.6)); p.setZ(i, y * y * 2.4); } g.rotateY(k * .9); leaf.push(g); }
  const fl = [], lf = [];
  for (const b of beds) { const c = new THREE.Color(b.col); for (let i = 0; i < 210; i++) { const a = rand() * 6.283, r = Math.sqrt(rand()) * (b.r - .12), x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r, h = .16 + .14 * (1 - r / b.r) + rand() * .06; fl.push({ x, y: h + .06, z, ry: rand() * 6, s: rr(1, 1.6), col: c.clone().offsetHSL(rr(-.02, .02), 0, rr(-.07, .09)) }); lf.push({ x, y: .03, z, ry: rand() * 6, s: rr(1, 1.5), col: new THREE.Color().setHSL(rr(.24, .3), .42, rr(.13, .22)) }); }
    L.put('beds', lathe([[b.r + .1, 0], [b.r + .1, .14], [b.r - .02, .14], [b.r - .02, 0]], 28).translate(b.x, .06, b.z), M.trim, { dist: 160 }); }
  const cen = new THREE.SphereGeometry(.014, 6, 4).translate(0, .016, 0);
  L.add(fl, [{ to: 60, parts: [{ geo: join(bloom), mat: M.petal, cast: false }, { geo: cen, mat: M.gilt, cast: false, tint: false }] }]); L.add(lf, [{ to: 60, parts: [{ geo: join(leaf), mat: M.petal, cast: false }] }]);
}
export function kerb(L, M, cell, line, { closed = true, w = .14, h = .1, y = 0, mat = M.trim } = {}) { // chamfered granite edging, 1 m stones
  const pts = closed ? [...line, line[0]] : line, prof = [[-w / 2, 0], [-w / 2, h], [w / 2 - .02, h], [w / 2, h - .02], [w / 2, 0]], pos = [], uv = []; let acc = 0;
  const N = pts.map((p, i) => { const a = pts[i ? i - 1 : closed ? pts.length - 2 : 0], b = pts[i < pts.length - 1 ? i + 1 : closed ? 1 : i], d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(...d1) || 1, l2 = Math.hypot(...d2) || 1, n1 = l1 === 1 && !d1[0] ? d2.map(v => v / l2) : d1.map(v => v / l1), n2 = !d2[0] && !d2[1] ? n1 : d2.map(v => v / l2), m = [-(n1[1] + n2[1]), n1[0] + n2[0]], k = Math.hypot(...m) || 1, u = m.map(v => v / k), c = Math.max(.4, u[0] * -n1[1] + u[1] * n1[0]); return u.map(v => v / c); });
  for (let i = 1; i < pts.length; i++) { const L_ = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); let run = 0;
    for (let k = 1; k < prof.length; k++) { const P = (j, q) => [pts[j][0] + N[j][0] * prof[q][0], y + prof[q][1], pts[j][1] + N[j][1] * prof[q][0]], r1 = run + Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]), a = [P(i - 1, k - 1), acc, run], b = [P(i, k - 1), acc + L_, run], c = [P(i, k), acc + L_, r1], d = [P(i - 1, k), acc, r1]; for (const v of [a, b, c, a, c, d]) { pos.push(...v[0]); uv.push(v[1], v[2]); } run = r1; } acc += L_; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); L.put(cell, g, mat, { dist: 200, cast: false });
}
export const railProfile = len => { // Vignole rail 54E4: 154 mm high, 149 mm foot, 67 mm head
  const s = new THREE.Shape([[-.075, 0], [.075, 0], [.075, .012], [.012, .03], [.01, .1], [.034, .118], [.034, .146], [.026, .154], [-.026, .154], [-.034, .146], [-.034, .118], [-.01, .1], [-.012, .03], [-.075, .012]].map(p => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(s, { depth: len, steps: Math.ceil(len / 50), bevelEnabled: false }).translate(0, 0, -len / 2).rotateY(Math.PI / 2);
};
export function sleeper() { const s = new THREE.Shape([[-.15, 0], [.15, 0], [.11, .19], [-.11, .19]].map(p => new THREE.Vector2(...p))), l = [new THREE.ExtrudeGeometry(s, { depth: 2.6, bevelEnabled: false }).translate(0, 0, -1.3)]; for (const z of [-.75, .75]) for (const e of [-.11, .11]) l.push(box(.1, .05, .07, 0, .21, z + e)); return join(l); }
