// curves of the opening: letters spring up, lines rise out of their mask
import { clamp, smooth } from "./field.js";
export const out4 = (x) => 1 - (1 - clamp(x, 0, 1)) ** 4, out3 = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
export const back = (x, s = 1.7) => { x = clamp(x, 0, 1) - 1; return x * x * ((s + 1) * x + s) + 1; };
export function springCurve(damp = 0.5, settle = 0.85) { const k = Math.log(100) / settle, w = (k / damp) * Math.sqrt(1 - damp * damp); return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = Math.exp(-k * x) * (Math.cos(w * x) + (k / w) * Math.sin(w * x)), q = Math.max(0, (x - settle) / (1 - settle)); return 1 - s * (1 - q ** 3 * (q * (6 * q - 15) + 10)); }; }
export function bezier(x1, y1, x2, y2) { const f = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3; return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (f(x1, x2, m) < x) lo = m; else hi = m; } return f(y1, y2, (lo + hi) / 2); }; }
export function letterAt(h, i, p, curve = springCurve(p.bounce)) {
  const u = clamp((h * p.pace - i * p.letterStep) / p.letterFor, 0, 1), f = p.springOn ? curve(u) : out4(u);
  return { y: p.rise * (1 - f), sy: 1 + (p.stretch - 1) * (1 - f), o: smooth(0.03, 0.3, u) * smooth(0.2, 0.8, f) };
}
export function lineAt(h, start, j, p) { const e = h * p.pace - start - j * 0.04; return { y: 120 * (1 - out4(e / 0.8)), o: out4(e / 0.88) }; }
