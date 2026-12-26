// Our own wordmark, drawn from straight strokes: chopped corners like the basalt, a storm hexagon with a bolt for each O.
const G = { S: [62, 'M58 11H21L11 21V40L21 50H45L55 60V79L45 89H6'], T: [62, 'M1 11H61M31 11V100'], R: [64, 'M11 100V11H44L54 21V43L44 53H11M31 53L55 100'], M: [78, 'M11 100V11L39 54L67 11V100'], F: [58, 'M11 100V11H57M11 52H48'], O: [70, 'M23 11H47L59 50L47 89H23L11 50Z'] };
const word = (w, y, x0 = 0) => { let x = x0; return [...w].map(c => { const s = [c, x, y]; x += G[c][0] + 9; return s; }); };
export function logo(el) {
  const top = word('STORM', 0), low = word('FORT', 112, 58), all = [...top, ...low], use = (l, a) => l.map(([c, x, y]) => `<path transform="translate(${x} ${y})" d="${G[c][1]}" ${a}/>`).join('');
  const bolts = all.filter(l => l[0] === 'O').map(([, x, y]) => `<path transform="translate(${x + 35} ${y + 50})" d="M7-27-15 5H-3L-8 28 15-6H3Z"/>`).join('');
  el.innerHTML = `<svg viewBox="-34 -16 440 258" role="img" aria-label="Stormfort"><g transform="skewX(-9)" fill="none" stroke-width="22" stroke-miterlimit="8"><g stroke="#1d1030" stroke-width="40" stroke-linecap="square">${use(all, '')}<g transform="translate(5 11)">${use(all, '')}</g></g><g stroke="#8d3b2b" transform="translate(3 8)">${use(low, '')}</g><g stroke="#a88bbd" transform="translate(3 8)">${use(top, '')}</g><g stroke="#fff3d6">${use(top, '')}</g><g stroke="#ffb52e">${use(low, '')}</g><g fill="#5fe0d0" stroke="none">${bolts}</g></g></svg>`;
}
