// The player's own settings: kept in this browser, changed on one panel that opens from the lobby and from the pause menu.
const $ = s => document.querySelector(s), KEY = 'sf-settings';
// Every action is known by its first key. The rest of the game asks for that name, whichever key the player has chosen for it.
export const ACTIONS = [['KeyW', 'Forward'], ['KeyS', 'Back'], ['KeyA', 'Left'], ['KeyD', 'Right'], ['ShiftLeft', 'Sprint'], ['Space', 'Jump, open kite'], ['KeyC', 'Crouch'], ['KeyR', 'Reload'], ['KeyE', 'Open chest, take gun'], ['Digit1', 'First gun'], ['Digit2', 'Second gun'], ['Digit3', 'Third gun'], ['Digit4', 'Stormglass'], ['KeyQ', 'Quick drink'], ['KeyM', 'Map'], ['Mouse1', 'Point out']];
const FIRST = { sens: 1, aim: 1, scope: 1, flipY: false, flipX: false, accel: true, aimOnce: false, crouchOnce: false, sprintOnce: false, view: 62, sound: 100, fps: true };
// name, words, then either [least, most, step, how to write it] or the two choices [value, words]
const ROWS = [['Mouse'], ['sens', 'Sensitivity', [.1, 3, .05, v => v.toFixed(2)]], ['aim', 'While aiming', [.1, 3, .05, v => v.toFixed(2)]], ['scope', 'Through the scope', [.1, 3, .05, v => v.toFixed(2)]], ['flipY', 'Invert up and down', [false, 'Off'], [true, 'On']], ['flipX', 'Invert left and right', [false, 'Off'], [true, 'On']], ['accel', 'Mouse acceleration', [false, 'Off'], [true, 'On']],
  ['Hold or press once'], ['aimOnce', 'Aim', [false, 'Hold'], [true, 'Press']], ['crouchOnce', 'Crouch', [false, 'Hold'], [true, 'Press']], ['sprintOnce', 'Sprint', [false, 'Hold'], [true, 'Press']],
  ['Picture and sound'], ['view', 'Field of view', [50, 80, 1, v => v + '°']], ['sound', 'Volume', [0, 100, 5, v => v + '%']], ['fps', 'Show frame rate', [false, 'Off'], [true, 'On']], ['quality', 'Graphics', ['low', 'Low'], ['high', 'High']]];
export const opt = { ...FIRST, keys: {} };
try { const o = JSON.parse(localStorage.getItem(KEY)) ?? {}; for (const [k, , a] of ROWS) if (k in FIRST && typeof o[k] === typeof FIRST[k]) opt[k] = typeof o[k] === 'number' ? Math.min(a[1], Math.max(a[0], o[k])) : o[k]; for (const [id] of ACTIONS) if (typeof o.keys?.[id] === 'string') opt.keys[id] = o.keys[id]; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch {} };
export const keyOf = id => opt.keys[id] ?? id, actionOf = code => ACTIONS.find(([id]) => keyOf(id) === code)?.[0] ?? (code === 'ControlLeft' ? 'KeyC' : undefined);
const NAMES = { Space: 'Space', Mouse1: 'Middle click', Mouse3: 'Mouse back', Mouse4: 'Mouse forward', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Semicolon: ';', Quote: "'", Backquote: '`', BracketLeft: '[', BracketRight: ']', CapsLock: 'Caps Lock', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', AltLeft: 'Alt', AltRight: 'Right Alt' };
export const keyName = id => { const c = keyOf(id); return NAMES[c] ?? c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ').replace(/([a-z])([A-Z])/g, '$1 $2'); };
// the same words everywhere on screen: the pause list, the gun slots, the prompt at a chest
function label() {
  const all = l => { const n = l.map(keyName); return n.join(n.every(s => s.length === 1) && l.length === 4 ? '' : ' '); };
  for (const e of document.querySelectorAll('[data-key]')) e.textContent = all(e.dataset.key.split(' '));
}
export function makeSettings({ quality, onQuality, onChange, inLobby }) {
  const box = $('#settings'), left = $('#set-main'), right = $('#set-keys'), note = $('#set-note'), draws = []; let waiting = null, eat = '';
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; return e; };
  const changed = () => { save(); show(); onChange(); }, show = () => { for (const d of draws) d(); label(); };
  for (const [k, words, a, b] of ROWS) {
    if (!words) { left.append(el('h3', k)); continue; } const row = el('div', undefined, 'set'), name = el('span', words); name.id = 'set-' + k; row.append(name); left.append(row);
    if (a.length === 4) { const i = el('input'), out = el('output'); Object.assign(i, { type: 'range', min: a[0], max: a[1], step: a[2] }); i.setAttribute('aria-labelledby', name.id); i.dataset.set = k; i.oninput = () => { opt[k] = +i.value; changed(); }; row.append(i, out); draws.push(() => { i.value = opt[k]; out.textContent = a[3](opt[k]); i.setAttribute('aria-valuetext', out.textContent); i.style.setProperty('--f', (opt[k] - a[0]) / (a[1] - a[0])); }); }
    else { const pair = el('div', undefined, 'pair'); pair.setAttribute('role', 'group'); pair.setAttribute('aria-labelledby', name.id); row.append(pair); for (const [v, t] of [a, b]) { const e = el('button', t); e.dataset.set = k + ':' + v; e.onclick = () => { if (k === 'quality') { if (v !== quality) onQuality(v); return; } opt[k] = v; changed(); }; pair.append(e); draws.push(() => { e.setAttribute('aria-pressed', String((k === 'quality' ? quality : opt[k]) === v)); if (k === 'quality') e.disabled = !inLobby(); }); } if (k === 'quality') draws.push(() => name.textContent = inLobby() ? words : 'Graphics (change in lobby)'); }
  }
  right.append(el('h3', 'Keys')); for (const [id, words] of ACTIONS) { const row = el('div', undefined, 'set'), e = el('button', undefined, 'key'); e.dataset.bind = id; e.onclick = () => { waiting = waiting === id ? null : id; note.textContent = waiting ? 'Press a key or a side mouse button. Esc cancels.' : ''; show(); }; row.append(el('span', words), e); right.append(row); draws.push(() => { e.textContent = waiting === id ? 'Press a key' : keyName(id); e.classList.toggle('waiting', waiting === id); e.setAttribute('aria-label', `${words}: ${e.textContent}`); }); }
  // a key that is already in use changes places, so no action is ever left without one
  function bind(code) {
    if (/^(Control|Meta|F\d|OS|ContextMenu)/.test(code) || !code) { note.textContent = 'The browser needs that key. Try another.'; return; }
    const id = waiting, old = keyOf(id), other = ACTIONS.find(([o]) => o !== id && keyOf(o) === code); opt.keys[id] = code; if (other) opt.keys[other[0]] = old; for (const [o] of ACTIONS) if (opt.keys[o] === o) delete opt.keys[o];
    waiting = null; note.textContent = other ? `Swapped with ${other[1].toLowerCase()}.` : ''; changed();
  }
  addEventListener('keydown', e => { if (!waiting) return; e.preventDefault(); e.stopPropagation(); if (e.repeat) return; eat = e.code; if (e.code === 'Escape') { waiting = null; note.textContent = ''; show(); } else bind(e.code); }, true);
  addEventListener('keyup', e => { if (eat && e.code === eat) { eat = ''; e.preventDefault(); } }, true);
  addEventListener('mousedown', e => { if (waiting && [1, 3, 4].includes(e.button)) { e.preventDefault(); bind('Mouse' + e.button); } }, true);
  addEventListener('mouseup', e => { if (box.open && e.button > 2) e.preventDefault(); }, true);
  $('#set-reset').onclick = () => { waiting = null; Object.assign(opt, FIRST, { keys: {} }); note.textContent = 'Everything is back to how it started.'; changed(); };
  $('#set-done').onclick = () => box.close(); box.onclose = () => { waiting = null; note.textContent = ''; };
  show(); onChange();
  return { open() { note.textContent = ''; waiting = null; show(); box.showModal(); box.scrollTop = 0; }, close() { if (box.open) box.close(); } };
}
