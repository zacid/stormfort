// The lobby: both rangers on the beach, names, colours and the Ready button. The rules live in room.js, the connection in net.js;
// everything on screen is redrawn from the last message, so a dropped connection simply starts again.
import * as T from 'three';
import { LOOKS, LOOK } from './ranger.js';
import { height, lerp, clamp } from './land.js';
import { play, wake } from './sound.js';
import { makeNet, cleanCode } from './net.js';
import { logo } from './logo.js';
import { toon } from './toon.js';
const $ = s => document.querySelector(s), store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const NAMES = { teal: 'Teal', gold: 'Gold', lime: 'Lime', crimson: 'Crimson' }, AT = [14.2, 6.2], GAP = .80;

export function makeLobby({ scene, cam, ranger, first, offline, onLook, onGo, onWire, onStop, onPractice }) {
  logo($('#logo'));
  const spot = i => ({ pos: new T.Vector3(AT[0] + (i ? GAP : -GAP), 0, AT[1]), yaw: i ? -.20 : .24, pitch: .02, vf: 0, vr: 0, sprint: false, crouch: false, air: false, reload: 0, zoom: 0, item: 'gun', drink: 0, tonics: 2, lag: i * 7.3 }), S = [spot(0), spot(1)], TOP = height(S[0].pos.x - .3, AT[1]) + .10, stage = new T.Group(); scene.add(stage);
  // each player stands on a basalt column; its rim lights up when they are ready
  const rims = S.map((s, i) => { s.pos.y = TOP; const hex = (r0, r1, h, y, c) => { const m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 6), toon({ color: c })); m.position.set(s.pos.x, y, s.pos.z); m.rotation.y = .12 - i * .3; m.castShadow = m.receiveShadow = true; stage.add(m); return m; }; hex(.60, .66, 1.2, TOP - .60, '#7a4260'); return hex(.625, .625, .05, TOP - .075, '#4a2a4c'); }), DIM = new T.Color('#4a2a4c'), LIT = new T.Color('#5fe0d0');
  let name = store.get('sf-name') ?? '', look = first, want = first, you = null, them = null, count = 0, away = null, shown = true, rules = { bots: 20, mode: 'together', skill: 'normal' }, wired = null, notice = '', lean = 0, leanTo = 0, timer;
  const input = $('#name'), ready = $('#ready'), plates = [$('#me'), $('#them')], drinkUp = [false, false], v = new T.Vector3(); input.value = name;
  const net = makeNet({ offline, hello: () => ({ name, look: want, away }), onMessage: message, onState: s => { const w = net.wire; if (w !== wired) { wired = w; if (w && s.role === 'host') onWire(w); } if (!inRoom(s.link, s.role)) { you = them = null; count = 0; } show(); } }), inRoom = (link, role) => role === 'host' || link === 'on', send = m => net.send(m);

  const swatches = Object.keys(LOOKS).map(k => { const b = document.createElement('button'), c = { ...LOOK, ...LOOKS[k] }; b.type = 'button'; b.className = 'swatch'; b.style.setProperty('--a', c.coat); b.style.setProperty('--b', c.scarf); b.onclick = () => { wake(); want = k; store.set('sf-look', k); if (you) send({ t: 'look', look: k }); else { look = k; onLook(k); } play.swap(); show(); }; $('#swatches').append(b); return [k, b]; });
  input.oninput = () => { name = input.value.trim(); store.set('sf-name', name); clearTimeout(timer); timer = setTimeout(() => send({ t: 'name', name }), 250); }; input.onkeydown = e => { if (e.key === 'Enter') input.blur(); };
  ready.onclick = () => { wake(); clearTimeout(timer); send({ t: 'name', name }); send({ t: 'ready', on: !you?.ready }); };
  $('#play').onclick = () => { wake(); away = 'practice'; send({ t: 'practice' }); onPractice(); };
  const solo = () => { wake(); away = 'solo'; send({ t: 'solo' }); }; $('#solo').onclick = solo;
  for (const b of document.querySelectorAll('#rules button')) b.onclick = () => { wake(); play.swap(); rules = { bots: b.dataset.bots === undefined ? rules.bots : +b.dataset.bots, mode: b.dataset.mode ?? rules.mode, skill: b.dataset.skill ?? rules.skill }; send({ t: 'rules', ...rules }); };
  const copier = (b, get) => { const label = b.textContent; b.onclick = async () => { const text = get(); let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch {} a.remove(); } b.textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(() => b.textContent = label, 1800); }; };
  copier($('#copy'), () => net.invite); copier($('#copy-report'), report);
  $('#join').onsubmit = e => { e.preventDefault(); wake(); const c = cleanCode($('#code-in').value); if (c.length !== 6) { $('#code-in').focus(); return; } $('#code-in').value = ''; if (location.hash.slice(1) === c) net.start(); else location.hash = c; }; $('#leave-game').onclick = () => { history.replaceState(null, '', location.pathname + location.search); net.start(); };
  $('#wire').onclick = () => { const open = $('#line').hidden; $('#line').hidden = !open; $('#wire').setAttribute('aria-expanded', String(open)); };
  addEventListener('mousemove', e => leanTo = e.clientX / innerWidth - .5);

  const status = p => p.away === 'match' || p.away === 'solo' ? 'In a match' : p.away ? 'Practising' : p.ready ? 'Ready' : 'Not ready';
  const ROUTE = { direct: 'Direct', home: 'Same network', relay: 'Relayed' }, TROUBLE = ['blocked', 'nogame', 'nomatch', 'full', 'lost', 'moved', 'old', 'old-browser'];
  function report() { const { quality: q, link, role, why } = net.state, browser = navigator.userAgent.match(/(Firefox|Edg|OPR|Chrome|Safari)\/[\d]+/g)?.at(-1) ?? 'unknown browser'; return `Stormfort connection (${role}, ${browser}): ` + (q ? `${ROUTE[q.route] ?? 'route unknown'}, typical ${q.ms.toFixed(0)} ms, slow moments ${q.worst.toFixed(0)} ms, lost ${q.lost.toFixed(1)}%, measured for ${q.secs.toFixed(0)} s` : `not connected, ${link}${why ? '; ' + why : ''}`); }
  function line() {
    const { quality: q, link, why } = net.state, bad = TROUBLE.includes(link) || !!why, el = $('#wire'); el.hidden = !q && !bad; if (el.hidden) $('#line').hidden = true; if (!q) { el.textContent = 'Not connected'; el.dataset.grade = 'bad'; $('#line p').textContent = why ? 'Your friend was found, but the two connections could not reach each other. Copy the report so we can see why.' : $('#say').textContent; $('#line dl').hidden = true; return; }
    const grade = q.worst < 70 && q.lost < 1.5 ? 'good' : q.worst < 140 && q.lost < 5 ? 'fair' : 'bad'; el.textContent = `${ROUTE[q.route] ?? 'Connected'} · ${q.ms.toFixed(0)} ms`; el.dataset.grade = grade; $('#line dl').hidden = false; [['#l-route', { direct: 'Straight between you', home: 'Inside one network', relay: 'Through a relay, so slower' }[q.route] ?? '…'], ['#l-ms', `${q.ms.toFixed(0)} ms`], ['#l-worst', `${q.worst.toFixed(0)} ms`], ['#l-lost', `${q.lost.toFixed(1)}%`]].forEach(([k, t]) => $(k).textContent = t);
    $('#line p').textContent = q.secs < 20 ? 'Measuring. Leave it for a minute.' : { good: 'Good for a fast match.', fair: 'Playable, with a little lag now and then.', bad: 'You would notice lag.' }[grade];
  }
  function show() {
    const { link, role, code } = net.state, guest = role === 'guest', friend = them?.name || 'Your friend'; document.body.dataset.link = link; plates[0].classList.toggle('is-ready', !!you?.ready); plates[1].classList.toggle('is-ready', !!them?.ready); plates[1].classList.toggle('empty', !them); plates[1].classList.toggle('inviting', !them && link === 'open'); plates[1].hidden = link === 'off';
    $('#me .state').textContent = you ? status(you) : 'You'; $('#them .who').textContent = them ? them.name || 'Ranger' : guest ? 'Joining' : 'Open spot'; $('#them .state').textContent = them ? status(them) : guest ? `Game ${code}` : link === 'open' ? 'Send your friend this link' : ''; $('#code').textContent = code; $('#join').hidden = guest || !!them || link === 'off'; $('#leave-game').hidden = !guest;
    ready.disabled = !you || link === 'off'; ready.textContent = you?.ready ? 'Not ready' : 'Ready'; ready.classList.toggle('undo', !!you?.ready);
    $('#say').textContent = !them && { off: 'Offline. You can still practise alone.', wait: 'Opening your game…', looking: 'Looking for the game…', linking: 'Found it. Connecting…', nomatch: 'Cannot reach the matchmaker. Trying again.', nogame: `Game ${code} is not open. Trying again.`, blocked: 'Found your friend, but could not connect. Trying again.', full: 'That game is full. Trying again.', lost: 'Lost the connection. Trying again.', moved: 'You joined from another tab. Reload here to take it back.', old: 'You two have different versions. Both reload the page.', 'old-browser': 'This browser cannot connect directly. Try Chrome, Edge or Firefox.' }[link] || (notice || (!them ? 'Waiting for your friend to join' : them.away ? `${friend} is ${them.away === 'practice' ? 'practising' : 'in a match'}` : you?.ready && them.ready ? 'Here we go' : you?.ready ? `Waiting for ${friend}` : them.ready ? `${friend} is ready` : 'Press Ready when you both are'));
    for (const b of document.querySelectorAll('#rules button')) { b.setAttribute('aria-pressed', String(b.dataset.bots !== undefined ? +b.dataset.bots === rules.bots : b.dataset.skill ? b.dataset.skill === rules.skill : b.dataset.mode === rules.mode)); b.disabled = guest; }
    for (const [k, b] of swatches) { const taken = them?.look === k; b.disabled = taken; b.setAttribute('aria-pressed', String(k === look)); b.title = b.ariaLabel = NAMES[k] + (taken ? ' (taken)' : ''); }
    document.body.classList.toggle('counting', count > 0); line();
  }
  function message(m) {                                    // from the room, wherever it runs; a friend's page is not trusted to be well behaved
    if (m.t === 'stop') return onStop(); if (m.t === 'go') { count = 0; notice = ''; away = m.solo ? 'solo' : 'match'; play.go(); onGo({ ...m, bots: Math.min(40, Math.max(0, m.bots | 0)), humans: m.humans.slice(0, 2).map(h => ({ name: String(h.name ?? '').slice(0, 14), look: Object.hasOwn(LOOKS, h.look) ? h.look : 'teal' })) }, m.solo ? null : net.wire); return; } if (m.rules) rules = { bots: m.rules.bots, mode: m.rules.mode, skill: m.rules.skill };
    if (m.t !== 'lobby' || !Array.isArray(m.players)) return; const list = m.players.filter(p => p && Object.hasOwn(LOOKS, p.look)).slice(0, 2).map(p => ({ ...p, name: String(p.name ?? '').slice(0, 14) })), was = [you, them]; you = list.find(p => p.n === m.you) ?? null; them = list.find(p => p.n !== m.you) ?? null; if (!you) return;
    if (you.look !== look) { look = you.look; onLook(look); } if (them) ranger(them.look); [you, them].forEach((p, i) => { if (p?.ready && was[i] && !was[i].ready) { drinkUp[i] = true; if (shown) play.cork(); } }); if (them && !was[1] && was[0] && shown) play.pick(); if (m.count && !count) count = 3; if (!m.count) count = 0; show();
  }
  net.start();
  return { get look() { return look; }, get theirs() { return shown ? them?.look : null; }, get state() { return { ...net.state, invite: net.invite, you, them, count }; }, focus: AT, drop: () => net.drop(),
    solo, say(s) { notice = s; show(); setTimeout(() => { notice = ''; show(); }, 6000); }, open() { shown = stage.visible = true; away = null; send({ t: 'back' }); show(); }, close() { shown = stage.visible = false; },
    update(dt) {
      if (count > 0) { const n = Math.ceil(count); count = Math.max(.001, count - dt); $('#count').textContent = n; if (Math.ceil(count) !== n || count + dt >= 3) play.tick(); }
      [look, them?.look].forEach((k, i) => { if (!k) return; const s = S[i]; if (drinkUp[i]) { s.item = 'tonic'; s.drink += dt / 2.1; if (s.drink >= 1) { s.drink = 0; s.item = 'gun'; drinkUp[i] = false; } } ranger(k).update(dt, s); });
      lean = lerp(lean, leanTo, dt ? 1 - Math.exp(-dt * 3) : 1); rims.forEach((m, i) => m.material.color.lerp([you, them][i]?.ready ? LIT : DIM, dt ? 1 - Math.exp(-dt * 8) : 1)); const y = TOP, tall = innerWidth / innerHeight, d = 6.1 * Math.max(1, 1.45 / tall); cam.position.set(AT[0] + lean * .5, y + 1.12, AT[1] + d); cam.lookAt(AT[0] + lean * .08, y + .84, AT[1]); if (cam.fov !== 34) { cam.fov = 34; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
      plates.forEach((el, i) => { v.copy(S[i].pos); v.y += i && !them ? .95 : 2.02; v.project(cam); el.style.left = (v.x * .5 + .5) * 100 + '%'; el.style.top = clamp((-v.y * .5 + .5) * 100, 8, 90) + '%'; });
    } };
}
