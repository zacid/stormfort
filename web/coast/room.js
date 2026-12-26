// The lobby's rules: two spots, a name, a colour and a ready flag each. Runs in the browser of whoever hosts.
// A client is anything with send(message) and close(reason); messages from it go to receive().
import { LOOKS } from './ranger.js';
export const VERSION = 1, SEATS = 2;                       // raise VERSION whenever messages change, so old pages are told to reload
const COUNT = 3000, looks = Object.keys(LOOKS);
const cleanName = s => (typeof s === 'string' ? s : '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
export function makeRoom() {
  const seats = []; let nextN = 1, timer = null;
  const freeLook = (want, me) => { const used = seats.filter(s => s !== me).map(s => s.look); return looks.includes(want) && !used.includes(want) ? want : looks.find(l => !used.includes(l)); };
  const tell = () => { for (const s of [...seats]) s.client.send({ t: 'lobby', you: s.n, count: !!timer, players: seats.map(({ n, name, look, ready, away }) => ({ n, name, look, ready, away })) }); };
  function check() {                                       // everyone in the lobby is ready: count down, then go
    const go = seats.length === SEATS && seats.every(s => s.ready || s.away === 'match') && seats.some(s => s.ready);
    if (go && !timer) timer = setTimeout(() => { timer = null; for (const s of seats) if (s.ready) { s.ready = false; s.away = 'match'; s.client.send({ t: 'go' }); } tell(); }, COUNT);
    if (!go && timer) { clearTimeout(timer); timer = null; } tell();
  }
  function leave(client) { const i = seats.findIndex(s => s.client === client); if (i >= 0) { seats.splice(i, 1); check(); } }
  function receive(client, m) {
    if (!m || typeof m !== 'object') return; const me = seats.find(s => s.client === client);
    if (m.t === 'join' && !me) {
      if (m.v !== VERSION) return client.close('old');
      const id = String(m.id ?? '').slice(0, 40), old = id && seats.find(s => s.id === id); if (old) { leave(old.client); old.client.close('moved'); }
      if (seats.length >= SEATS) return client.close('full');
      seats.push({ client, id, n: nextN++, name: cleanName(m.name), look: freeLook(m.look), ready: false, away: ['match', 'practice'].includes(m.away) ? m.away : null }); return check();
    }
    if (!me) return;
    if (m.t === 'name') me.name = cleanName(m.name); else if (m.t === 'look') me.look = freeLook(m.look, me) === m.look ? m.look : me.look;
    else if (m.t === 'ready') { me.ready = !!m.on; me.away = null; } else if (m.t === 'practice') { me.ready = false; me.away = 'practice'; } else if (m.t === 'back') me.away = null; else return;
    check();
  }
  return { receive, leave };
}
