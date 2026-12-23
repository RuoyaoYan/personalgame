// Per-instance level of detail. Each LODSet owns one InstancedMesh per part and level; when the viewer moves,
// instances are redistributed between the detailed and the simple version (or dropped beyond `cull`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

export class LODWorld {
  constructor(scene) { this.scene = scene; this.sets = []; this.cells = []; this.last = new THREE.Vector3(1e9, 0, 0); this.k = 1; this.batches = new Map(); }

  // items: [{ x, y, z, ry, s | [sx,sy,sz], col }]   levels: [{ to: metres, parts: [{ geo, mat, cast, tint }] }, ...]
  add(items, levels) {
    if (!items.length) return;
    const n = items.length, mats = new Float32Array(n * 16), pos = new Float32Array(n * 3);
    items.forEach((it, i) => {
      const s = it.s ?? 1; Array.isArray(s) ? _s.set(...s) : _s.setScalar(s);
      _m.compose(_p.set(it.x, it.y || 0, it.z), _q.setFromEuler(_e.set(0, it.ry || 0, 0)), _s); _m.toArray(mats, i * 16);
      pos.set([it.x, it.y || 0, it.z], i * 3);
    });
    const lv = levels.map(L => ({ to: L.to ?? Infinity, meshes: L.parts.map(P => {
      const im = new THREE.InstancedMesh(P.geo, P.mat, n);
      im.castShadow = P.cast !== false; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.visible = false;
      if (P.tint !== false && items[0].col) { im.setColorAt(0, items[0].col); im.userData.tint = true; }
      this.scene.add(im); return im; }) }));
    this.sets.push({ n, mats, pos, items, lv });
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

  // returns true when anything changed (the caller refreshes the shadow maps)
  update(cam, k = this.k, force = false) {
    if (!force && k === this.k && this.last.distanceToSquared(cam) < 9) return false;
    this.k = k; this.last.copy(cam); let changed = false;
    for (const c of this.cells) { const v = c.box.distanceToPoint(cam) < c.dist * k; if (v !== c.g.visible) { c.g.visible = v; changed = true; } }
    for (const S of this.sets) {
      const cnt = S.lv.map(() => 0);
      for (let i = 0; i < S.n; i++) {
        const d = Math.hypot(S.pos[i * 3] - cam.x, S.pos[i * 3 + 1] - cam.y, S.pos[i * 3 + 2] - cam.z) / k;
        const l = S.lv.findIndex(L => d < L.to); if (l < 0) continue;
        for (const im of S.lv[l].meshes) {
          const a = im.instanceMatrix.array, o = cnt[l] * 16, b = i * 16; for (let q = 0; q < 16; q++) a[o + q] = S.mats[b + q];
          if (im.userData.tint) im.setColorAt(cnt[l], S.items[i].col);
        }
        cnt[l]++;
      }
      S.lv.forEach((L, l) => { for (const im of L.meshes) { if (im.count !== cnt[l]) changed = true; im.count = cnt[l]; im.visible = cnt[l] > 0; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } });
    }
    return changed;
  }
}
