// Opening A's timing as pure functions. Built from the approved rules (recreations/logo-burst-v2/intro.js), shortened for Élaan:
// the headline starts about a second earlier than Premotio's, and nothing waits longer than the real loading.
import { bezier, springCurve, out4, out3, back, letterAt, lineAt } from "./ease.js";
import { clamp, mix } from "./field.js";
export { springCurve, out4, out3, back, letterAt, lineAt, bezier };
export const O = { fillMin: 0.7, hold: 0.12, fly: 0.85, hero: 0.42, head: 0, nav: 0.55, open: 0.72, count: [20, 12] };
export const LETTERS = { pace: 1.2, letterStep: 0.022, letterFor: 1.4, rise: 50, stretch: 1.4, bounce: 0.5, springOn: true };
// the counter follows the true loading, never faster than fillMin
export const chase = (v, loaded, dt, o) => (loaded > v ? Math.min(loaded, v + Math.min(1 / o.fillMin, Math.max(0.6, 6 * (loaded - v))) * dt) : v);
export const times = (full, o) => { const fly = full + o.hold; return { full, fly, hero: fly + o.hero, head: fly + o.hero + o.head, nav: fly + o.nav, landed: fly + o.fly, open: fly }; };
const inOut4 = (x) => ((x = clamp(x, 0, 1)) < 0.5 ? 8 * x ** 4 : 1 - 8 * (1 - x) ** 4), inOut3 = (x) => ((x = clamp(x, 0, 1)) < 0.5 ? 4 * x ** 3 : 1 - 4 * (1 - x) ** 3);
export const way = (t, T, o) => inOut4((t - T.fly) / o.fly), opened = (t, T, o) => inOut3((t - T.open) / o.open);
const slide = bezier(0.16, 1, 0.3, 1); export const bar = (t, T) => slide((t - T.fly) / 0.45);
// The accent goes once round the E while the page loads and eases into its place at 100 (the user's choice, on the live site since v01)
export const accentTurn = (v) => 360 * v;
