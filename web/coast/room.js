// The lobby's rules: two spots, a name, a colour and a ready flag each. Runs in the browser of whoever hosts.
// A client is anything with send(message) and close(reason); messages from it go to receive().
import { LOOKS } from './ranger.js';
export const VERSION = 5, SEATS = 2;                       // raise VERSION whenever messages change, so old pages are told to reload
const COUNT = 3000, looks = Object.keys(LOOKS);
const cleanName = s => (typeof s === 'string' ? s : '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
export function makeRoom() {
  const seats = [], rules = { bots: 20, mode: 'together', skill: 'normal' }; let nextN = 1, timer = null, match = null;
  const freeLook = (want, me) => { const used = seats.filter(s => s !== me).map(s => s.look); return looks.includes(want) && !used.includes(want) ? want : looks.find(l => !used.includes(l)); };
  const tell = () => { for (const s of [...seats]) s.client.send({ t: 'lobby', you: s.n, count: !!timer, rules, players: seats.map(({ n, name, look, ready, away }) => ({ n, name, look, ready, away })) }); };
  const deal = (who, solo) => ({ t: 'go', solo, seed: Math.floor(Math.random() * 2 ** 31), bots: Math.max(rules.bots, solo ? 1 : 0), mode: rules.mode, skill: rules.skill, humans: who.map(({ name, look }) => ({ name, look })) });
  function check() {                                       // both here and ready: count down, then hand out the same match to each
    const go = seats.length === SEATS && seats.every(s => s.ready);
    if (go && !timer) timer = setTimeout(() => { timer = null; const setup = deal(seats, false); match = { ids: seats.map(s => s.id), setup }; seats.forEach((s, me) => { s.ready = false; s.away = 'match'; s.client.send({ ...setup, me }); }); tell(); }, COUNT);
    if (!go && timer) { clearTimeout(timer); timer = null; } tell();
  }
  function leave(client) { const i = seats.findIndex(s => s.client === client); if (i >= 0) { seats.splice(i, 1); check(); } }
  function receive(client, m) {
    if (!m || typeof m !== 'object') return; const me = seats.find(s => s.client === client);
    if (m.t === 'join' && !me) {
      if (m.v !== VERSION) return client.close('old');
      const id = String(m.id ?? '').slice(0, 40), old = id && seats.find(s => s.id === id); if (old) { leave(old.client); old.client.close('moved'); }
      if (seats.length >= SEATS) return client.close('full');
      seats.push({ client, id, n: nextN++, name: cleanName(m.name), look: freeLook(m.look), ready: false, away: ['solo', 'practice'].includes(m.away) ? m.away : null }); const me = match ? match.ids.indexOf(id) : -1; if (me > 0) { seats.at(-1).away = 'match'; client.send({ ...match.setup, me, resume: true }); } return check();
    }
    if (!me) return;
    if (m.t === 'name') me.name = cleanName(m.name); else if (m.t === 'look') me.look = freeLook(m.look, me) === m.look ? m.look : me.look;
    else if (m.t === 'ready') { me.ready = !!m.on; me.away = null; } else if (m.t === 'practice') { me.ready = false; me.away = 'practice'; } else if (m.t === 'solo') { me.ready = false; me.away = 'solo'; client.send({ ...deal([me], true), me: 0 }); }
    else if (m.t === 'rules' && client === seats[0].client && client.host) { if ([0, 10, 20, 30, 40].includes(m.bots)) rules.bots = m.bots; if (['together', 'against'].includes(m.mode)) rules.mode = m.mode; if (['easy', 'normal', 'hard'].includes(m.skill)) rules.skill = m.skill; }
    else if (m.t === 'back') { me.away = null; if (match && client.host) { match = null; for (const s of seats) if (s !== me && s.away === 'match') s.client.send({ t: 'stop' }); } } else return;
    check();
  }
  return { receive, leave };
}
