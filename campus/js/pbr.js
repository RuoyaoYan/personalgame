// Physically based surfaces for the campus.
//
// Every scanned set ships as three KTX2 files (GPU-compressed, so a 2K set costs ~8 MB of VRAM, not ~64):
//   <set>-color   sRGB base colour
//   <set>-normal  tangent-space normal (OpenGL convention)
//   <set>-orh     R = ambient occlusion, G = roughness, B = height (bump / parallax)
// All UVs in the game are in metres; manifest.json holds the real-world size of each scan, so one brick
// in the game is as large as the brick that was photographed.
import * as THREE from 'three';
import { snowUniforms } from './snow.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const DIR = './materials/pbr/';

/* ---------- near/far sun shadow cascade ----------
   Directional light 0 is the sun with a campus-wide shadow map. Light 1 has zero intensity and only
   contributes a tight, high-resolution shadow map around the viewer; inside its box it replaces map 0. */
{
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  const dirStart = chunk.indexOf('#if ( NUM_DIR_LIGHTS > 0 )');
  let dir = chunk.slice(dirStart);
  const from = dir.indexOf('directLight.color *= ( directLight.visible'), to = dir.indexOf('#endif', from);
  const get = i => `getShadow( directionalShadowMap[ ${i} ], directionalLightShadows[ ${i} ].shadowMapSize, directionalLightShadows[ ${i} ].shadowBias, directionalLightShadows[ ${i} ].shadowRadius, vDirectionalShadowCoord[ ${i} ] )`;
  dir = dir.slice(0, from) + `
    #if UNROLLED_LOOP_INDEX == 0
      if ( directLight.visible && receiveShadow ) {
      #if NUM_DIR_LIGHT_SHADOWS > 1
        vec3 nearC = abs( vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w - .5 );
        float nearK = smoothstep( .5, .42, max( nearC.x, max( nearC.y, nearC.z ) ) );
        float sh = nearK < 1. ? ${get(0)} : 1.;
        if ( nearK > 0. ) sh = mix( sh, ${get(1)}, nearK );
        directLight.color *= sh;
      #else
        directLight.color *= ${get(0)};
      #endif
      }
    #endif
    ` + dir.slice(to);
  const re = 'RE_Direct( directLight, geometryPosition', k = dir.indexOf(re), end = dir.indexOf(';', k) + 1;
  dir = dir.slice(0, k) + '\n#if UNROLLED_LOOP_INDEX == 0\n' + dir.slice(k, end) + '\n#endif\n' + dir.slice(end);
  THREE.ShaderChunk.lights_fragment_begin = chunk.slice(0, dirStart) + dir;
}

const VARY = 'varying vec3 vPW;\n';
function worldVarying(shader) {
  shader.vertexShader = VARY + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 pw_ = vec4( transformed, 1. );
      #ifdef USE_INSTANCING
        pw_ = instanceMatrix * pw_;
      #endif
      vPW = ( modelMatrix * pw_ ).xyz; }`);
  shader.fragmentShader = VARY + shader.fragmentShader;
}
const chunkUV = (name, uv) => THREE.ShaderChunk[name].replaceAll(uv, 'pbrUv');

// Relief-offset UVs from the height channel, close to the viewer only (a flat textured surface beyond ~40 m).
const PBR_HEAD = `
vec2 pbrUv;
void pbrRelief() {
  pbrUv = vMapUv;
  #ifdef PBR_DEPTH
    float fade = PBR_DEPTH * ( 1. - smoothstep( 14., 42., length( vViewPosition ) ) );
    vec3 p1 = dFdx( vPW ), p2 = dFdy( vPW );
    vec2 u1 = dFdx( vMapUv ), u2 = dFdy( vMapUv );
    if ( fade > 0. ) {
      vec3 V = normalize( cameraPosition - vPW ), N = normalize( cross( p1, p2 ) );
      vec3 a = cross( p2, N ), b = cross( N, p1 );
      float det = dot( p1, a );
      if ( abs( det ) > 1e-12 ) {
        float vn = dot( V, N );
        vec3 s = -( V - N * vn ) / max( abs( vn ), .3 );
        vec2 dir = vec2( dot( a * u1.x + b * u2.x, s ), dot( a * u1.y + b * u2.y, s ) ) / det * fade;
        float h = textureGrad( roughnessMap, vMapUv, u1, u2 ).b;
        h = .5 * ( h + textureGrad( roughnessMap, vMapUv + dir * ( 1. - h ), u1, u2 ).b );
        h = .5 * ( h + textureGrad( roughnessMap, vMapUv + dir * ( 1. - h ), u1, u2 ).b );
        pbrUv += dir * ( 1. - h );
      }
    }
  #endif
}
`;

export function createPBR(renderer, scene, { mobile, groundAO }) {
  const loader = new KTX2Loader()
    .setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/basis/')
    .detectSupport(renderer);
  const aniso = Math.min(mobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const sets = new Map();                    // name -> { tex, level, busy }
  const used = new Map();                    // name -> options
  const gao = { value: null };
  if (groundAO) new THREE.TextureLoader().load(groundAO.url, t => { t.flipY = false; t.generateMipmaps = true; gao.value = t; apply(null, true); });
  const manifest = fetch(DIR + 'manifest.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));

  function patch(m, o) {
    const defs = m.defines || (m.defines = {});
    if (o.depth && !mobile) defs.PBR_DEPTH = o.depth.toFixed(4);
    if (o.macro) defs.PBR_MACRO = o.macro.toFixed(3);
    if (o.ground && gao.value) defs.GROUND_AO = 1;
    m.onBeforeCompile = shader => {
      shader.uniforms.tGroundAO = gao; snowUniforms(shader);
      worldVarying(shader);
      let f = shader.fragmentShader;
      f = f.replace('void main() {', `uniform sampler2D tGroundAO;\n${PBR_HEAD}\nvoid main() {`);
      f = f.replace('#include <map_fragment>', `pbrRelief();\n${chunkUV('map_fragment', 'vMapUv')}
        #ifdef PBR_MACRO
          { // broad weathering: the scan's own height channel re-read at building scale hides the tiling
            float mac = texture2D( roughnessMap, vPW.xz * .017 + vPW.y * vec2( .013, .021 ) ).b * .6 + texture2D( roughnessMap, vPW.zx * .0061 + vPW.y * .0047 ).b * .4;
            diffuseColor.rgb *= 1. + ( mac - .5 ) * PBR_MACRO; }
        #endif`);
      f = f.replace('#include <roughnessmap_fragment>', chunkUV('roughnessmap_fragment', 'vRoughnessMapUv'));
      f = f.replace('#include <normal_fragment_maps>', chunkUV('normal_fragment_maps', 'vNormalMapUv'));
      f = f.replace('#include <aomap_fragment>', chunkUV('aomap_fragment', 'vAoMapUv') + `
        #ifdef GROUND_AO
          { float g_ = texture2D( tGroundAO, ( vPW.xz - vec2( ${groundAO.box[0].toFixed(1)}, ${groundAO.box[1].toFixed(1)} ) ) / vec2( ${groundAO.box[2].toFixed(1)}, ${groundAO.box[3].toFixed(1)} ) ).r;
            g_ = mix( 1., .18 + .82 * g_, smoothstep( 1.2, .3, vPW.y ) );
            reflectedLight.indirectDiffuse *= g_; reflectedLight.indirectSpecular *= g_; reflectedLight.directDiffuse *= mix( 1., g_, .25 ); }
        #endif`);
      shader.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'pbr';
  }

  function dress(m, name, o, s) {
    const rep = [1 / s.metres[0], 1 / s.metres[1]];
    const bind = (slot, t) => { m[slot] = t; };
    s.tex.color.repeat.set(...rep); s.tex.normal.repeat.set(...rep); s.tex.orh.repeat.set(...rep);
    bind('map', s.tex.color); bind('normalMap', s.tex.normal); bind('roughnessMap', s.tex.orh); bind('aoMap', s.tex.orh);
    m.normalScale = new THREE.Vector2(o.relief ?? 1, o.relief ?? 1);
    m.aoMapIntensity = o.ao ?? 1; m.roughness = o.rough ?? 1; m.metalness = o.metal ?? 0;
    m.color.set(o.tint || '#ffffff'); m.color.r *= s.gain[0]; m.color.g *= s.gain[1]; m.color.b *= s.gain[2];   // palette match, see tools/campus/fetch_polyhaven.py
    if (m.userData.base) m.userData.base.copy(m.color);
    patch(m, o); m.needsUpdate = true;
  }
  function apply(only, repatch) {
    const seen = new Set();
    scene.traverse(n => { if (!n.material) return; for (const m of Array.isArray(n.material) ? n.material : [n.material]) {
      const name = m.userData.pbr; if (!name || seen.has(m) || (only && name !== only)) continue; seen.add(m);
      const s = sets.get(name); if (s && s.tex) { if (repatch && !used.get(m.userData.pbrKey).ground) continue; dress(m, name, used.get(m.userData.pbrKey), s); } } });
  }
  const loadOne = (url, srgb) => loader.loadAsync(url).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; });
  async function load(name, level) {
    const info = (await manifest)[name], s = sets.get(name); if (!info || s.busy || s.level >= level || !info.levels.includes(level)) return;
    s.busy = true;
    try {
      const [color, normal, orh] = await Promise.all(['color', 'normal', 'orh'].map(c => loadOne(`${DIR}${name}-${c}-${level}k.ktx2`, c === 'color')));
      const old = s.tex; s.metres = info.metres; s.gain = info.gain; s.tex = { color, normal, orh }; s.level = level;
      apply(name); if (old) for (const t of Object.values(old)) t.dispose();
      api.onLoad?.();
    } catch (e) { console.warn('PBR set unavailable, keeping the procedural fallback:', name, e.message || e); }
    s.busy = false;
  }
  let keyN = 0;
  const api = {
    // Tag a material; clones inherit the tag, and the maps arrive after the scene is built.
    use(m, name, o = {}) {
      const key = name + ':' + keyN++; m.userData.pbr = name; m.userData.pbrKey = key; used.set(key, o);
      if (!sets.has(name)) sets.set(name, { level: 0 }); return m;
    },
    start() { apply(); return Promise.all([...sets.keys()].map(n => load(n, 1))); },
    // 2K maps are only worth their memory once the camera is close enough to resolve them.
    async upgrade() { if (mobile) return; for (const n of sets.keys()) await load(n, 2); },
    tintOf: m => used.get(m.userData.pbrKey)?.tint || '#ffffff',          // palette tint, for the Cycles exporter
    ready: () => [...sets.values()].every(s => !s.busy),
  };
  return api;
}

/* ---------- interior mapping: every window looks into a lit, furnished room (no extra geometry) ---------- */
export const DAY = { value: 1 };
export function interiorGlass(m, { bay, gf, fh, inset, seed }) {
  m.onBeforeCompile = shader => {
    shader.uniforms.uDay = DAY; snowUniforms(shader);
    shader.uniforms.uRoom = { value: new THREE.Vector4(gf, fh, inset / 2, seed % 97) };
    shader.uniforms.uBay = { value: new THREE.Vector2(...bay) };          // room width on x-facing and z-facing walls
    worldVarying(shader);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec2 vGU; varying vec3 vGN;\nvoid main() { vGU = uv; vGN = normal;');
    let f = shader.fragmentShader;
    f = f.replace('void main() {', `varying vec2 vGU; varying vec3 vGN; uniform float uDay; uniform vec2 uBay; uniform vec4 uRoom;
      float h21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
      vec3 roomLook() {
        if ( abs( vGN.y ) > .5 ) return vec3( 0. );
        vec3 v = normalize( vPW - cameraPosition ), T = cross( vec3( 0., 1., 0. ), vGN );
        vec3 d = vec3( dot( v, T ), v.y, max( -dot( v, vGN ), .02 ) );
        float w = abs( vGN.x ) > .5 ? uBay.x : uBay.y, u = ( vGU.x + uRoom.z ) / w;
        float lev = vGU.y < uRoom.x ? 0. : 1. + floor( ( vGU.y - uRoom.x ) / uRoom.y );
        float y0 = lev < .5 ? 0. : uRoom.x + ( lev - 1. ) * uRoom.y, H = lev < .5 ? uRoom.x : uRoom.y;
        vec2 id = vec2( floor( u ) + floor( vGN.x + .5 ) * 17. + floor( vGN.z + .5 ) * 31., lev + uRoom.w );
        float r1 = h21( id ), r2 = h21( id + 7.7 ), D = 4.2 + 2.6 * r2;
        vec3 p = vec3( fract( u ) * w, vGU.y - y0, 0. );
        vec3 t = ( mix( vec3( 0. ), vec3( w, H, D ), step( 0., d ) ) - p ) / ( d + sign( d ) * 1e-4 );
        float k = min( t.x, min( t.y, t.z ) ); vec3 q = p + d * k;
        vec3 wall = mix( vec3( .78, .74, .67 ), mix( vec3( .52, .60, .60 ), vec3( .70, .50, .36 ), step( .5, r2 ) ), step( .62, r1 ) );
        vec3 c;
        if ( k == t.y ) {
          if ( d.y > 0. ) { c = vec3( .82 ); float s = step( abs( fract( q.z / 1.6 ) - .5 ), .07 ) * step( .15, q.x / w ) * step( q.x / w, .85 ); c += s * 1.6; }
          else c = mix( vec3( .30, .25, .20 ), vec3( .34, .35, .36 ), step( .5, r1 ) );
        } else if ( k == t.z ) {
          c = wall;
          float bx = fract( q.x / w * 6. ), by = fract( q.y / .42 );
          if ( r1 > .45 && q.y < 2.15 ) c = by < .12 ? vec3( .32, .24, .17 ) : .25 + .45 * vec3( h21( floor( vec2( q.x * 14., q.y / .42 ) ) ), h21( floor( vec2( q.x * 14., q.y / .42 ) ) + 3. ), h21( floor( vec2( q.x * 14., q.y / .42 ) ) + 9. ) );
          else if ( abs( q.x / w - .5 ) < .2 && abs( q.y - 1.55 ) < .5 ) c = mix( vec3( .90 ), vec3( .16, .27, .24 ), step( .3, r2 ) );
        } else c = wall * .86;
        // desks: a second, nearer card plane inside the room
        float zt = ( 1.7 + r1 - p.z ) / d.z; vec3 e = p + d * zt;
        if ( zt < k && e.y < .76 && e.y > 0. && abs( fract( e.x / 2.2 ) - .5 ) < .36 ) { c = e.y > .70 ? vec3( .55, .42, .28 ) : vec3( .12 ); q = e; }
        else if ( zt < k && e.y < 1.18 && e.y > .82 && abs( fract( e.x / 2.2 + .1 ) - .5 ) < .11 ) { c = vec3( .05, .06, .07 ); q = e; }
        float ao = smoothstep( 0., .5, min( q.x, w - q.x ) + .15 ) * smoothstep( 0., .5, q.y + .2 );
        c *= ( .35 + .65 * exp( -q.z * .32 ) ) * ( .6 + .4 * ao );
        if ( r2 < .34 ) { float drop = H * ( .92 - .5 * r1 ); if ( p.y > drop ) c = vec3( .74, .71, .64 ) * ( .82 + .18 * step( .3, fract( p.y * 9. ) ) ); }
        return c;
      }
      void main() {`);
    f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 room = roomLook(); float nv = saturate( dot( normalize( vViewPosition ), normal ) );
        totalEmissiveRadiance = totalEmissiveRadiance * ( .2 + 1.35 * room ) + room * uDay * .27 * ( .25 + .75 * nv ); }`);
    shader.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'room';
  return m;
}
