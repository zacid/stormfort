import * as T from 'three';
import { time } from './toon.js';
import { SIZE, height } from './land.js';
export const SUN = new T.Vector3(.52, .115, -.85).normalize();           // where the sun is painted
export const NOISE = `
  float h2(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*n2(p); p=p*2.03+vec2(3.1,1.7); a*=.5; } return s; }`;
const SKYCOL = `
  vec3 skyBase(vec3 d){
    float h = clamp(d.y, 0., 1.); float s = max(dot(normalize(vec3(d.x,0.,d.z)), normalize(vec3(sun.x,0.,sun.z))), 0.);
    vec3 low = mix(vec3(.80,.20,.22), vec3(1.,.56,.13), pow(s, 3.));
    vec3 mid = mix(vec3(.36,.09,.30), vec3(.86,.20,.20), pow(s, 2.));
    vec3 c = mix(low, mid, smoothstep(.02,.30,h)); return mix(c, vec3(.11,.045,.24), smoothstep(.22,.75,h));
  }`;
export function makeSky(scene) {
  const mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, uTime: time },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position, 1.); gl_Position.z = gl_Position.w*.99999; }',
    fragmentShader: `uniform vec3 sun; uniform float uTime; varying vec3 d; ${NOISE} ${SKYCOL}
      vec2 cloud(float az, float y, vec2 toSun){ vec2 p = vec2(az*2.6, y*6.5) + vec2(uTime*.006, 0.), w = vec2(fbm(p*1.3), fbm(p*1.3+7.)); float f = fbm(p + w*1.5); return vec2(f, f - fbm(p + w*1.5 + toSun*.16)); }
      void main(){
        vec3 n = normalize(d); vec3 c = skyBase(n); float az = atan(n.x, -n.z), sd = dot(n, sun);
        // sun: a hard disc in two soft-stepped halos
        c = mix(c, vec3(1.,.62,.20), .55*smoothstep(.965,.968,sd)); c = mix(c, vec3(1.,.74,.32), .6*smoothstep(.985,.9865,sd));
        c = mix(c, vec3(1.,.93,.66)*1.25, smoothstep(.9950,.9954,sd));
        // painted clouds: one noise field cut into four flat tones, lit from the sun's side
        vec2 toSun = normalize(vec2(sin(atan(sun.x,-sun.z)-az)*2.6, (sun.y-n.y)*3.) + 1e-4), fl = cloud(az, n.y, toSun);
        if (abs(az) > 2.4) fl = mix(fl, cloud(az - sign(az)*6.283185, n.y, toSun), .5*smoothstep(2.4, 3.14159, abs(az)));   // behind the player the two ends run into each other
        float f = fl.x, lit = fl.y;
        float cover = f - mix(.50, .60, smoothstep(.05,.0,abs(n.y-.12))) + smoothstep(.0,.35,n.y)*.05 - smoothstep(.45,.8,n.y)*.3;
        cover *= smoothstep(-.01,.05,n.y); float near = smoothstep(.2,.98,sd);
        vec3 dark = mix(vec3(.22,.06,.27), vec3(.62,.13,.18), near), body = mix(vec3(.55,.13,.27), vec3(.95,.30,.14), near), hot = mix(vec3(.90,.30,.26), vec3(1.,.68,.26), near);
        vec3 k = dark; k = mix(k, body, smoothstep(-.012,-.006,lit)); k = mix(k, hot, smoothstep(.035,.042,lit));
        c = mix(c, k, smoothstep(.0,.008,cover)*(1.-.75*smoothstep(.985,.9955,sd)));
        gl_FragColor = vec4(c, 0.);
      }` });
  const m = new T.Mesh(new T.SphereGeometry(10, 48, 24), mat); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);          // last of the solid things: only where nothing hides it
}
// the storm: a wall of flat-toned churning cloud standing on the sea, with lightning
export function makeStorm(scene) {
  const g = new T.CylinderGeometry(560, 520, 330, 90, 1, true, Math.PI * .86, Math.PI * .50); // arc on the left, ahead
  const mat = new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { uTime: time, flash: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float uTime, flash; ${NOISE}
      void main(){
        vec2 p = vec2(u.x*7.5, u.y*1.9); vec2 w = vec2(fbm(p*.8+vec2(uTime*.03,0.)), fbm(p*.8+vec2(4.,-uTime*.05)));
        float f = fbm(p*vec2(1.,.7) + w*2.2 + vec2(uTime*.05, -uTime*.06));
        float lit = f - fbm(p*vec2(1.,.7) + w*2.2 + vec2(uTime*.05+.16, -uTime*.06+.10));
        float top = .80 + .22*(fbm(vec2(u.x*16.+uTime*.02, 2.))-.5) + .10*(f-.5); float a = 1. - smoothstep(top-.012, top, u.y);
        float ends = smoothstep(0.,.02,u.x-.10*fbm(vec2(u.y*7.,1.+uTime*.03))) * smoothstep(0.,.02,1.-u.x-.12*fbm(vec2(u.y*7.,5.+uTime*.03)));
        vec3 c = vec3(.085,.030,.20); c = mix(c, vec3(.17,.055,.36), smoothstep(-.02,-.012,lit)); c = mix(c, vec3(.26,.095,.47), smoothstep(.045,.053,lit)); c = mix(c, vec3(.44,.18,.62), smoothstep(.115,.123,lit));
        c = mix(c, vec3(.13,.05,.28), .38); c = mix(c, vec3(.50,.15,.38), .62*(1.-smoothstep(.02,.30,u.y)));
        // three jagged bolts
        for(int i=0;i<3;i++){ float s=float(i), t=floor(uTime*.7+s*.37), on=step(.80,h2(vec2(t,s+3.)))*step(fract(uTime*.7+s*.37),.22);
          float x=.15+.7*h2(vec2(s,t)); x += (n2(vec2(u.y*18.,t+s))-.5)*.022 + (n2(vec2(u.y*60.,t))-.5)*.006;
          float b = 1.-smoothstep(.0006,.0014,abs(u.x-x)); c = mix(c, vec3(1.5,1.2,1.7), b*on*step(u.y,.72)); c += vec3(.22,.12,.32)*on*(1.-smoothstep(0.,.09,abs(u.x-x))); }
        c += flash*vec3(.2,.1,.3); gl_FragColor = vec4(c, a*ends);
      }` });
  const m = new T.Mesh(g, mat); m.position.y = 150; m.renderOrder = -8; m.frustumCulled = false; scene.add(m); return m;
}
export function makeSea(scene, quality) {
  const N = 256, data = new Uint8Array(N * N);             // sea-bed depth, for shallows and foam
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) data[j * N + i] = Math.max(0, Math.min(255, (height((i + .5) / N * SIZE - SIZE / 2, (j + .5) / N * SIZE - SIZE / 2) + 6) / 8 * 255));
  const bed = new T.DataTexture(data, N, N, T.RedFormat); bed.minFilter = bed.magFilter = T.LinearFilter; bed.needsUpdate = true;
  const stones = Array.from({ length: 12 }, () => new T.Vector3(0, 0, 0));
  const mat = new T.ShaderMaterial({ uniforms: { uTime: time, bed: { value: bed }, sun: { value: SUN }, stones: { value: stones } },
    vertexShader: `uniform float uTime; varying vec3 w; varying float crest;
      void main(){ vec4 p = modelMatrix*vec4(position,1.); float far = 1.-smoothstep(90.,260.,length(p.xz-cameraPosition.xz));
        float y = sin(p.x*.21+uTime*.9)*.16 + sin(p.z*.17-p.x*.09+uTime*.7)*.18 + sin(p.x*.5+p.z*.42+uTime*1.5)*.05; p.y += y*far; crest = y; w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `uniform float uTime; uniform sampler2D bed; uniform vec3 sun; uniform vec3 stones[12]; varying vec3 w; varying float crest; ${NOISE} ${SKYCOL}
      vec2 cell(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9., b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float r=h2(i+g); vec2 o=vec2(r, h2(i+g+17.)); o=.5+.42*sin(uTime*.7+6.28*o); float d=length(g+o-f); if(d<a){b=a;a=d;} else if(d<b) b=d; } return vec2(a,b); }
      void main(){
        vec2 uv = w.xz/${SIZE.toFixed(1)}+.5; vec2 inb = step(vec2(0.),uv)*step(uv,vec2(1.));
        float bedH = mix(-6., texture2D(bed, uv).r*8.-6., inb.x*inb.y); float depth = -bedH;
        vec3 V = normalize(cameraPosition-w); float dist = length(cameraPosition-w);
        float wob = fbm(w.xz*.10+vec2(uTime*.05,-uTime*.03));
        float dd = depth + (wob-.5)*1.6;
        vec3 c = vec3(.012,.115,.165); c = mix(c, vec3(.012,.215,.255), 1.-smoothstep(3.6,3.75,dd)); c = mix(c, vec3(.02,.38,.38), 1.-smoothstep(1.9,2.,dd)); c = mix(c, vec3(.12,.62,.54), 1.-smoothstep(.75,.82,dd));
        // big flat patches of reflected sky, broken up by the swell
        vec2 s = w.xz*vec2(.055,.030) + vec2(fbm(w.xz*.09+uTime*.06), fbm(w.xz*.09-uTime*.05))*1.2; float patch_ = fbm(s*2.+uTime*.02);
        float fres = pow(1.-max(V.y,0.),3.); vec3 R = reflect(-V, normalize(vec3((wob-.5)*.35,1.,(patch_-.5)*.35))); vec3 sk = skyBase(R);
        c = mix(c, sk*vec3(.62,.50,.72), fres*.55*smoothstep(.50,.515,patch_)); c = mix(c, sk*vec3(.9,.7,.8), fres*.42*smoothstep(.60,.612,patch_));
        // sun road: stepped flakes that thin out away from the line to the sun
        vec2 td = normalize(w.xz-cameraPosition.xz), ts = normalize(sun.xz); float along = dot(td,ts); vec2 rp = w.xz*mix(vec2(1.5,.8), vec2(.55,.24), smoothstep(10.,70.,dist)*(1.-.55*smoothstep(.10,.42,V.y)));
        float flake = n2(rp*1.6+vec2(uTime*.5,uTime*.3))*n2(rp*.7-vec2(uTime*.2,0.))*2.; float road = smoothstep(.955,.9995,along)*smoothstep(8.,45.,dist)*smoothstep(1.,3.,depth); float steep = smoothstep(.10,.42,V.y); road *= 1. - steep*.62;      // seen from the air the glitter is finer and rarer
        c = mix(c, vec3(1.,.55,.18), .85*smoothstep(.0,.04, flake - mix(1.5,.42,road))); c = mix(c, vec3(1.25,.95,.55), smoothstep(.0,.04, flake - mix(1.9,.72,road)));
        // drifting foam lace, near only
        if (dist < 75. && depth > .6) { float m = smoothstep(.52,.60, fbm(w.xz*.05+uTime*.015+9.)); if (m > 0.) { vec2 ce = cell(w.xz*.36+vec2(wob*2.,-wob)); float lace = 1.-smoothstep(.03,.05, ce.y-ce.x);
        c = mix(c, vec3(.45,.86,.80), lace*m*.75*(1.-smoothstep(25.,75.,dist))*smoothstep(.6,2.,depth)); } }
        // shore: three bands of foam rolling in, and a solid lip
        float ph = depth*1.55 + uTime*.55 + wob*2.2; float band = depth > 1.9 ? 0. : smoothstep(.70,.74,fract(ph)) * (1.-smoothstep(1.3,1.9,depth)); band *= step(.33, n2(w.xz*.9+uTime*.2)+.25*(1.-depth));
        float lip = 1.-smoothstep(.16,.20, depth + (n2(w.xz*1.3+uTime*.3)-.5)*.22 - sin(uTime*.8+w.z*.2)*.06);
        for(int i=0;i<12;i++){ float q=length(w.xz-stones[i].xy)-stones[i].z; if (q > 3.5) continue; float r=q+(n2(w.xz*1.1+uTime*.4)-.5)*1.1; lip=max(lip, 1.-smoothstep(.45,.55,r)); band=max(band, step(abs(r-1.5-.3*sin(uTime*.9+float(i))),.13)); }
        c = mix(c, vec3(.80,.96,.92), max(band*.85, lip));
        c = mix(c, vec3(1.,.62,.45)*c + vec3(.05,.02,.02), .25);
        vec3 fogc = skyBase(vec3(td.x,.0,td.y)); c = mix(c, fogc*vec3(.82,.70,.85), smoothstep(120.,900.,dist)*.85);
        gl_FragColor = vec4(c, 0.);
      }` });
  const seg = quality === 'low' ? 120 : 220, g = new T.PlaneGeometry(1, 1, seg, seg); g.rotateX(-Math.PI / 2);
  const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const f = v => Math.sign(v) * (Math.pow(Math.abs(v) * 2, 2.6) * 900); a.setX(i, f(a.getX(i))); a.setZ(i, f(a.getZ(i))); }
  const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
  return { mesh: m, stones, follow(cam) { m.position.set(Math.round(cam.x / 4) * 4, 0, Math.round(cam.z / 4) * 4); } };
}
