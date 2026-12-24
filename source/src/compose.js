// Every screen gets its own composition: where the shapes stand, how large they are, how much scrolling the story takes, when the words come.
// room = what the words leave free, measured on the page itself: { nav: bottom of the menu bar, right: [right edge of each chapter's words],
// left: left edge of the words of Engage, foot: top edge of the highest words (upright screens) }
import { clamp, mix, END } from "./choreo.js";
const { min, max } = Math;
export const kindOf = (W, H) => (W / H < 1.1 ? (W <= 600 ? "phone" : "tablet") : H < 520 ? "lying phone" : W / H > 2.1 ? "ultrawide" : W < 1500 ? "laptop" : "desktop");
const boxAt = (cx, cy, w, h) => [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
export function compose(W, H, room) {
  const kind = kindOf(W, H), tall = W / H < 1.1, low = kind === "lying phone";
  if (tall) {
    // words below, pictures above. Nothing essential touches the edge of the screen
    const side = kind === "phone" ? 0.035 * W : 0.06 * W, top = room.nav + 0.012 * H, foot = max(room.foot - 0.022 * H, top + 90), mid = (top + foot) / 2, high = foot - top, cx = W / 2, wide = W - 2 * side;
    const cut = clamp(room.foot / H - 0.028, 0.42, 0.7) * H;
    return { kind, tall, regions: { floor: [0, 0, W, cut], floorSize: kind === "phone" ? 1 : 0.92, drum: boxAt(cx, mid + 0.02 * high, min(wide, 1.2 * high), high * 0.8), carousel: boxAt(cx, mid, min(wide, 1.75 * high), high * 0.86), wall: { frame: [0, 0, W, cut], size: min(high * 0.74, (wide * 0.66) / 0.7067), top: room.nav, end: cut } } };
  }
  const top = room.nav + 0.02 * H, end = H * (low ? 0.97 : 0.94), mid = (top + end) / 2 + (low ? 0 : 0.012 * H), high = end - top, edge = W - max(0.03 * W, 20), gap = max(0.028 * W, 20);
  const free = (k, w) => { const from = room.right[k] + gap, wide = min(edge - from, w); return [clamp((from + edge) / 2 + 0.02 * W, from + wide / 2, edge - wide / 2), wide]; };
  const [dx, dw] = free(0, 0.76 * H), [kx, kw] = free(2, 0.88 * H), wx = max(room.right[3] + gap, 0.4 * W);
  return { kind, tall, regions: { floor: [-0.08 * W, 0, min(0.493 * W, room.left - 0.05 * W), H], floorSize: kind === "ultrawide" ? 0.9 : 1, drum: boxAt(dx, mid, dw, min(0.6 * H, high)), carousel: boxAt(kx, mid, kw, high * 0.8), wall: { frame: [wx, 0, W, H], size: min(high * 0.72, ((W - wx) * 0.46) / 0.7067), top: room.nav, end: H } } };
}

// ---- how far to scroll: [screens scrolled, place in the story]. Movement gets room, standing still gets little ----
const WIDE = [[0, 0], [1.3, 1.3], [1.75, 1.76], [3.35, 3.8], [4.2, 5.95], [5.95, 8.5], [6.7, 9.9], [7.45, 10.75], [7.75, 10.98], [8.55, 11.68], [8.9, END]], TALL = [[0, 0], [1.05, 1.3], [1.45, 1.76], [2.75, 3.8], [3.45, 5.95], [4.95, 8.5], [5.55, 9.9], [6.15, 10.75], [6.4, 10.98], [7.05, 11.68], [7.4, END]];
export function pacing(tall) {
  const P = tall ? TALL : WIDE, last = P.length - 1, d = (j) => (P[j + 1][1] - P[j][1]) / (P[j + 1][0] - P[j][0]), slope = P.map((_, i) => (i === 0 ? d(0) : i === last ? 0.4 : (2 * d(i - 1) * d(i)) / (d(i - 1) + d(i)))), SCREENS = P[last][0];
  const paceOf = (s) => { if (s <= 0) return 0; if (s >= SCREENS) return END; let i = 1; while (P[i][0] < s) i++; const [x0, y0] = P[i - 1], [x1, y1] = P[i], h = x1 - x0, t = (s - x0) / h; return (1 + 2 * t) * (1 - t) ** 2 * y0 + t * (1 - t) ** 2 * h * slope[i - 1] + t * t * (3 - 2 * t) * y1 + t * t * (t - 1) * h * slope[i]; };
  const screensTo = (u) => { let a = 0, b = SCREENS; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (paceOf(m) < u) a = m; else b = m; } return (a + b) / 2; };
  return { SCREENS, paceOf, screensTo };
}
export const LONGEST = [WIDE.at(-1)[0], TALL.at(-1)[0]];
// when each chapter's words come and go, and when each bar at the top fills
export const marks = (tall) => ({ in: tall ? [1.1, 3.4, 7.1, 10.42] : [1.16, 3.62, 7.6, 10.52], out: [tall ? 2.5 : 2.3, 5.66, 9.8, 99], bars: [0.8, 2.9, 6.8, 10.1, END], rest: [0, 1.6, 4.7, 9.3, 11.85] });

// ---- the light: how strong the rays are, and what is in focus (distance, zoom included) ----
export function mood(u, C) {
  const k = clamp; void k; const s = (a, b) => { const t = clamp((u - a) / (b - a)); return t * t * (3 - 2 * t); };
  const parts = [[0, 1000], [1.25, 860 / C.LD[0]], [3.8, 1500 / C.LF[0]], [8.4, 1500 / C.LC[0]], [10.5, 1000], [11.7, 1000]]; let f = parts[0][1]; for (let i = 1; i < parts.length; i++) f = mix(f, parts[i][1], s(i === 1 ? 0.5 : parts[i - 1][0] + (i === 2 ? 0.9 : i === 3 ? 3 : i === 4 ? 1.6 : 0.5), parts[i][0]));
  return { rays: mix(1, 0.32, s(0.05, 0.5)) * (1 - s(1.9, 3.1)), edges: mix(1, 0.35, s(1.9, 3.2)), focus: f };
}
