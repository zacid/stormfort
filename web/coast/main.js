import * as T from 'three';
import { time } from './toon.js';
import { makeInk } from './ink.js';
import { makeSky, makeStorm, makeSea } from './sky.js';
import { build, solids } from './scenery.js';
import { makeRanger, LOOKS } from './ranger.js';
import { makePickups, makeCrystals, SHIELD, CARRY, DRINK } from './tonic.js';
import { makeFx } from './fx.js';
import { makeHud } from './hud.js';
import { play, wake } from './sound.js';
import { makeLobby } from './lobby.js';
import { height, inland, clamp, lerp, SIZE } from './land.js';
const $ = s => document.querySelector(s), q = new URLSearchParams(location.search); let saved; try { saved = localStorage.getItem('sf-quality'); } catch {}
const quality = q.get('q') ?? saved ?? 'high', low = quality === 'low', V = (x, y, z) => new T.Vector3(x, y, z);
const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.setPixelRatio(low ? Math.min(1, devicePixelRatio) * .85 : Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; $('#view').append(renderer.domElement);
const scene = new T.Scene(); scene.fog = new T.Fog('#c8504e', 70, 620); const cam = new T.PerspectiveCamera(62, innerWidth / innerHeight, .1, 1600), ink = makeInk(renderer, low ? 0 : 4);
scene.add(new T.HemisphereLight('#b79ae0', '#8a5a78', 2.1)); const sun = new T.DirectionalLight('#ffd2a0', 2.75), SD = V(.80, .62, -.06).normalize(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1536 : 3072); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 130 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0004; scene.add(sun, sun.target);
makeSky(scene); const storm = makeStorm(scene), sea = makeSea(scene, quality), land = build(scene, quality), pickups = makePickups(scene), crystals = makeCrystals(scene, solids), fx = makeFx(scene), hud = makeHud(land.stacks); land.stacks.slice(0, 12).forEach(([x, z, r], i) => sea.stones[i].set(x, z, r));
const P = { pos: V(15.5, 0, 10), vel: V(0, 0, 0), yaw: Math.PI + .10, pitch: .02, air: false, crouch: false, sprint: false, vf: 0, vr: 0, reload: 0, hp: 100, sh: 25, item: 'gun', drink: 0, quick: false, tonics: 2, hurt: 0, ammo: 24, spare: 96, cool: 0, zoom: 0, bloom: 0, stride: 0, score: 0 }; P.pos.y = height(P.pos.x, P.pos.z);
// one ranger per colour, built the first time it is needed and hidden when it is not on stage
const crew = {}, ranger = k => crew[k] ??= makeRanger(scene, LOOKS[k], low ? .75 : 1); let first = q.get('look'); if (!LOOKS[first]) try { first = localStorage.getItem('sf-look'); } catch {} if (!LOOKS[first]) first = 'teal';
let hero = ranger(first), mode = 'lobby';
const keys = {}, mouse = { fire: false, aim: false }; let playing = false, stormT = 95, frozen = false; const RELOAD = 1.35;
addEventListener('keydown', e => { if (!playing) return; if (!e.repeat) { if (e.code === 'KeyR') reload(); if (e.code === 'Digit1') equip('gun'); if (e.code === 'Digit2') equip('tonic'); if (e.code === 'KeyQ') { const was = P.item; if (drink() && was === 'gun') P.quick = true; } if (e.code === 'Space' && !P.air) { P.vel.y = 6.2; P.air = true; play.jump(); } } keys[e.code] = true; if (['Space', 'ControlLeft', 'Tab'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.fire = mouse.aim = false; }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (!playing) return; const k = lerp(.0022, .0011, P.zoom); P.yaw -= e.movementX * k; P.pitch = clamp(P.pitch + e.movementY * k, -1.0, .95); });
addEventListener('wheel', () => { if (playing) equip(P.item === 'gun' ? 'tonic' : 'gun'); }, { passive: true });
addEventListener('mousedown', e => { if (!playing) return; if (e.button === 0) { if (P.item === 'tonic') drink(); else mouse.fire = true; } if (e.button === 2) mouse.aim = true; }); addEventListener('mouseup', e => { if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.aim = false; });
const grab = () => { wake(); $('#note').textContent = ''; const r = renderer.domElement.requestPointerLock(); r?.catch?.(() => $('#note').textContent = 'The browser is holding on to the mouse. Click Play again in a second.'); };
const enter = () => { mode = 'game'; document.body.classList.remove('lobby'); $('#resume').textContent = 'Play'; lobby.close(); grab(); };
const lobby = makeLobby({ scene, cam, ranger, first, offline: q.has('offline'), onLook: k => hero = ranger(k), onGo: enter, onPractice: enter });
$('#resume').onclick = grab; $('#leave').onclick = () => { mode = 'lobby'; document.body.classList.add('lobby'); lobby.open(); };
document.addEventListener('pointerlockchange', () => { playing = document.pointerLockElement === renderer.domElement; document.body.classList.toggle('playing', playing); if (playing) $('#resume').textContent = 'Resume'; if (!playing) { mouse.fire = mouse.aim = false; for (const k in keys) keys[k] = false; } });
$('#quality').textContent = low ? 'Graphics: low' : 'Graphics: high'; $('#quality').onclick = () => { try { localStorage.setItem('sf-quality', low ? 'high' : 'low'); } catch {} const u = new URLSearchParams(location.search); u.set('q', low ? 'high' : 'low'); location.search = u; };
let toastT; const toast = s => { const e = $('#toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1400); };
function equip(i) { if (P.item === i) return; P.item = i; P.drink = 0; P.quick = false; P.reload = 0; mouse.fire = false; play.swap(); }
function drink() { if (P.drink > 0) return true; if (P.tonics <= 0) { toast('No Stormglass left'); play.no(); return false; } if (P.sh >= 100) { toast('Shield already full'); play.no(); return false; } equip('tonic'); P.drink = .0001; P.sips = 0; return true; }
function hurt(n) { P.hurt = 1; const a = Math.min(P.sh, n); P.sh -= a; P.hp -= n - a; if (P.hp <= 0) { P.hp = 100; P.sh = 0; P.tonics = Math.max(P.tonics, 2); P.pos.set(15.5, height(15.5, 10), 10); P.vel.y = 0; P.vf = P.vr = 0; P.yaw = Math.PI + .1; equip('gun'); toast('The storm got you. Back to the beach.'); } }
function reload() { if (P.item !== 'gun') return; if (P.reload > 0 || P.ammo === 24 || P.spare <= 0) return; P.reload = .001; play.reload(); }
const ray = new T.Raycaster();
function trace(from, dir, max = 260) {                     // ground and sea by marching, props by triangles
  let best = { d: max, p: from.clone().addScaledVector(dir, max), n: dir.clone().negate(), kind: null };
  for (let d = .3, st; d < max; d += st) { st = .12 + d * .012; const x = from.x + dir.x * d, y = from.y + dir.y * d, z = from.z + dir.z * d, inb = Math.max(Math.abs(x), Math.abs(z)) < SIZE / 2, h = inb ? height(x, z) : -6; if (y < Math.max(h, 0)) { best = { d, p: V(x, Math.max(h, 0), z), n: V(0, 1, 0), kind: h < 0 ? 'water' : 'sand' }; break; } }
  ray.set(from, dir); ray.far = best.d; const list = [...land.hittable, ...crystals.meshes, ...land.targets.filter(t => t.down <= 0).map(t => t.mesh)]; const h = ray.intersectObjects(list, false)[0];
  if (h) { const i = land.hittable.indexOf(h.object), n = h.face.normal.clone(); if (h.instanceId !== undefined) { const m = new T.Matrix4(); h.object.getMatrixAt(h.instanceId, m); n.transformDirection(m); } else n.transformDirection(h.object.matrixWorld); if (n.dot(dir) > 0) n.negate(); best = { d: h.distance, p: h.point, n, kind: i >= 0 && h.object.material.color.getHex() === 0xffffff && !h.object.material.vertexColors ? 'rock' : 'wood', target: land.targets.find(t => t.mesh === h.object) }; } return best;
}
const aimDir = () => V(Math.sin(P.yaw) * Math.cos(P.pitch), -Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch));
function shoot() {
  if (P.ammo <= 0) { play.dry(); P.cool = .25; reload(); return; } P.ammo--; P.cool = .115; hero.fire(); play.shot(); const dir = aimDir(), s = lerp(.012, .0025, P.zoom) + P.bloom * .012; dir.x += (Math.random() - .5) * s * 2; dir.y += (Math.random() - .5) * s * 2; dir.z += (Math.random() - .5) * s * 2; dir.normalize();
  const reachP = V(P.pos.x, P.pos.y + 1.5, P.pos.z), start = cam.position.clone().addScaledVector(dir, Math.max(0, reachP.sub(cam.position).dot(dir))), h = trace(start, dir), tip = hero.gun.userData.tip.getWorldPosition(V()); fx.shot(tip, h.p.clone().sub(tip).normalize(), h.p); const right = V(-1, 0, 0).applyQuaternion(hero.gun.quaternion); fx.shell(hero.gun.userData.eject.getWorldPosition(V()), right);
  if (h.kind) fx.hit(h.p, h.n, h.kind); P.bloom = Math.min(1, P.bloom + .22); P.pitch = clamp(P.pitch - lerp(.0075, .0045, P.zoom), -1, .95); P.yaw += (Math.random() - .5) * .005;
  if (h.target) { const mid = h.target.group.localToWorld(V(0, 1.35, 0)), bull = mid.distanceTo(h.p) < .2, dmg = bull ? 34 : 17; h.target.hp -= dmg; h.target.tilt = -.16; marker(h.p, dmg, bull); if (h.target.hp <= 0) { h.target.down = 3.5; P.score++; play.down(); } else play.hit(); }
}
function marker(p, dmg, bull) { const x = $('#cross'); x.classList.remove('hit'); void x.offsetWidth; x.classList.add('hit'); const v = p.clone().project(cam), e = document.createElement('b'); e.className = 'dmg' + (bull ? ' bull' : ''); e.textContent = dmg; e.style.left = (v.x * .5 + .5) * 100 + (Math.random() - .5) * 4 + '%'; e.style.top = (-v.y * .5 + .5) * 100 - 3 + '%'; $('#hud').append(e); setTimeout(() => e.remove(), 700); }
function walk(dt) {
  const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), l = Math.hypot(f, r) || 1; P.crouch = !!(keys.ControlLeft || keys.KeyC); P.zoom = lerp(P.zoom, mouse.aim && P.item === 'gun' ? 1 : 0, 1 - Math.exp(-dt * 13)); P.sprint = !!keys.ShiftLeft && f > 0 && !P.crouch && !mouse.aim && !mouse.fire && P.reload <= 0 && P.drink <= 0; if (P.sprint && P.zoom > .5) P.sprint = false;
  const deep = height(P.pos.x, P.pos.z) < -.35, sp = (P.sprint ? 6.8 : P.crouch ? 1.9 : mouse.aim || P.drink > 0 ? 2.3 : 4.3) * (deep ? .6 : 1), ac = 1 - Math.exp(-dt * (P.air ? 3 : 13)); P.vf = lerp(P.vf, f / l * sp, ac); P.vr = lerp(P.vr, r / l * sp, ac);
  const s = Math.sin(P.yaw), c = Math.cos(P.yaw), dx = (s * P.vf - c * P.vr) * dt, dz = (c * P.vf + s * P.vr) * dt; const free = (x, z) => { const h = height(x, z); return h > -1.05 && Math.max(Math.abs(x), Math.abs(z)) < 104 && h - Math.max(P.pos.y, height(P.pos.x, P.pos.z)) < Math.max(.09, Math.hypot(dx, dz) * 1.25); };
  if (free(P.pos.x + dx, P.pos.z + dz)) { P.pos.x += dx; P.pos.z += dz; } else if (free(P.pos.x + dx, P.pos.z)) P.pos.x += dx; else if (free(P.pos.x, P.pos.z + dz)) P.pos.z += dz;
  let floor = height(P.pos.x, P.pos.z); for (const o of solids) { const ox = P.pos.x - o.x, oz = P.pos.z - o.z, d = Math.hypot(ox, oz), R = o.r + .3; if (d >= R) continue; if (P.pos.y > o.top - .25) { if (d < o.r + .1) floor = Math.max(floor, o.top); continue; } const k = (R - d) / (d || 1); if (height(P.pos.x + ox * k, P.pos.z + oz * k) - floor < .5) { P.pos.x += ox * k; P.pos.z += oz * k; } }
  P.vel.y -= 17 * dt; P.pos.y += P.vel.y * dt; if (P.pos.y <= floor || (!P.air && P.pos.y - floor < .35)) { if (P.air && P.vel.y < -3) { play.land(); fx.dust(P.pos, floor < .05); } P.pos.y = floor; P.vel.y = 0; P.air = false; } else if (P.pos.y - floor > .35) P.air = true;
  if (!P.air) { P.stride += Math.hypot(P.vf, P.vr) * dt; if (P.stride > (P.sprint ? 2.1 : 1.55)) { P.stride = 0; const wet = P.pos.y < .1; play.step(wet); if (P.sprint || wet) fx.dust(P.pos, wet); } }
  P.cool -= dt; P.bloom = Math.max(0, P.bloom - dt * 2.2); if (P.reload > 0) { P.reload += dt / RELOAD; if (P.reload >= 1) { const n = Math.min(24 - P.ammo, P.spare); P.ammo += n; P.spare -= n; P.reload = 0; } } else if (mouse.fire && P.cool <= 0 && P.item === 'gun') shoot();
  if (P.drink > 0) { const a = P.drink; P.drink += dt / DRINK; if (a < .11 && P.drink >= .11) play.cork(); if (P.sips < 3 && P.drink > .33 + P.sips * .17) { P.sips++; play.gulp(); } if (a < .84 && P.drink >= .84) { P.sh = Math.min(100, P.sh + SHIELD); P.tonics--; play.shield(); fx.shield(P.pos); P.flash = 1; } if (P.drink >= 1) { P.drink = 0; if (P.quick || P.tonics <= 0) equip('gun'); } }
  pickups.update(dt, P, () => { if (P.tonics >= CARRY) return false; P.tonics++; play.pick(); toast('Stormglass +1'); return true; }); crystals.update(dt, P, from => { fx.arc(from, V(P.pos.x, P.pos.y + 1.1, P.pos.z)); play.zap(); hurt(12); });
}
const eye = V(0, 0, 0); let eyeH = 1.62;
function camera(dt) {
  eyeH = lerp(eyeH, P.crouch ? 1.12 : 1.62, 1 - Math.exp(-dt * 10)); const d = aimDir(), right = V(-Math.cos(P.yaw), 0, Math.sin(P.yaw)), side = lerp(.62, .50, P.zoom), back = lerp(2.75, 1.35, P.zoom), base = V(P.pos.x, 0, P.pos.z); eye.y = dt ? lerp(eye.y, P.pos.y, 1 - Math.exp(-dt * 16)) : P.pos.y; base.y = eye.y + eyeH; base.addScaledVector(right, side);
  let k = back; for (let t = .3; t <= back; t += .1) { const p = base.clone().addScaledVector(d, -t); if (p.y < Math.max(height(p.x, p.z), 0) + .18 || solids.some(o => p.y < o.top + .1 && Math.hypot(p.x - o.x, p.z - o.z) < o.r + .22)) { k = Math.max(.35, t - .12); break; } } cam.position.copy(base).addScaledVector(d, -k); cam.lookAt(cam.position.clone().add(d)); const fov = lerp(P.sprint ? 67 : 62, 40, P.zoom); if (Math.abs(cam.fov - fov) > .02) { cam.fov = dt ? lerp(cam.fov, fov, 1 - Math.exp(-dt * 12)) : fov; cam.updateProjectionMatrix(); }
}
let mapT = 0, frames = 0, ft = 0;
function step(dt) {
  const inGame = mode === 'game' || P.demo, other = inGame ? null : lobby.theirs; for (const k in crew) crew[k].root.visible = crew[k] === hero || k === other;
  time.value += dt; if (inGame) { if (playing || P.demo) walk(dt); hero.update(dt, P); camera(dt); } else lobby.update(dt); land.gulls(time.value); fx.update(dt); if (playing) stormT = Math.max(0, stormT - dt); if (stormT <= 0) stormT = 95;
  for (const t of land.targets) { if (t.down > 0) { t.down -= dt; t.tilt = lerp(t.tilt, -1.5, 1 - Math.exp(-dt * 12)); if (t.down <= 0) t.hp = 60; } else t.tilt = lerp(t.tilt, 0, 1 - Math.exp(-dt * 9)); t.mesh.rotation.x = t.tilt; }
  const e = 68 / sun.shadow.mapSize.x * 6, cx = Math.round((inGame ? P.pos.x + Math.sin(P.yaw) * 14 : lobby.focus[0]) / e) * e, cz = Math.round((inGame ? P.pos.z + Math.cos(P.yaw) * 14 : lobby.focus[1] - 14) / e) * e; sun.target.position.set(cx, 2, cz); sun.position.set(cx, 2, cz).addScaledVector(SD, 60); sea.follow(cam.position); storm.position.x = cam.position.x; storm.position.z = cam.position.z;
  P.hurt = Math.max(0, P.hurt - dt * 2.5); ink.mat.uniforms.hurt.value = P.hurt * .8; const tonic = P.item === 'tonic'; document.body.classList.toggle('tonic', tonic); $('#s1').classList.toggle('on', !tonic); $('#s2').classList.toggle('on', tonic); hud.text('#s2 b', P.tonics); document.body.classList.toggle('drinking', P.drink > 0); $('#drink i').style.width = clamp(P.drink / .84) * 100 + '%'; hud.hp(P.hp); hud.sh(P.sh); hud.text('#hp b', Math.round(P.hp)); hud.text('#sh b', Math.floor(P.sh)); hud.text('#ammo b', tonic ? P.tonics : P.ammo); hud.text('#ammo span', tonic ? '' : P.spare); hud.text('#ammo em', tonic ? 'Stormglass' : 'Carbine'); hud.text('#timer b', `${Math.floor(stormT / 60)}:${String(Math.floor(stormT % 60)).padStart(2, '0')}`); hud.text('#score b', P.score); document.body.classList.toggle('reloading', P.reload > 0); $('#cross').style.setProperty('--g', 7 + P.bloom * 16 + Math.hypot(P.vf, P.vr) * 1.4 - P.zoom * 4 + 'px'); if ((mapT -= dt) <= 0) { mapT = .05; hud.map(P.pos, P.yaw, land.targets, stormT); }
}
const clock = new T.Timer(); renderer.setAnimationLoop(ts => { clock.update(ts); if (frozen) return; const dt = clamp(clock.getDelta(), 0, .05); step(dt); ink.render(scene, cam); frames++; if ((ft += clock.getDelta()) > .5) { $('#fps').textContent = Math.round(frames / ft) + ' fps'; frames = ft = 0; } });
addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); ink.resize(); });
document.body.classList.add('loaded');
window.game = { equip, drink, hurt, P, keys, mouse, step, shoot, fx, cam, lobby, get hero() { return hero; }, get mode() { return mode; }, freeze() { frozen = true; }, draw() { ink.render(scene, cam); }, info: () => renderer.info.render, height };
