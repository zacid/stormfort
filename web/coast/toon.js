// The house style: stepped light, violet shadows, and a mask in the alpha channel that tells the
// ink pass (ink.js) what to outline. 1 = all edges, 0.5 = silhouette only, 0 = nothing.
import * as T from 'three';
const steps = new T.DataTexture(new Uint8Array([70, 70, 120, 215, 255, 255]), 6, 1, T.RedFormat);
steps.minFilter = steps.magFilter = T.NearestFilter; steps.needsUpdate = true;
export const time = { value: 0 };
export function toon(opts = {}) {
  const { ink = 1, sway = 0, blur = 0, rim = 0, fill = 0, ...rest } = opts;
  const m = new T.MeshToonMaterial({ gradientMap: steps, ...rest });
  m.onBeforeCompile = s => {
    s.uniforms.uTime = time;
    if (sway) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway; uniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 wp = instanceMatrix[3].xyz;
        #else
          vec3 wp = vec3(0.);
        #endif
        float gust = sin(uTime*1.3 + wp.x*.22 + wp.z*.17) * .6 + sin(uTime*3.1 + wp.x*.9 + position.x*1.7) * .4;
        transformed.x += (gust*.5 - .55) * sway * ${sway.toFixed(3)}; transformed.y -= abs(gust) * sway * ${(sway * .35).toFixed(3)};
        transformed.z += cos(uTime*1.7 + wp.z*.5 + position.z) * sway * ${(sway * .3).toFixed(3)};`);
    }
    // a blurred look-up turns the packs' painted-metal detail into broad flat patches of colour
    if (blur) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      vec4 tx = texture2D(map, vMapUv, ${blur.toFixed(1)}); float g = dot(tx.rgb, vec3(.3,.59,.11));
      tx.rgb = max(vec3(0.), mix(vec3(g), tx.rgb, 1.35)); tx.rgb = pow(tx.rgb, vec3(.72)) * 1.25; diffuseColor *= tx;`);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight += diffuseColor.rgb * ${fill.toFixed(2)};
      ${rim ? `float rr = 1. - max(dot(normalize(vViewPosition), normal), 0.); outgoingLight += step(.68, rr) * (diffuseColor.rgb * 1.5 + vec3(.10,.04,.02)) * ${rim.toFixed(2)};` : ''}
      #include <opaque_fragment>
      gl_FragColor.a = ${ink.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => [ink, sway, blur, rim, fill].join();
  return m;
}

// The characters' own look: soft light over painted colour, a warm edge where the sky catches them, no ink.
export function painted(opts = {}) {
  const { rough = .72, edge = .55, ink = .08, ...rest } = opts, m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: rough, metalness: 0, ...rest });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 vN = normalize(normal), vV = normalize(vViewPosition); float up = dot(vN, normalize((viewMatrix * vec4(0.,1.,0.,0.)).xyz)), fr = pow(1. - max(dot(vN, vV), 0.), 3.);
      outgoingLight += diffuseColor.rgb * (.30 + .10 * up) + fr * smoothstep(-.35, .6, up) * (diffuseColor.rgb * .7 + .12) * vec3(1., .80, .62) * ${edge.toFixed(2)};
      #include <opaque_fragment>
      gl_FragColor.a = ${ink.toFixed(2)};`); };
  m.customProgramCacheKey = () => ['painted', edge, ink].join(); return m;
}

// Characters, third style: drawn. One flat colour, one crisp step into a tinted shade, inked like the island.
const two = new T.DataTexture(new Uint8Array([92, 92, 92, 255, 255, 255]), 6, 1, T.RedFormat); two.minFilter = two.magFilter = T.NearestFilter; two.needsUpdate = true;
export function drawn(opts = {}) { const m = toon({ vertexColors: true, side: T.DoubleSide, fill: .24, rim: .16, ...opts }); m.gradientMap = two; return m; }
