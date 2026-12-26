// Pretend lines, for testing at home: ?lag=wifi holds back, shuffles and drops packets the way a real one would.
import { rng } from './land.js';
export const LINES = { fibre: { ms: 13, jit: 1.5, loss: .001 }, evening: { ms: 18, jit: 6, loss: .006 }, wifi: { ms: 22, jit: 18, loss: .02, burst: .5, spike: .012 }, mobile: { ms: 45, jit: 28, loss: .035, burst: .55, spike: .01 }, awful: { ms: 90, jit: 45, loss: .08, burst: .6, spike: .02 } };
// one way: give it the time in ms, get the time of arrival, or null if it never does. Spikes hold packets back and let them go together.
export function line(L, seed = 1) { const R = rng(seed); let bad = false, until = 0; return t => { bad = bad ? R() < (L.burst ?? 0) : R() < L.loss * (1 - (L.burst ?? 0)); if (bad) return null; let d = L.ms - L.jit * Math.log(1 - R() * .999) * .5; if (L.spike && R() < L.spike) until = t + 60 + R() * 60; if (t < until) d += until - t; return t + d; }; }
