// Export the running game scene for Blender: node tools/campus/export_scene.js <outDir> [cx,cy,cz]
// Writes scene.glb (every unique mesh) + instances.json (matrices and colours of instanced detail).
// Needs: playwright, and `three@0.160.0` resolvable from NODE_PATH or ./node_modules.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const out = process.argv[2], cam = (process.argv[3] || '70,40,60').split(',').map(Number), root = path.resolve(__dirname, '../..');
const THREE_DIR = path.join(path.dirname(require.resolve('three', { paths: [process.cwd(), ...(process.env.NODE_PATH || '').split(':')] })), '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); }).listen(0);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on('pageerror', e => { console.error(e.message); process.exit(1); });
  await p.route('**/*', r => { const u = r.request().url();
    if (u.includes('/three@0.160.0/')) return r.fulfill({ body: fs.readFileSync(path.join(THREE_DIR, u.split('three@0.160.0/')[1])), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    if (u.split('?')[0].endsWith('/campus/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(root + '/campus/index.html', 'utf8').replace(/setQuality\(hq\);\s*\nloop\(\);/, 'setQuality(hq);requestAnimationFrame=()=>0;loop();window.G={THREE,scene,LODW,PBR,water:waterMat};') });
    if (!u.startsWith('http://localhost') || u.includes('/pbr/')) return r.abort(); return r.continue(); });
  await p.goto(`http://localhost:${srv.address().port}/campus/?season=summer`); await p.waitForFunction('window.G', null, { timeout: 60000 }); await p.waitForTimeout(1500);
  const fd = {}; await p.exposeFunction('sink', (n, s) => { fd[n] = fd[n] || fs.openSync(path.join(out, n), 'w'); fs.writeSync(fd[n], Buffer.from(s, 'base64')); });
  const info = await p.evaluate(async cam => {
    const { THREE, scene, LODW } = G, { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    LODW.update(new THREE.Vector3(...cam), 4, true); LODW.cull(); scene.updateMatrixWorld(true);
    const root = new THREE.Scene(), inst = [], mats = new Map(), basic = (m, tinted) => {
      const key = m.uuid + !!tinted; if (mats.has(key)) return mats.get(key); const c = new THREE.MeshStandardMaterial({ color: m.color, roughness: m.roughness ?? .8, metalness: m.metalness ?? 0, map: m.map || null, alphaTest: m.alphaTest, transparent: m.transparent, opacity: m.opacity, side: m.side, vertexColors: m.vertexColors });
      const pbr = (m.userData || {}).pbr; if (pbr) { c.map = null; c.color = new THREE.Color(G.PBR.tintOf(m)); } else if (m.map && m.map.isDataTexture) { const im = m.map.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const d = new ImageData(new Uint8ClampedArray(im.width * im.height * 4), im.width, im.height), w = im.width * 4; for (let y = 0; y < im.height; y++) d.data.set(im.data.subarray(y * w, y * w + w), (im.height - 1 - y) * w); cv.getContext('2d').putImageData(d, 0, 0); c.map = new THREE.CanvasTexture(cv); c.map.colorSpace = THREE.SRGBColorSpace; }
      c.userData = { pbr: pbr || '', kind: m === G.water ? 'water' : m.color.getHexString() === 'e2f3ff' ? 'spray' : m.transparent && !m.map ? 'glass' : m.sheen ? 'fabric' : '', vcol: m.vertexColors ? 1 : 0, leaf: m.alphaTest > 0 && m.side === THREE.DoubleSide ? (m.color.getHexString() === 'c2c8b4' ? 4.5 : 2.1) : 0, inst: tinted ? 1 : 0 }; c.name = (pbr || 'mat') + mats.size; mats.set(key, c); return c; };
    const white = new THREE.Color(1, 1, 1), v = new THREE.Matrix4(), col = new THREE.Color();
    scene.traverseVisible(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; if (ms.some(m => m.isShaderMaterial || m.isMeshBasicMaterial || (m.isMeshStandardMaterial && m.transparent && m.opacity < .02))) return;
      const g = o.geometry.clone(); if (Array.isArray(o.material) && !g.groups.length) return;
      const e = new THREE.Mesh(g, Array.isArray(o.material) ? ms.map(m => basic(m)) : basic(o.material, o.isInstancedMesh && o.instanceColor));
      if (o.isInstancedMesh) { if (!o.count) return; e.name = 'INST' + inst.length; const M = [], C = []; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, v); v.premultiply(o.matrixWorld); for (const x of v.elements) M.push(+x.toFixed(4)); if (o.instanceColor) { o.getColorAt(i, col); C.push(+col.r.toFixed(4), +col.g.toFixed(4), +col.b.toFixed(4)); } } inst.push({ n: o.count, M, C }); }
      else e.applyMatrix4(o.matrixWorld); root.add(e); });
    const send = async (n, u8) => { for (let i = 0; i < u8.length; i += 3e6) { let s = ''; const c = u8.subarray(i, i + 3e6); for (let k = 0; k < c.length; k += 32768) s += String.fromCharCode.apply(null, c.subarray(k, k + 32768)); await sink(n, btoa(s)); } };
    const glb = await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: false }); await send('scene.glb', new Uint8Array(glb)); await send('instances.json', new TextEncoder().encode(JSON.stringify(inst)));
    return { meshes: root.children.length, instanced: inst.length, copies: inst.reduce((a, i) => a + i.n, 0), glbMB: +(glb.byteLength / 1e6).toFixed(1) };
  }, cam);
  console.log(JSON.stringify(info)); await b.close(); srv.close();
})();
