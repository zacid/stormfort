// Final pass: ink lines found from the depth buffer, then colour grade. 1/z is linear across a flat
// surface on screen, so its second difference is zero on flats and jumps at creases and silhouettes.
import * as T from 'three';
export function makeInk(renderer, samples) {
  const size = renderer.getDrawingBufferSize(new T.Vector2());
  const rt = new T.WebGLRenderTarget(size.x, size.y, { type: T.HalfFloatType, samples, depthTexture: new T.DepthTexture(size.x, size.y, T.UnsignedIntType) });
  const mat = new T.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { tC: { value: rt.texture }, tD: { value: rt.depthTexture }, px: { value: new T.Vector2() }, nf: { value: new T.Vector2() }, ang: { value: 0 }, wide: { value: 1 }, hurt: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tC, tD; uniform vec2 px, nf; uniform float ang, wide, hurt; varying vec2 v;
      float iz(vec2 o){ float d = texture2D(tD, v + o*px*wide).r; return (nf.y - (nf.y-nf.x)*d) / (nf.x*nf.y); }
      void main(){
        vec4 c = texture2D(tC, v); float i = iz(vec2(0.)), z = 1./i;
        float a = 2.*i - iz(vec2(1,0)) - iz(vec2(-1,0)), b = 2.*i - iz(vec2(0,1)) - iz(vec2(0,-1));
        float e = max(a, b) / (i * ang * wide);                    // size of the bend, whatever the distance
        float sil = smoothstep(14., 26., e) * smoothstep(.25, .45, c.a);
        float crease = smoothstep(.55, 1.1, max(e, -min(a,b)/(i*ang*wide)*.7)) * smoothstep(.75, .95, c.a) * (1. - smoothstep(14., 46., z));
        float own = 0.; vec2 o; for (int n = 0; n < 4; n++) { o = n == 0 ? vec2(1,0) : n == 1 ? vec2(-1,0) : n == 2 ? vec2(0,1) : vec2(0,-1); if (abs(texture2D(tC, v + o*px*wide).a - .08) < .03 && iz(o) > i*.97) own = 1.; }
        float line = max(sil * (1. - smoothstep(70., 260., z)*.75), crease*.8) * (1. - own);     // painted characters are never inked
        vec3 col = mix(c.rgb, vec3(.022,.010,.045), line);
        col = col / (1. + max(col - .82, 0.)*.75);
        float l = dot(col, vec3(.3,.59,.11)); col = mix(vec3(l), col, 1.12);
        vec2 q = v - .5; float vig = smoothstep(.45, .95, length(q*vec2(1.1,1.))); col *= 1. - vig*.45;
        col = mix(col, vec3(.6,.02,.08), hurt*smoothstep(.2,.8,length(q)));
        gl_FragColor = vec4(max(col, 0.), 1.);
        #include <colorspace_fragment>
      }` });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const sc = new T.Scene(); sc.add(quad); const oc = new T.Camera();
  return { mat,
    resize() { renderer.getDrawingBufferSize(size); rt.setSize(size.x, size.y); },
    compile(scene, cam) { renderer.setRenderTarget(rt); renderer.compile(scene, cam); renderer.setRenderTarget(null); },
    render(scene, cam) {
      mat.uniforms.px.value.set(1 / size.x, 1 / size.y); mat.uniforms.nf.value.set(cam.near, cam.far);
      mat.uniforms.ang.value = 2 * Math.tan(cam.fov * Math.PI / 360) / size.y; mat.uniforms.wide.value = Math.max(1, size.y / 900);
      renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(sc, oc);
    } };
}
