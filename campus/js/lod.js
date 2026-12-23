// Per-instance level of detail. Each LODSet owns one InstancedMesh per part and level; when the viewer moves,
// instances are redistributed between the detailed and the simple version (or dropped beyond `cull`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const _cq = new THREE.Quaternion(), _cp = new THREE.Vector3(1e9, 0, 0), _cam = new THREE.PerspectiveCamera(), _view = new THREE.Frustum(), _ball = new THREE.Sphere();

export class LODWorld {
  constructor(scene) { this.scene = scene; this.sets = []; this.cells = []; this.last = new THREE.Vector3(1e9, 0, 0); this.k = 1; this.dirty = true; this.shadow = new THREE.Frustum(); this.batches = new Map(); }

  // items: [{ x, y, z, ry, s | [sx,sy,sz], col }]   levels: [{ to: metres, parts: [{ geo, mat, cast, tint }] }, ...]
  add(items, levels) {
    if (!items.length) return;
    const world = this, n = items.length, rad = new Float32Array(n), mats = new Float32Array(n * 16), pos = new Float32Array(n * 3);
    items.forEach((it, i) => {
      const s = it.s ?? 1; Array.isArray(s) ? _s.set(...s) : _s.setScalar(s);
      _m.compose(_p.set(it.x, it.y || 0, it.z), _q.setFromEuler(_e.set(0, it.ry || 0, 0)), _s); _m.toArray(mats, i * 16);
      pos.set([it.x, it.y || 0, it.z], i * 3);
    });
    let R = 0; for (const L of levels) for (const { geo } of L.parts) { if (!geo.boundingSphere) geo.computeBoundingSphere(); R = Math.max(R, geo.boundingSphere.center.length() + geo.boundingSphere.radius); }
    items.forEach((it, i) => { rad[i] = R * (Array.isArray(it.s) ? Math.max(...it.s) : it.s ?? 1); });
    const lv = levels.map(L => ({ to: L.to ?? Infinity, meshes: L.parts.map(P => {
      const im = new THREE.InstancedMesh(P.geo, P.mat, n);
      im.castShadow = P.cast !== false; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.visible = false;
      if (P.tint !== false && items[0].col) { im.setColorAt(0, items[0].col); im.userData.tint = true; }
      im.onBeforeShadow = (r, o, c, sc) => { im.userData.view = im.count; im.count = sc === world.near ? im.userData.near : im.userData.all; }; im.onAfterShadow = () => { im.count = im.userData.view; };
      this.scene.add(im); return im; }) }));
    const S = { n, mats, pos, rad, items, lv, on: true, lod: new Int8Array(n).fill(-1), state: new Uint8Array(n).fill(254), cnt: new Uint32Array(lv.length * 3), at: new Uint32Array(lv.length * 3) };
    this.sets.push(S); return S;   // S.on = false hides the whole set (seasonal dressing)
  }

  // Static one-off detail, merged per material inside a named group that disappears beyond `dist`.
  put(cell, geo, mat, { dist = 150, cast = true } = {}) {
    let c = this.batches.get(cell); if (!c) { c = { dist, mats: new Map() }; this.batches.set(cell, c); }
    const key = mat.uuid + cast; if (!c.mats.has(key)) c.mats.set(key, { mat, cast, list: [] });
    c.mats.get(key).list.push(geo);
  }
  flush() {
    for (const { dist, mats } of this.batches.values()) {
      const g = new THREE.Group(), box = new THREE.Box3();
      for (const { mat, cast, list } of mats.values()) {
        const geos = list.map(o => { const e = o.index ? o.toNonIndexed() : o; for (const k of Object.keys(e.attributes)) if (!['position', 'normal', 'uv'].includes(k)) e.deleteAttribute(k); e.clearGroups(); return e; });
        const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = cast; m.receiveShadow = true;
        m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); m.matrixAutoUpdate = false; g.add(m);
      }
      this.scene.add(g); this.cells.push({ g, box, dist });
    }
    this.batches.clear();
  }

  // Pick a level for every instance. Returns true when anything changed; cull() then fills the draw buffers.
  update(cam, k = this.k, force = false) {
    if (!force && k === this.k && this.last.distanceToSquared(cam) < 9) return false;
    this.k = k; this.last.copy(cam); let changed = false;
    for (const c of this.cells) { const v = c.box.distanceToPoint(cam) < c.dist * k; if (v !== c.g.visible) { c.g.visible = v; changed = true; } }
    for (const S of this.sets) for (let i = 0; i < S.n; i++) {
      const d = Math.hypot(S.pos[i * 3] - cam.x, S.pos[i * 3 + 1] - cam.y, S.pos[i * 3 + 2] - cam.z) / k, l = S.on ? S.lv.findIndex(L => d < L.to) : -1;
      if (S.lod[i] !== l) { S.lod[i] = l; changed = true; }
    }
    if (changed) this.dirty = true; return changed;
  }

  // Per-instance culling. Each buffer is ordered [in view | only in the near shadow map | elsewhere], so the camera
  // draws the first part, the near shadow map the first two and the campus-wide shadow map everything.
  // The view test is widened by a few degrees and metres, so it only runs again once the camera has really moved.
  // `near` is the near shadow camera; without `camera` everything counts as in view (scene export).
  cull(camera, near, shadows) {
    if (camera) {
      const moved = this.dirty || shadows || camera.quaternion.angleTo(_cq) > .05 || camera.position.distanceToSquared(_cp) > 2.25 || camera.aspect !== this.aspect;
      if (!moved) { if (this.wide) { this.wide = false; for (const S of this.sets) for (const L of S.lv) for (const im of L.meshes) im.visible = im.count > 0; } return; }
      _cq.copy(camera.quaternion); _cp.copy(camera.position); this.aspect = camera.aspect;
      const c = _cam; c.fov = camera.fov + 14; c.aspect = camera.aspect; c.near = .1; c.far = camera.far; c.updateProjectionMatrix();
      camera.updateMatrixWorld(); _view.setFromProjectionMatrix(_m.multiplyMatrices(c.projectionMatrix, camera.matrixWorldInverse));
      if (shadows) { near.updateMatrixWorld(); this.shadow.setFromProjectionMatrix(_m.multiplyMatrices(near.projectionMatrix, near.matrixWorldInverse)); }
    }
    this.dirty = false; this.wide = !!shadows; this.near = near;
    for (const S of this.sets) {
      let same = true; const nl = S.lv.length, cnt = S.cnt; cnt.fill(0);
      for (let i = 0; i < S.n; i++) {
        const l = S.lod[i]; let st = 255;
        if (l >= 0) { _ball.center.fromArray(S.pos, i * 3); _ball.radius = S.rad[i] + 2; const g = !camera || _view.intersectsSphere(_ball) ? 0 : this.shadow.intersectsSphere(_ball) ? 1 : 2; st = l * 3 + g; cnt[st]++; }
        if (S.state[i] !== st) { S.state[i] = st; same = false; }
      }
      if (!same) {
        const at = S.at; for (let l = 0; l < nl; l++) { at[l * 3] = 0; at[l * 3 + 1] = cnt[l * 3]; at[l * 3 + 2] = cnt[l * 3] + cnt[l * 3 + 1]; }
        for (let i = 0; i < S.n; i++) {
          const st = S.state[i]; if (st === 255) continue; const o = at[st]++;
          for (const im of S.lv[(st / 3) | 0].meshes) {
            const a = im.instanceMatrix.array; for (let q = 0, b = i * 16; q < 16; q++) a[o * 16 + q] = S.mats[b + q];
            if (im.userData.tint) im.setColorAt(o, S.items[i].col);
          }
        }
      }
      S.lv.forEach((L, l) => { const a = cnt[l * 3], b = a + cnt[l * 3 + 1], c = b + cnt[l * 3 + 2];
        for (const im of L.meshes) { im.count = a; im.userData.near = b; im.userData.all = c; im.visible = a > 0 || (!!shadows && im.castShadow && c > 0);
          if (!same) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } } });
    }
  }
}
