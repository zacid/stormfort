// The house style: stepped light, violet shadows, and a mask in the alpha channel that tells the
// ink pass (ink.js) what to outline. 1 = all edges, 0.5 = silhouette only, 0 = nothing.
import * as T from 'three';
const steps = new T.DataTexture(new Uint8Array([70, 70, 120, 215, 255, 255]), 6, 1, T.RedFormat);
steps.minFilter = steps.magFilter = T.NearestFilter; steps.needsUpdate = true;
export const time = { value: 0 };
export function toon(opts = {}) {
  const { ink = 1, sway = 0, fade = 0, blur = 0, rim = 0, fill = 0, ...rest } = opts;
  const m = new T.MeshToonMaterial({ gradientMap: steps, ...rest });
  m.onBeforeCompile = s => {
    // numbers go in as uniforms, so that all things of one kind share one compiled shader
    s.uniforms.uTime = time; s.uniforms.uSway = { value: sway }; s.uniforms.uFade = { value: fade }; s.uniforms.uInk = { value: ink }; s.uniforms.uFill = { value: fill };
    if (sway) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway; uniform float uTime, uSway, uFade;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 wp = instanceMatrix[3].xyz;
        #else
          vec3 wp = vec3(0.);
        #endif
        float gust = sin(uTime*1.3 + wp.x*.22 + wp.z*.17) * .6 + sin(uTime*3.1 + wp.x*.9 + position.x*1.7) * .4;
        transformed.x += (gust*.5 - .55) * sway * uSway; transformed.y -= abs(gust) * sway * uSway * .35;
        transformed.z += cos(uTime*1.7 + wp.z*.5 + position.z) * sway * uSway * .3;
        ${fade ? `float away = distance(wp, cameraPosition); transformed *= (1. - smoothstep(uFade * .7, uFade, away)) * smoothstep(.7, 1.9, away);          // also gone right before the eye` : ''}`);
    }
    // a blurred look-up turns the packs' painted-metal detail into broad flat patches of colour
    if (blur) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      vec4 tx = texture2D(map, vMapUv, ${blur.toFixed(1)}); float g = dot(tx.rgb, vec3(.3,.59,.11));
      tx.rgb = max(vec3(0.), mix(vec3(g), tx.rgb, 1.35)); tx.rgb = pow(tx.rgb, vec3(.72)) * 1.25; diffuseColor *= tx;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uInk, uFill;').replace('#include <opaque_fragment>', `
      outgoingLight += diffuseColor.rgb * uFill;
      ${rim ? `float rr = 1. - max(dot(normalize(vViewPosition), normal), 0.); outgoingLight += step(.68, rr) * (diffuseColor.rgb * 1.5 + vec3(.10,.04,.02)) * ${rim.toFixed(2)};` : ''}
      #include <opaque_fragment>
      gl_FragColor.a = uInk;`);
  };
  m.customProgramCacheKey = () => ['toon', !!sway, !!fade, blur, rim].join();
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

// Characters, fourth style: sculpted. Real forms under soft light with a warm turn into the shade, a little shine where the
// stuff calls for it (the 'gloss' of each corner), a bright edge against the sky, and a thin outline to sit in the inked island.
const soft = (() => { const n = 64, d = new Uint8Array(n); for (let i = 0; i < n; i++) { const v = i / (n - 1), a = Math.max(0, Math.min(1, (v - .40) / .34)); d[i] = 74 + (a * a * (3 - 2 * a)) * 181; } const t = new T.DataTexture(d, n, 1, T.RedFormat); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
// Eyes drawn by formula on the resting face, so they stay sharp at any distance, and can look about and blink.
// at: middles of his right and left eye; size: half width, height above, height below; state: gaze x, gaze y, how shut
const eyesInto = (s, e) => {
  Object.assign(s.uniforms, { uEyeAt: { value: e.at }, uEyeSize: { value: e.size }, uIris: { value: e.iris }, uLid: { value: e.skin }, uEye: { value: e.state }, uEyeFront: { value: e.front } });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vRest; uniform vec2 uEyeAt[2]; uniform vec3 uEyeSize, uIris, uLid, uEye; uniform float uEyeFront;
    float edge(float d, float w) { return clamp(.5 - d / max(w, 1e-6), 0., 1.); }
    void eyesOn(inout vec3 c) {
      if (vRest.z < uEyeFront || abs(vRest.y - uEyeAt[0].y) > .05) return;
      float k = vRest.x < (uEyeAt[0].x + uEyeAt[1].x) * .5 ? 0. : 1.; vec2 at = k < .5 ? uEyeAt[0] : uEyeAt[1]; float out_ = k < .5 ? -1. : 1.;
      vec2 p = vRest.xy - at, q = vec2(p.x * out_, p.y - p.x * out_ * .10); float w = max(length(fwidth(p)) * .8, .0004), W = uEyeSize.x;
      c = mix(c, uLid, 1. - smoothstep(.80, 1.12, length(q / vec2(W * 1.32, W * 1.02))));
      float a = max(0., 1. - q.x * q.x / (W * W)), hi = uEyeSize.y * pow(a, .62), lo = -uEyeSize.z * pow(a, .80), top = mix(hi, lo + .0006, uEye.z);
      float in_ = edge(q.y - top, w) * edge(lo - q.y, w) * edge(abs(q.x) - W, w);
      vec3 ball = mix(vec3(.93, .92, .90), vec3(.52, .50, .60), smoothstep(.0085, .0, top - q.y) * .85);
      vec2 g = p - uEye.xy - vec2(0., .0008); float r = length(g), R = uEyeSize.y * .86;
      vec3 iris = mix(uIris * 1.75, uIris * .55, smoothstep(-R * .7, R * .8, g.y)); iris = mix(iris, uIris * .20, smoothstep(R * .74, R * .98, r));
      ball = mix(ball, iris, edge(r - R, w)); ball = mix(ball, vec3(.012, .010, .018), edge(r - R * .50, w));
      ball = mix(ball, vec3(1.5), edge(length(g - vec2(-R * .34, R * .40)) - R * .24, w)); ball = mix(ball, vec3(1.), edge(length(g - vec2(R * .36, -R * .42)) - R * .11, w) * .6);
      c = mix(c, ball, in_);
      float th = .0021 + .0016 * smoothstep(-W, W, q.x), lash = edge(abs(q.y - top - th * .4) - th * .62, w) * edge(abs(q.x) - W * 1.03, w);
      float wing = edge(length((q - vec2(W * 1.02, .0014)) * vec2(.55, 1.)) - .0019, w), under = edge(abs(q.y - lo) - .0006, w) * edge(abs(q.x) - W, w) * .55, fold = edge(abs(q.y - hi - .0046) - .0006, w) * edge(abs(q.x) - W * .80, w) * .40 * (1. - uEye.z);
      c = mix(c, uLid * vec3(.45, .28, .26), max(under, fold)); c = mix(c, vec3(.035, .016, .020), max(lash, wing));
    }`); };
export function sculpted(opts = {}) {
  const { ink = .5, dye = null, eyes = null, ...rest } = opts, m = new T.MeshToonMaterial({ gradientMap: soft, vertexColors: !dye, side: T.DoubleSide, ...rest });
  m.onBeforeCompile = s => {
    // a painted figure: jacket, scarf, trousers and hair (told apart by a map) take the colours of the outfit and keep their painted folds
    if (dye) { s.uniforms.uMask = { value: dye.mask }; s.uniforms.uDye = { value: dye.colors }; s.uniforms.uBase = { value: dye.base };
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMask; uniform vec3 uDye[4]; uniform vec4 uBase;').replace('#include <map_fragment>', `
        vec4 tx = texture2D(map, vMapUv); vec3 mk = texture2D(uMask, vMapUv).rgb; float hair = min(mk.r, mk.b), lum = dot(tx.rgb, vec3(.2126, .7152, .0722)); mk.r -= hair; mk.b -= hair;
        vec4 q = clamp(pow(lum / uBase, vec4(.70)), .22, 1.6); tx.rgb = pow(tx.rgb, vec3(.90)) * vec3(1.10, 1.02, .94);
        tx.rgb = mix(tx.rgb, uDye[0] * q.x, mk.r); tx.rgb = mix(tx.rgb, uDye[1] * q.y, mk.g); tx.rgb = mix(tx.rgb, uDye[2] * q.z, mk.b); tx.rgb = mix(tx.rgb, uDye[3] * q.w, hair); ${eyes ? 'eyesOn(tx.rgb);' : ''} diffuseColor.rgb *= tx.rgb;`); }
    if (eyes) eyesInto(s, eyes);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float gloss; varying float vGloss;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGloss = gloss;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGloss;').replace('#include <opaque_fragment>', `
      vec3 vN = normalize(normal), vV = normalize(vViewPosition); float up = dot(vN, normalize((viewMatrix * vec4(0.,1.,0.,0.)).xyz)), fr = 1. - max(dot(vN, vV), 0.);
      #if NUM_DIR_LIGHTS > 0
        vec3 dl = directionalLights[0].direction; float nl = dot(vN, dl), sp = max(dot(vN, normalize(dl + vV)), 0.);
        outgoingLight += diffuseColor.rgb * vec3(.42, .05, .02) * exp(-pow((nl - .02) / .20, 2.)) * step(vGloss, .3) * .55;      // light bleeding round the edge
        outgoingLight += directionalLights[0].color * (pow(sp, mix(14., 60., vGloss)) * vGloss * .30) * smoothstep(-.05, .15, nl) * (diffuseColor.rgb * .6 + .4);
      #endif
      outgoingLight += diffuseColor.rgb * (.20 + .08 * up);
      outgoingLight += smoothstep(.52, .86, fr) * smoothstep(-.45, .5, up) * (diffuseColor.rgb * .9 + vec3(.08, .04, .04)) * .38;
      #include <opaque_fragment>
      gl_FragColor.a = ${ink.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => 'sculpted' + ink + !!dye + !!eyes; return m;
}
