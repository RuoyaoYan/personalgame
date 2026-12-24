// Seasonal foliage: cherry blossom in spring, maple colour in autumn. The trees stay where they are and keep their
// geometry; each season has its own leaf cards and tints, plus leaves or petals on the ground and in the air.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cardTexture } from './details.js';
import { snowUniforms } from './snow.js';

let seed = 20270405; // own random stream, so nothing else on the campus moves
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, rr = (a, b) => a + rnd() * (b - a), TAU = Math.PI * 2;
const pick = l => l[rnd() * l.length | 0];

/* ---------- textures: neutral brightness, the colour comes from each tree's tint ---------- */
const HALF = [[.03, 0], [.27, -.05], [.22, .05], [.5, .13], [.43, .2], [.63, .43], [.47, .42], [.45, .53], [.25, .38], [.28, .6], [.37, .72], [.22, .71], [.13, .86], [0, 1.08]];
const MAPLE = [...HALF, ...HALF.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
const mapleLeaf = (g, x, y, a, l, c, vein) => {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(l, -l); g.lineWidth = .035; g.strokeStyle = c; g.beginPath(); g.moveTo(0, .1); g.quadraticCurveTo(.05, -.2, .01, -.38); g.stroke();
  g.fillStyle = c; g.beginPath(); MAPLE.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill();
  g.lineWidth = .018; g.strokeStyle = vein; for (const [vx, vy] of [[0, .98], [.52, .38], [-.52, .38], [.38, .1], [-.38, .1]]) { g.beginPath(); g.moveTo(0, .04); g.lineTo(vx, vy); g.stroke(); } g.restore(); };
const flower = (g, x, y, r, v) => { const a0 = rr(0, TAU); g.save(); g.translate(x, y); g.rotate(a0); g.scale(1, rr(.7, 1));
  for (let k = 0; k < 5; k++) { g.rotate(TAU / 5); g.fillStyle = `rgb(${v},${v - rr(8, 26) | 0},${v - rr(2, 12) | 0})`; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(r * .62, -r * .3, r * .5, -r * .95, r * .1, -r); g.lineTo(0, -r * .86); g.lineTo(-r * .1, -r); g.bezierCurveTo(-r * .5, -r * .95, -r * .62, -r * .3, 0, 0); g.fill(); }
  g.fillStyle = 'rgb(214,120,140)'; g.beginPath(); g.arc(0, 0, r * .17, 0, TAU); g.fill(); g.fillStyle = 'rgb(250,226,150)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(Math.cos(k * 1.05) * r * .3, Math.sin(k * 1.05) * r * .3, r * .05, 0, TAU); g.fill(); } g.restore(); };
const twigs = (g, S, n, col, w) => { const out = []; g.strokeStyle = col; for (let t = 0; t < n; t++) { const a = t / n * TAU + rr(-.2, .2), L = rr(150, 205); g.lineWidth = w; g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(S / 2 + Math.cos(a) * L, S / 2 + Math.sin(a) * L); g.stroke(); out.push([a, L]); } return out; };
const mapleCard = () => cardTexture((g, S) => { const L = []; for (const [a, l] of twigs(g, S, 8, '#6b4a3a', 4)) for (let k = 1; k <= 5; k++) for (const s of [-1, 1]) L.push([l * k / 5, a, s]);
  L.sort(() => rnd() - .5); for (const [r, a, s] of L) { const v = rr(165, 250) | 0, w = rr(.72, 1); mapleLeaf(g, S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, a + Math.PI / 2 + s * rr(.4, 1.3), rr(44, 62), `rgb(${v},${v * w | 0},${v * w * .8 | 0})`, `rgba(255,225,170,.45)`); } }, [215, 190, 160]);
const blossomCard = () => cardTexture((g, S) => { for (const [a, l] of twigs(g, S, 7, '#5a4038', 5)) for (let k = 1; k <= 4; k++) { const cx = S / 2 + Math.cos(a) * l * k / 4, cy = S / 2 + Math.sin(a) * l * k / 4; for (let i = 0; i < 7; i++) flower(g, cx + rr(-26, 26), cy + rr(-26, 26), rr(17, 25), rr(215, 255) | 0); } }, [240, 215, 225]);
const oneLeaf = () => cardTexture((g, S) => mapleLeaf(g, S / 2, S * .78, 0, S * .52, 'rgb(240,215,190)', 'rgba(150,80,40,.5)'), [240, 215, 190]);
const onePetal = () => cardTexture((g, S) => { const r = S * .8; g.translate(S / 2, S * .93); const G = g.createLinearGradient(0, 0, 0, -r); G.addColorStop(0, 'rgb(240,185,200)'); G.addColorStop(.5, 'rgb(252,238,243)'); G.addColorStop(1, 'rgb(255,248,250)'); g.fillStyle = G; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(r * .6, -r * .3, r * .5, -r * .95, r * .1, -r); g.lineTo(0, -r * .87); g.lineTo(-r * .1, -r); g.bezierCurveTo(-r * .5, -r * .95, -r * .6, -r * .3, 0, 0); g.fill(); }, [250, 232, 238]);
const crownTex = () => { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#cfcac4'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 6000; i++) { const v = rr(135, 255) | 0; g.fillStyle = `rgb(${v},${v * .95 | 0},${v * .92 | 0})`; g.beginPath(); g.ellipse(rnd() * S, rnd() * S, 2.6, 1.7, rnd() * 3.14, 0, TAU); g.fill(); }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 420; i++) { g.beginPath(); g.ellipse(rnd() * S, rnd() * S, rr(1.5, 4), rr(1, 3), rnd() * 3.14, 0, TAU); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); t.anisotropy = 4; return t; };

/* ---------- loose leaves: a scatter on the ground and a few in the air, one patch per tree ---------- */
function scatter(n, R, size) {
  const l = []; for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = R * Math.pow(rnd(), .62), s = size * rr(.7, 1.25), g = new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2 + rr(-.3, .3)).rotateZ(rr(-.3, .3)).rotateY(rnd() * TAU).translate(Math.cos(a) * r, rr(.085, .11), Math.sin(a) * r), N = g.attributes.normal; for (let q = 0; q < 4; q++) N.setXYZ(q, 0, 1, 0); l.push(g); }
  return mergeGeometries(l);
}
function drift(n, H, size) { // position = quad corner, aFall = start point (x, height, z) and phase
  const P = [], U = [], N = [], F = [], I = []; for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = 3.3 * Math.sqrt(rnd()), s = size * rr(.8, 1.2) / 2, f = [Math.cos(a) * r, H * rr(.8, 1.15), Math.sin(a) * r, rnd()];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x * s, y * s, 0); U.push((x + 1) / 2, (y + 1) / 2); N.push(0, 1, 0); F.push(...f); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aFall', new THREE.Float32BufferAttribute(F, 4)); g.setIndex(I);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, H / 2, 0), H * .75 + 3); return g;
}
const FALL = `#include <begin_vertex>
  { float t = fract( aFall.w + uT * uV * ( .75 + .5 * fract( aFall.w * 17.3 ) ) ), w = uT * ( 1.1 + fract( aFall.w * 7.7 ) ) + aFall.w * 40.;
    float a = w * 1.3, b = w * .9; vec3 p = position;
    p.yz = mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ) * p.yz; p.xz = mat2( cos( b ), sin( b ), -sin( b ), cos( b ) ) * p.xz;
    transformed = p * smoothstep( 0., .06, t ) * smoothstep( 1., .97, t ) + vec3( aFall.x + sin( w ) * .45 + t * 1.6, mix( aFall.y, .08, t ), aFall.z + cos( w * .8 ) * .45 + t * .7 ); }`;

export function seasonTrees(L, M, { trees, shapes, leafy, time }) {
  const tex = crownTex(), farOf = (...c) => new THREE.MeshStandardMaterial({ color: new THREE.Color(...c), map: tex, alphaTest: .44, roughness: 1 }), farMaple = farOf(1.6, 1.3, 1), farBlossom = farOf(1.6, 1.38, 1.42);
  // inner cards close the gaps between the outer ones, instead of a solid core
  const near = shapes.map(S => { const l = []; for (const [R, x, y, z] of S.balls) for (let i = 0; i < 26; i++) { const n = new THREE.Vector3(rr(-1, 1), rr(-.7, 1), rr(-1, 1)).normalize(), w = rr(1, 1.4), up = n.clone().setY(n.y + .5).normalize(), g = new THREE.PlaneGeometry(w, w).rotateZ(rnd() * TAU).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)).translate(x + n.x * R * .55, S.y + y + n.y * R * .5, z + n.z * R * .55), N = g.attributes.normal; for (let q = 0; q < 4; q++) N.setXYZ(q, up.x, up.y, up.z); l.push(g.toNonIndexed()); }
    return mergeGeometries([S.near.index ? S.near.toNonIndexed() : S.near, ...l]); });
  const cards = (map, color) => { const m = leafy(new THREE.MeshStandardMaterial({ map, color, alphaTest: .38, side: THREE.DoubleSide, roughness: .75 })); m.defines = { WARM: 1 }; return m; };
  const loose = (map, v) => { const o = { map, alphaTest: .4, side: THREE.DoubleSide, roughness: .8 }, ground = leafy(new THREE.MeshStandardMaterial(o)), air = new THREE.MeshStandardMaterial(o), speed = { value: v };
    air.onBeforeCompile = s => { snowUniforms(s); s.uniforms.uT = time; s.uniforms.uV = speed; s.vertexShader = 'attribute vec4 aFall; uniform float uT, uV;\n' + s.vertexShader.replace('#include <begin_vertex>', FALL); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); }; air.customProgramCacheKey = () => 'fall'; return { ground, air }; };
  const maple = cards(mapleCard(), '#ffffff'), blossom = cards(blossomCard(), '#ffffff'), leaf = loose(oneLeaf(), .1), petal = loose(onePetal(), .075);
  const off = s => { if (s) s.on = false; return s; }, hsl = (h, s, l) => new THREE.Color().setHSL((h + 1) % 1, s, l);
  const crown = (k, list, mat, bright) => { const S = shapes[k]; return off(L.add(list, [{ to: 62, parts: [...(mat === M.leafNear ? [{ geo: S.near, mat }, { geo: S.core, mat: M.leafCore, cast: false }] : [{ geo: near[k], mat }]), { geo: S.bark, mat: M.bark, tint: false }] },
    { to: 140, parts: [{ geo: S.mid, mat: bright }, { geo: S.stem, mat: M.trunk, tint: false }] }, { parts: [{ geo: S.low, mat: bright }, { geo: S.stem, mat: M.trunk, tint: false }] }])); };
  // red, orange and golden maples stand in loose groups, as do the cherries
  const wave = (x, z, p) => Math.sin(x * .052 + p) + Math.cos(z * .047 + p * 1.7) + rr(-.55, .55);
  const autumn = [], spring = [];
  for (const k of [0, 1]) {
    const all = trees[k].map(t => { const w = wave(t.x, t.z, .6); return { ...t, col: w > .45 ? hsl(rr(-.012, .018), rr(.72, .85), rr(.27, .36)) : w > -.5 ? hsl(rr(.035, .065), rr(.8, .9), rr(.37, .45)) : hsl(rr(.105, .13), rr(.78, .88), rr(.42, .5)) }; });
    autumn.push(crown(k, all, maple, farMaple));
    const cherry = [], green = []; for (const t of trees[k]) (k === 1 || wave(t.x, t.z, .8) > -.5 ? cherry : green).push(t);
    const pink = cherry.map(t => ({ ...t, col: rnd() < .3 ? hsl(rr(.93, .955), rr(.68, .8), rr(.73, .78)) : hsl(rr(.94, .97), rr(.7, .85), rr(.85, .9)) }));
    spring.push(crown(k, pink, blossom, farBlossom), crown(k, green.map(t => ({ ...t, col: hsl(rr(.2, .24), rr(.42, .55), rr(.34, .42)) })), M.leafNear, M.leafFar));
    const H = k ? 5.4 : 6.6, add = (list, m, n, size, fall) => off(L.add(list, [{ to: 48, parts: [{ geo: scatter(n, 4.6, size), mat: m.ground, cast: false }, { geo: drift(fall, H, size), mat: m.air, cast: false }] }]));
    autumn.push(add(all.map(t => ({ ...t, col: t.col.clone().offsetHSL(.005, 0, .04) })), leaf, 380, .2, 16)); spring.push(add(pink.map(t => ({ ...t, col: t.col.clone().lerp(new THREE.Color('#ffffff'), .35) })), petal, 560, .09, 34));
  }
  const live = l => l.filter(Boolean); return { spring: live(spring), autumn: live(autumn) };
}
