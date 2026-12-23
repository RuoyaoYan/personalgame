// Snow cover for every lit surface, without extra geometry or a second set of materials.
// A height map of the campus seen from above tells which surfaces lie open to the sky, so arcades, porches and
// market stalls stay clear. The same chunk adds one warm "market glow" light that costs no shader recompile.
import * as THREE from 'three';

export const SNOW = { k: { value: 0 }, map: { value: null }, glow: { value: new THREE.Vector4(0, 6, 0, 0) } };
export const SNOW_BOX = [-170, -223, 340, 446], TOP = 150, SPAN = 160;
export const snowUniforms = s => { s.uniforms.uSnow = SNOW.k; s.uniforms.tSnowH = SNOW.map; s.uniforms.uGlow = SNOW.glow; };
// Materials without their own shader patch pick the uniforms up here; the patched ones call snowUniforms themselves.
THREE.Material.prototype.onBeforeCompile = function (s) { snowUniforms(s); };

const f1 = v => v.toFixed(1), BOX = `( w.xz - vec2( ${f1(SNOW_BOX[0])}, ${f1(SNOW_BOX[1])} ) ) / vec2( ${f1(SNOW_BOX[2])}, ${f1(SNOW_BOX[3])} )`;
export const SNOW_SKY = `
uniform sampler2D tSnowH;
float snowTop( vec3 w ) { vec2 u = ${BOX}; if ( u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. ) return -9.; return ${f1(TOP)} - texture2D( tSnowH, vec2( u.x, 1. - u.y ) ).r * ${f1(SPAN)}; }`;
THREE.ShaderChunk.lights_physical_pars_fragment = `
uniform float uSnow; uniform vec4 uGlow;${SNOW_SKY}
float snH( vec2 p ) { p = fract( p * vec2( 123.34, 345.45 ) ); p += dot( p, p + 34.345 ); return fract( p.x * p.y ); }
float snN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3. - 2. * f ); return mix( mix( snH( i ), snH( i + vec2( 1., 0. ) ), f.x ), mix( snH( i + vec2( 0., 1. ) ), snH( i + 1. ), f.x ), f.y ); }
float snowOpen( vec3 w ) { float s = 0.; for ( int i = 0; i < 4; i ++ ) { vec2 o = vec2( i < 2 ? -.17 : .17, i == 0 || i == 2 ? -.17 : .17 ); s += smoothstep( -.75, -.4, w.y - snowTop( w + vec3( o.x, 0., o.y ) ) ); } return s * .25; }
#ifndef SNOW_K
  #define SNOW_K 1.
#endif
` + THREE.ShaderChunk.lights_physical_pars_fragment;
THREE.ShaderChunk.lights_physical_fragment = `
if ( uSnow > 0. || uGlow.w > 0. ) {
  vec3 snW = cameraPosition - vViewPosition * mat3( viewMatrix ), snG = nonPerturbedNormal * mat3( viewMatrix );
  #ifndef NO_SNOW
  #ifdef SNOW_UP   // needle cards carry bent normals; snow lies on every bough
    snG.y = SNOW_UP;
  #endif
  if ( uSnow > 0. && snG.y > .12 ) {
    vec2 snP = snW.xz;
    #ifdef SNOW_UP
      snP = snP * 1.6 + snW.y * vec2( 1.9, -1.4 );
    #endif
    float snA = snN( snP * .55 ), snB = snN( snP * 3.1 + 7. ), snD = length( vViewPosition );
    float up = snG.y + ( snA - .5 ) * .22 + ( snB - .5 ) * .16;
    float cov = smoothstep( .3, .62, up ) * snowOpen( snW );
    // trodden paths: snow stays in patches and thins out where people walk
    cov *= mix( smoothstep( .36, .62, snA * .55 + snB * .3 + .15 + ( SNOW_K - .5 ) * .5 ) * .85 + .1, 1., step( .99, SNOW_K ) );
    cov *= smoothstep( 0., 1., uSnow * 1.6 - .6 * snB );
    if ( cov > .003 ) {
      float dune = snN( snW.xz * .21 + 3. ) * .6 + snA * .4, near = 1. - smoothstep( 6., 30., snD );
      vec3 grain = vec3( snN( snW.xz * 9. ) - .5, 0., snN( snW.xz * 9. + 31. ) - .5 ) * .3 * near;
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .74, .79, .86 ) * ( .88 + .16 * dune ), cov );
      roughnessFactor = mix( roughnessFactor, .82 - .4 * near * step( .985, snH( floor( snW.xz * 90. ) ) ), cov );
      metalnessFactor *= 1. - cov; totalEmissiveRadiance *= 1. - cov;
      normal = normalize( mix( normal, normalize( nonPerturbedNormal + ( viewMatrix * vec4( grain, 0. ) ).xyz ), cov * .85 ) );
    }
  }
  #endif
  if ( uGlow.w > 0. ) { vec3 gl = uGlow.xyz - snW; float d2 = dot( gl, gl );
    if ( d2 < 2500. ) totalEmissiveRadiance += diffuseColor.rgb * vec3( 1., .62, .3 ) * uGlow.w * ( .45 + .55 * max( 0., dot( snG, gl ) / sqrt( d2 ) ) ) * pow( max( 0., 1. - d2 / 2500. ), 2. ) / ( 1. + d2 * .006 ); }
}
` + THREE.ShaderChunk.lights_physical_fragment;

// Depth of the campus from above. `hide` = objects that move or let snow through.
export function bakeSkyMap(renderer, scene, hide, mobile) {
  const w = mobile ? 1024 : 2048, h = Math.round(w * SNOW_BOX[3] / SNOW_BOX[2]), rt = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
  const [x, z, sx, sz] = SNOW_BOX, cam = new THREE.OrthographicCamera(-sx / 2, sx / 2, sz / 2, -sz / 2, 0, SPAN);
  cam.position.set(x + sx / 2, TOP, z + sz / 2); cam.up.set(0, 0, -1); cam.lookAt(x + sx / 2, 0, z + sz / 2); cam.updateMatrixWorld();
  const off = []; scene.traverse(o => { if (o.visible && hide(o)) { o.visible = false; off.push(o); } });
  const om = scene.overrideMaterial, su = renderer.shadowMap.needsUpdate, bg = scene.background; scene.background = null; renderer.shadowMap.needsUpdate = false;
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
  scene.overrideMaterial.dispose(); scene.overrideMaterial = om; scene.background = bg; renderer.shadowMap.needsUpdate = su; for (const o of off) o.visible = true;
  SNOW.map.value = rt.depthTexture;
}

// Falling flakes: a box of points that wraps around the camera, animated on the GPU, hidden under roofs.
export function snowfall(scene, time, n) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: time, uSnow: SNOW.k, tSnowH: SNOW.map, uPx: { value: 1 }, uLum: { value: 1 } },
    vertexShader: `uniform float uT, uSnow, uPx; varying float vA; ${SNOW_SKY}
      void main() { vec3 B = vec3( 46., 26., 46. ), s = position; float f = fract( s.x * 91.7 + s.z * 37.1 );
        vec3 w = s * B + vec3( uT * ( .5 + .5 * f ) + sin( uT * .8 + s.y * 40. ) * .5, -uT * ( 1.1 + .9 * f ), uT * .25 + cos( uT * .7 + s.x * 40. ) * .5 );
        w = cameraPosition + mod( w - cameraPosition, B ) - B * .5; vec4 v = viewMatrix * vec4( w, 1. );
        vA = uSnow * smoothstep( 23., 15., length( w.xz - cameraPosition.xz ) ) * smoothstep( .4, 1.6, -v.z ) * step( snowTop( w ), w.y + .1 ) * step( f, uSnow );
        gl_Position = projectionMatrix * v; gl_PointSize = clamp( uPx * ( .03 + .04 * fract( f * 7.3 ) ) / max( .3, -v.z ), 1.2, 26. ); }`,
    fragmentShader: `uniform float uLum; varying float vA; void main() { float d = length( gl_PointCoord - .5 ); float a = smoothstep( .5, .12, d ) * vA * .95; if ( a < .01 ) discard; gl_FragColor = vec4( vec3( uLum ), a );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 5; scene.add(o); return o;
}
