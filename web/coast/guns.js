// The guns, as plain numbers: used by players, bots and the referee alike, so a hit is worth the same on every computer.
import { clamp, lerp } from './land.js';
// dmg: one bullet to the body. head, legs: times that. near/far/min: full damage up to near metres, falling to min of it at far.
// hip/aim: how far bullets stray. fov: how close aiming brings it. want: the distance a bot likes to keep.
export const GUNS = [
  { name: 'Flint', dmg: 19, head: 2, legs: .75, gap: .17, mag: 12, reload: 1.05, hip: .014, aim: .004, near: 22, far: 55, min: .6, fov: 44, kick: .8, climb: .011, want: [6, 22], range: 40 },
  { name: 'Carbine', dmg: 17, head: 2, legs: .75, gap: .115, mag: 24, reload: 1.35, auto: true, hip: .012, aim: .0025, near: 45, far: 110, min: .7, fov: 40, kick: 1, climb: .0075, want: [7, 26], range: 62 },
  { name: 'Breaker', dmg: 9, pellets: 10, head: 1.5, legs: .75, gap: .85, mag: 5, reload: 2.1, hip: .046, aim: .030, near: 7, far: 24, min: .2, fov: 50, kick: 2.6, climb: .03, want: [3, 7], range: 16 },
  { name: 'Hornet', dmg: 11, head: 1.75, legs: .8, gap: .068, mag: 32, reload: 1.25, auto: true, hip: .022, aim: .011, near: 14, far: 42, min: .45, fov: 48, kick: .6, climb: .0055, want: [5, 14], range: 34 },
  { name: 'Longshot', dmg: 72, head: 2.2, legs: .8, gap: 1.3, mag: 4, reload: 2.3, hip: .05, aim: 0, near: 200, far: 300, min: 1, fov: 15, scope: true, kick: 3, climb: .035, want: [18, 60], range: 62 }];
export const FLASK = 5, HEAD = 0, BODY = 1, LEGS = 2;      // an item on the ground is one of the guns, or a flask
export const TIERS = [{ name: '', more: 1, color: '#fff3d6' }, { name: 'Fine', more: 1.12, color: '#58c4ff' }, { name: 'Stormforged', more: 1.25, color: '#c98aff' }];
export const title = (k, tier) => k === FLASK ? 'Stormglass' : `${TIERS[tier].name} ${GUNS[k].name}`.trim();
export const damage = (k, tier, zone, dist) => { const g = GUNS[k]; return Math.round(g.dmg * TIERS[tier].more * [g.head, 1, g.legs][zone] * lerp(1, g.min, clamp((dist - g.near) / (g.far - g.near))) * 10) / 10; };
