// Places to sit: benches along the ways, ring benches around trees, picnic and study tables, wooden loungers.
// Models are in metres with the long side along x; whoever sits on a bench or lounger looks towards +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box } from './details.js';

let seed = 8861; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, rr = (a, b) => a + rnd() * (b - a), TAU = Math.PI * 2;
const bare = (g, col) => { const e = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(e.attributes)) if (!['position', 'normal', 'uv', ...(col ? ['color'] : [])].includes(k)) e.deleteAttribute(k); e.clearGroups(); return e; };
const join = l => mergeGeometries(l.map(g => bare(g))), cjoin = l => mergeGeometries(l.map(g => bare(g, true)));
const paint = (g, c) => { const e = bare(g), n = e.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); e.setAttribute('color', new THREE.BufferAttribute(a, 3)); return e; };
const beam = (a, b, w, t) => { // rectangular timber from a to b
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.BoxGeometry(w, d.length(), t); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); };

/* ---------- models ---------- */
function picnic(L, M, list) { // A-frame table with attached benches, 1.8 m
  const w = [], bolt = []; for (let i = 0; i < 5; i++) w.push(box(1.8, .038, .138, 0, .741, -.29 + i * .145)); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) w.push(box(1.8, .038, .138, 0, .441, s * (.665 + i * .145)));
  for (const x of [-.62, .62]) { for (const s of [-1, 1]) { w.push(beam([x, 0, s * .66], [x, .72, s * .24], .045, .095)); for (const z of [.63, .84]) bolt.push(box(.018, .006, .018, x, .463, s * z)); } w.push(box(.045, .095, 1.62, x + .045, .374, 0), box(.045, .08, .68, x + .045, .682, 0), beam([x + .02, .4, 0], [x * .35, .7, 0], .04, .07)); }
  L.add(list, [{ to: 85, parts: [{ geo: join(w), mat: M.pine }, { geo: join(bolt), mat: M.iron, cast: false }] }, { to: 340, parts: [{ geo: join([box(1.8, .04, .72, 0, .74, 0), box(1.8, .04, .28, 0, .44, .74), box(1.8, .04, .28, 0, .44, -.74), box(.05, .7, .5, -.6, .36, 0), box(.05, .7, .5, .6, .36, 0)]), mat: M.pine }] }]);
}
function study(L, M, list) { // 3 m oak table on steel trestles, two backless benches
  const w = [], s = []; for (let i = 0; i < 6; i++) w.push(box(3, .045, .142, 0, .735, -.375 + i * .15)); for (const z of [-.86, .86]) for (let i = 0; i < 3; i++) w.push(box(2.8, .04, .122, 0, .44, z - .13 + i * .13));
  for (const x of [-1.15, 1.15]) { for (const q of [-1, 1]) { s.push(beam([x, 0, q * .36], [x, .71, q * .3], .06, .03), beam([x, 0, q * .98], [x, .42, q * .96], .05, .025), beam([x, 0, q * .74], [x, .42, q * .76], .05, .025), box(.05, .012, .3, x, .006, q * .86), box(.05, .02, .34, x, .41, q * .86)); } s.push(box(.06, .012, .78, x, .006, 0), box(.06, .03, .8, x, .698, 0)); } s.push(box(2.3, .035, .035, 0, .66, 0));
  L.add(list, [{ to: 85, parts: [{ geo: join(w), mat: M.oak }, { geo: join(s), mat: M.iron }] }, { to: 340, parts: [{ geo: join([box(3, .05, .9, 0, .73, 0), box(2.8, .04, .38, 0, .44, .86), box(2.8, .04, .38, 0, .44, -.86)]), mat: M.oak }] }]);
}
function treeRing(L, M, list) { // hexagonal bench around a trunk
  const w = [], s = [], far = []; for (let k = 0; k < 6; k++) { const R = g => g.rotateY(k * TAU / 6);
    for (let i = 0; i < 4; i++) { const r = 1.02 + i * .115; w.push(R(box(r * 1.1547 - .012, .036, .1, 0, .45, r))); } const b = box(.99, .09, .028, 0, 0, 0); for (let i = 0; i < 2; i++) w.push(R(b.clone().rotateX(-.16).translate(0, .66 + i * .125, .93 - i * .02)));
    const P = g => g.rotateY((k + .5) * TAU / 6); s.push(P(box(.04, .43, .04, 0, .215, 1.5)), P(box(.04, .88, .04, 0, .44, 1.09)), P(box(.045, .03, .5, 0, .42, 1.3))); far.push(R(box(1.38, .05, .44, 0, .45, 1.19)), R(box(1, .24, .03, 0, .72, .92))); }
  L.add(list, [{ to: 85, parts: [{ geo: join(w), mat: M.oak }, { geo: join(s), mat: M.iron }] }, { to: 340, parts: [{ geo: join(far), mat: M.oak }] }]);
}
const WAVE = [[-.98, .92], [-.8, .7], [-.6, .49], [-.38, .34], [-.12, .285], [.14, .33], [.36, .41], [.56, .4], [.78, .29], [.98, .17]];
function lounger(L, M, list) { // slatted wave lounger for one, body axis = z
  const c = new THREE.CatmullRomCurve3(WAVE.map(([z, y]) => new THREE.Vector3(0, y, z))), w = [], rib = [], P = c.getSpacedPoints(27); P.forEach((p, i) => { const q = P[Math.min(27, i + 1)], o = P[Math.max(0, i - 1)]; w.push(box(.72, .026, .066).rotateX(-Math.atan2(q.y - o.y, q.z - o.z)).translate(0, p.y, p.z)); });
  for (const x of [-.27, .27]) { for (let i = 0; i < 27; i++) rib.push(beam([x, P[i].y - .045, P[i].z], [x, P[i + 1].y - .045, P[i + 1].z], .035, .06)); rib.push(beam([x, 0, -.62], [x, .44, -.62], .045, .07), beam([x, 0, .5], [x, .35, .5], .045, .07), box(.05, .045, 1.35, x, .023, -.06)); }
  L.add(list, [{ to: 70, parts: [{ geo: join(w), mat: M.pine }, { geo: join(rib), mat: M.oak }] }, { to: 260, parts: [{ geo: join(WAVE.slice(1).map((q, i) => beam([0, WAVE[i][1], WAVE[i][0]], [0, q[1], q[0]], .72, .05))), mat: M.pine }] }]);
}
const bits = [ // what students leave on a table (top at .765 m)
  () => [paint(box(.33, .014, .23, -.35, .772, .12), '#9ea3a8'), paint(box(.33, .22, .01).rotateX(.3).translate(-.35, .885, -.03), '#8d9297'), paint(box(.3, .19, .002).rotateX(.3).translate(-.35, .886, -.022), '#22314a'), paint(box(.28, .002, .1, -.35, .78, .1), '#2a2c30'), paint(new THREE.CylinderGeometry(.042, .032, .12, 12).translate(.02, .825, .16), '#efe8dc'), paint(new THREE.CylinderGeometry(.044, .044, .014, 12).translate(.02, .89, .16), '#4a3325')],
  () => [paint(box(.2, .035, .27, .3, .783, -.1, .2), '#8d2f2f'), paint(box(.19, .03, .26, .3, .815, -.1, -.1), '#2c4d6e'), paint(box(.17, .025, .24, .31, .843, -.1, .3), '#d8b45a'), paint(box(.21, .006, .29, -.12, .768, .14, -.15), '#f5f2ea'), paint(box(.21, .006, .29, .1, .768, .15, -.12), '#ece8dd'), paint(new THREE.CylinderGeometry(.036, .036, .2, 12).translate(.6, .865, .1), '#2f6a5a'), paint(new THREE.CylinderGeometry(.026, .03, .045, 12).translate(.6, .985, .1), '#1d2022')],
  () => [paint(new THREE.CylinderGeometry(.13, .09, .02, 18).translate(-.2, .775, .1), '#f3f1ec'), paint(new THREE.SphereGeometry(.036, 10, 8).translate(-.22, .81, .1), '#b9352d'), paint(new THREE.SphereGeometry(.036, 10, 8).translate(-.16, .81, .08), '#7fa03c'), ...[.25, .45].map(x => paint(new THREE.CylinderGeometry(.036, .03, .1, 12).translate(x, .815, -.12), '#d9e3e8')), paint(box(.24, .1, .16, .3, .815, .16, .3), '#b98f57')],
];

/* ---------- placement ---------- */
export function placeSeating(L, M, { ways, promenade, lawns, trees, coll, freeAt, inPoly, keepOut, plaza, cloister, benches, warm }) {
  const at = { picnic: [], study: [], ring: [], lounger: [] }, seats = [], bins = [], onTable = [], plazaColl = [];
  const near = (x, z, r) => keepOut.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + r);
  // clear ground under the whole footprint, half length hl and half width hw
  const clear = (x, z, ry, hl, hw, m = .45) => { const c = Math.cos(ry), s = Math.sin(ry); for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { const a = x + c * u * hl + s * v * hw, b = z - s * u * hl + c * v * hw; if (!freeAt(a, b, m)) return false; } return !near(x, z, Math.max(hl, hw)); };
  const solid = (x, z, ry, hl, hw, list = coll) => list.push({ t: 'o', cx: x, cz: z, ax: Math.cos(ry), az: -Math.sin(ry), hl, hw, top: 1 });
  const local = (o, u, v, turn = 0) => [o.x + Math.cos(o.ry) * u + Math.sin(o.ry) * v, o.z - Math.sin(o.ry) * u + Math.cos(o.ry) * v, o.ry + turn];
  const bench = (x, z, ry, m) => { if (!clear(x, z, ry, 1.1, .35, m)) return false; const b = { x, y: .03, z, ry }; benches.push(b); solid(x, z, ry, 1.12, .38); seats.push(local(b, rr(-.6, .6), -.02)); if (benches.length % 3 === 0) bins.push({ x: x + Math.cos(ry) * 1.7, y: .03, z: z - Math.sin(ry) * 1.7 }); return true; };
  const table = (kind, x, z, ry, list, y = .05) => { const o = { x, y, z, ry }, [hl, hw] = kind === 'study' ? [1.5, 1.05] : [.92, .84]; at[kind].push(o); solid(x, z, ry, hl, hw, list); onTable.push(o); const v = kind === 'study' ? .86 : .74; seats.push(local(o, rr(-.5, .5), v, Math.PI), local(o, rr(-.5, .5), -v)); };

  // benches beside every way, alternating sides and facing it
  for (const { line, w, step, side } of ways) for (let i = step >> 1, k = 0; i < line.length - 1; i += step) { const a = line[Math.max(0, i - 1)], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, first = side || (k % 2 ? 1 : -1);
    for (const s of side ? [side] : [first, -first]) { let done = false; for (const o of [0, 1, -1, 2, -2]) { const p = line[Math.min(line.length - 1, Math.max(0, i + o))], d = w / 2 + 1.05; if (bench(p[0] + nx * s * d, p[1] + nz * s * d, Math.atan2(-nx * s, -nz * s), .3)) { done = true; break; } } if (done) { k++; break; } } }
  // along the river everyone looks at the water
  for (let i = 4; i < promenade.line.length - 1; i += 8) { const [x, z] = promenade.line[i]; bench(x + promenade.w / 2 + 1, z, -Math.PI / 2, .3); }
  for (const [x, z, ry] of cloister) { const b = { x, y: .07, z, ry }; benches.push(b); solid(x, z, ry, 1.12, .38); seats.push(local(b, rr(-.6, .6), -.02)); }

  // picnic tables in loose groups on the lawns, loungers in rows turned to the south-west sun
  for (const { poly, tables = 0, study: st = 0, loungers = 0 } of lawns) {
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), spot = () => [rr(x0, x1), rr(z0, z1)];
    for (let n = 0, t = 0; n < tables && t < 500; t++) { const [x, z] = spot(), ry = rr(0, 3.1); if (inPoly(x, z, poly) && clear(x, z, ry, 1.2, 1.1)) { table('picnic', x, z, ry); n++; for (let q = 0; q < 6 && n < tables; q++) { const a = rnd() * TAU, d = rr(3.8, 5), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (inPoly(X, Z, poly) && clear(X, Z, ry + .4, 1.2, 1.1)) { table('picnic', X, Z, ry + rr(-.5, .5)); n++; break; } } } }
    for (let n = 0, t = 0; n < st && t < 300; t++) { const [x, z] = spot(), ry = rnd() < .5 ? 0 : Math.PI / 2; if (inPoly(x, z, poly) && clear(x, z, ry, 1.8, 1.3)) { table('study', x, z, ry); n++; } }
    for (let n = 0, t = 0; n < loungers && t < 500; t++) { const [x, z] = spot(), ry = -.75 + rr(-.25, .25); if (!inPoly(x, z, poly) || !clear(x, z, ry, 1.9, 1.2)) continue; for (const u of [-1.05, 0, 1.05]) { const o = { x: x + Math.cos(ry) * u, y: .05, z: z - Math.sin(ry) * u, ry: ry + rr(-.06, .06) }; at.lounger.push(o); } solid(x, z, ry, 1.45, 1); n += 3; }
  }
  // ring benches: free-standing trees with room around them
  const taken = []; for (const t of trees) { if (taken.length > 21) break; if (near(t.x, t.z, 2) || taken.some(o => Math.hypot(o.x - t.x, o.z - t.z) < 26)) continue; const self = coll.find(c => c.t === 'c' && c.cx === t.x && c.cz === t.z); if (!self) continue;
    const r = self.r; self.r = -9; let ok = true; for (let k = 0; k < 12 && ok; k++) ok = freeAt(t.x + Math.cos(k * TAU / 12) * 1.45, t.z + Math.sin(k * TAU / 12) * 1.45, .3); self.r = r; if (!ok) continue;
    self.r = 1.5; self.top = 6; const o = { x: t.x, y: .03, z: t.z, ry: rnd() }; taken.push(o); at.ring.push(o); const a = o.ry + (rnd() * 6 | 0) * TAU / 6; seats.push([t.x + Math.sin(a) * 1.2, t.z + Math.cos(a) * 1.2, a]); }

  // the north plaza belongs to the Christmas market in winter; the rest of the year it has long tables
  const W0 = L.sets.length, keep = { study: at.study, onTable: onTable.length }; at.study = []; const shade = [];
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { if (!i && !j) continue; const x = plaza[0] + i * 7.5, z = plaza[1] + j * 5.5; table('study', x, z, 0, plazaColl, .03); if (i && j) shade.push({ x: x + 2.2, y: .02, z }); }
  study(L, M, at.study); warm.push(...L.sets.slice(W0)); at.study = keep.study;

  picnic(L, M, at.picnic); study(L, M, at.study); treeRing(L, M, at.ring); lounger(L, M, at.lounger);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), W1 = L.sets.length; // nobody leaves a laptop in the snow
  bits.forEach((f, k) => L.add(onTable.filter((_, i) => i % 4 === k), [{ to: 30, parts: [{ geo: cjoin(f()), mat, cast: false }] }])); warm.push(...L.sets.slice(W1));
  return { bins, seats, shade, plazaColl, count: { benches: benches.length, picnic: at.picnic.length, study: at.study.length + 8, ring: at.ring.length, lounger: at.lounger.length } };
}
