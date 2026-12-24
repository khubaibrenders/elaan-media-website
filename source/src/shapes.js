// The scroll story: four shapes for the four promises (drum, floor, carousel, wall of cards). Own formulas.
// u = place in the story, 0 (opening) to 12; paceOf() below says how much scrolling that takes. Same u, same picture, forwards and backwards. Coordinates: px from the middle, y up, z towards the viewer; the eye is 1000 away.
const { PI, sin, cos, min, max, hypot, sqrt, abs, floor, ceil, round } = Math, RAD = PI / 180;
export const EYE = 1000, END = 12, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, inOut = (x) => ((x = clamp(x)) < 0.5 ? 4 * x ** 3 : 1 - 4 * (1 - x) ** 3), hash = (i) => { const s = sin(i * 127.1 + 11.7) * 43758.5453; return s - floor(s); };
export const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
// turns a card about a point deep in the picture: yaw, then pitch
export function turned(at, q, yaw, pitch, deep) { const y = [0, sin(yaw / 2), 0, cos(yaw / 2)], x = [sin(pitch / 2), 0, 0, cos(pitch / 2)], cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch), z = at[2] - deep, a = at[0] * cy + z * sy, b = z * cy - at[0] * sy; return { at: [a, at[1] * cp - b * sp, deep + at[1] * sp + b * cp], q: qMul(qMul(x, y), q) }; }
const Y = (a) => [0, sin(a / 2), 0, cos(a / 2)], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v) => { const n = hypot(...v); return v.map((x) => x / n); };
const axes = (x, y, z) => { const t = x[0] + y[1] + z[2]; if (t > 0) { const s = 2 * sqrt(t + 1); return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; } return x[0] > y[1] && x[0] > z[2] ? ((s) => [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s])(2 * sqrt(1 + x[0] - y[1] - z[2])) : y[1] > z[2] ? ((s) => [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s])(2 * sqrt(1 + y[1] - x[0] - z[2])) : ((s) => [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s])(2 * sqrt(1 + z[2] - x[0] - y[1])); };
export function slerp(a, b, t) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } const o = Math.acos(min(1, d)), k = sin(o), p = k < 1e-4 ? 1 - t : sin((1 - t) * o) / k, r = k < 1e-4 ? t : sin(t * o) / k, q = a.map((x, i) => p * x + s * r * b[i]), n = hypot(...q); return q.map((x) => x / n); }
// a card: place, turn, size, paper bend, its own camera (zoom, shift x, shift y in half screens), clip (0 none, 1 floor, 2 grid), alpha
const card = (at, q, size, bend, lens, clip = 0, alpha = 1, axis = 0) => ({ at, q, size, bend, axis, lens, clip, alpha });
export function between(a, b, e, up = 0) { const s = sin(PI * e), g = (i) => mix(a.lens[i], b.lens[i], e); return { at: [0, 1, 2].map((j) => mix(a.at[j], b.at[j], e) + (j === 1 ? s * up : 0)), q: slerp(a.q, b.q, e), size: mix(a.size, b.size, e), bend: mix(a.bend, b.bend, e), axis: mix(a.axis, b.axis, e), lens: [a.lens[0] ** (1 - e) * b.lens[0] ** e, g(1), g(2)], clip: a.clip || b.clip, alpha: mix(a.alpha, b.alpha, e) }; }

const TILT = [sin(11 * RAD), 0, 0, cos(11 * RAD)], TURN = 245, OUT = 85;                                          // drum: leans 22°, turns 245° per screen of scroll
const N = unit([0.083, 0.794, 0.602]), A = unit([0.851, 0.258, -0.458]), B = cross(N, A), PLANE = -601.8, FLAT = axes(A, B, N), BACK = qMul(FLAT, Y(PI)), STAGGER = [0.41, 0.27, 0.1, 0.12, -0.38, 0.44, -0.4];   // floor
const UP = unit([-0.136, 0.969, 0.208]), FRONT = unit([0, 0, 1].map((v, i) => v - UP[i] * UP[2])), SIDE = cross(UP, FRONT), DEEP = -1315.6, HOOP = axes(SIDE, UP, FRONT), RING = 12, JOIN = 6.97, GAP = 30 / 217;       // carousel
const wheel = (u) => { const a = 8.45, b = 8.95, t = clamp((u - a) / (b - a)); return 217 * min(u, a) + (b - a) * (217 * t + (26.6 - 217) * (t ** 3 - t ** 4 / 2)) + 26.6 * max(0, u - b); };              // fast while cards join, then slow
const COL = 1030, ROW = 1445.3, SIZE = 1415.3, GRID = 10.02, LAND = 0.56, PAN = [10.84, 11.42], shift = (c) => (c === 0 ? 0 : c === 1 ? -0.1776 : c === -1 ? 0.278 : hash(c + 40) - 0.5) * ROW;                       // grid
// when the words come and go (upright and wide screens) and when each bar at the top fills
export const MARKS = { in: { tall: [0.95, 3.12, 6.95, 10.26], wide: [0.95, 3.42, 7.2, 10.26] }, out: [2.42, 6.27, 9.98, 99], bars: [0.75, 2.8, 6.75, 10.05, 12] };
// scrolling to place: [screens scrolled, place]. Where nothing new happens the story moves on faster; smooth in between (monotone cubic)
const PACE = [[0, 0], [1.15, 1.5], [1.95, 2.3], [2.95, 4], [3.85, 5.7], [5.1, 8.3], [6.1, 9.9], [6.95, 11.3], [7.8, 12]];
export const SCREENS = PACE.at(-1)[0];
const SLOPE = PACE.map((_, i) => { const d = (j) => (PACE[j + 1][1] - PACE[j][1]) / (PACE[j + 1][0] - PACE[j][0]); if (i === 0) return d(0); if (i === PACE.length - 1) return 0.35; const a = d(i - 1), b = d(i); return (2 * a * b) / (a + b); });
export function paceOf(s) { if (s <= 0) return 0; if (s >= SCREENS) return END; let i = 1; while (PACE[i][0] < s) i++; const [x0, y0] = PACE[i - 1], [x1, y1] = PACE[i], h = x1 - x0, t = (s - x0) / h; return (1 + 2 * t) * (1 - t) ** 2 * y0 + t * (1 - t) ** 2 * h * SLOPE[i - 1] + t * t * (3 - 2 * t) * y1 + t * t * (t - 1) * h * SLOPE[i]; }
export function screensTo(u) { let a = 0, b = SCREENS; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (paceOf(m) < u) a = m; else b = m; } return (a + b) / 2; }                                  // when the words come and go

export function layout(W, H, pictures, nudge = [0, 0], shrink = 1, foot = 0.6 * H) {
  const tall = W / H < 1.1, low = clamp(foot / H - 0.045, 0.5, 0.68), r = (tall ? min(0.24 * H, 0.3 * W) : min(0.275 * H, 0.3 * W)) * shrink, ds = 0.9435 * r, fs = 0.226 * sqrt(W * H), box = tall ? [0, 0, W, (low + 0.02) * H] : [-0.08 * W, 0, 0.493 * W, H], frame = tall ? [0, 0, W, low * H] : [0.47 * W, 0, W, H], soft = tall ? 0.075 * H : 0.075 * W;
  const middle = (b) => [(b[0] + b[2]) / W - 1, 1 - (b[1] + b[3]) / H], L1 = [1, 0, 0], LD = [1, (2 * nudge[0]) / W, (-2 * nudge[1]) / H], LF = [2, ...middle(box)], fw = frame[2] - frame[0], fh = frame[3] - frame[1], LG = [tall ? min((0.925 * fw) / 1000.6, (1.12 * fh) / SIZE) * 0.62 : min((0.47 * fw) / 1000.6, (0.6 * fh) / SIZE), ...middle(frame)],
    LC = tall ? [1.2 * min((0.925 * fw) / 1000.6, (0.74 * H) / SIZE), 0, 1 - (100 + foot - 0.09 * H) / H] : [min((0.6 * W) / 1000, (1.12 * H) / 1000), 0.42, 0];
  // the floor's places: rows that slide against each other; only what the box can show
  const da = 0.8075 * fs, db = 1.1 * fs, a0 = (PLANE / N[2]) * A[2], b0 = (PLANE / N[2]) * B[2], hw = ((box[2] - box[0]) / W) * 0.97, hh = ((box[3] - box[1]) / H) * 0.97, point = (a, b) => [0, 1, 2].map((i) => N[i] * PLANE + A[i] * a + B[i] * b), slide = (row, u) => (row & 1 ? 1 : -1) * 90 * max(0, min(u, 6.25) - 4.55) ** 2, seen = (a, b) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const i of [-0.36, 0.36]) for (const j of [-0.5, 0.5]) { const p = point(a + i * fs, b + j * fs), d = EYE - p[2]; if (d < 60) return false; const x = (2 * EYE * p[0] * 2) / (d * W), y = (2 * EYE * p[1] * 2) / (d * H); x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); } return x1 > -hw && x0 < hw && y1 > -hh && y0 < hh; };
  let slots = []; for (let j = -4; j <= 6; j++) for (let i = -9; i <= 9; i++) { const a = a0 + (i + STAGGER[(j + 7) % 7]) * da, b = b0 + j * db; if (seen(a, b) || seen(a + slide(j + 8, 5.7), b)) slots.push({ a, b, row: j + 8 }); }
  slots.sort((p, q) => q.b - p.b || p.a - q.a); slots = slots.slice(0, 52); const n = slots.length, gap = 360 / n;
  const leave = (i) => 1.72 + (i * gap) / TURN, warp = (u) => (u > 1.55 ? u : 1.55 - (1.55 - u) * 0.72);
  const blade = (i, u) => { const f = OUT + TURN * (warp(u) - leave(i)), g = 1 + 0.72 * smooth(25, 85, f), a = min(f, 92) * RAD, R = r * g, c = cos(11 * 2 * RAD), s = sin(11 * 2 * RAD); return card([R * sin(a), -R * cos(a) * s, R * cos(a) * c], qMul(TILT, Y(a - PI / 2)), ds, 0.42 - 0.2 * hash(i), [mix(1, 2, inOut((u - 1.85) / 2.1)), mix(LD[1], LF[1], inOut((u - 1.85) / 2.1)), mix(LD[2], LF[2], inOut((u - 1.85) / 2.1))], 1); };
  const lay = (i, u) => { const s = slots[i]; return card(point(s.a + slide(s.row, u), s.b), i % 3 ? BACK : FLAT, fs, 0, LF, 1); };
  // twelve cards at the floor's far right go on to the carousel, the lowest first; the rest shrink away where they lie
  const look = (i) => { const p = point(slots[i].a, slots[i].b), d = EYE - p[2]; return [p[0] / d / W, p[1] / d / H]; }, chosen = slots.map((_, i) => i).sort((a, b) => look(b)[0] + 0.7 * look(b)[1] - look(a)[0] - 0.7 * look(a)[1]).slice(0, RING).sort((a, b) => look(a)[1] - look(b)[1]), seat = new Map(chosen.map((i, j) => [i, j]));
  const hoop = (f) => { const a = f * RAD; return card([0, 1, 2].map((i) => (i === 2 ? DEEP : 0) + 1000 * (FRONT[i] * cos(a) + SIDE[i] * sin(a))), qMul(HOOP, Y(a)), 518.7, -0.366, LC); }, angle = (j, u) => -41.8 + wheel(u) - wheel(JOIN + j * GAP);
  // the card that stands in front when the grid begins becomes the grid's middle
  let front = 0, best = 1e9; for (let j = 0; j < RING; j++) { const a = abs(((angle(j, GRID + 0.1) + 900) % 360) - 180); if (a < best) { best = a; front = j; } }
  const goal = [COL, shift(1) + 2 * ROW], cells = []; for (let c = -4; c <= 6; c++) for (let q = -5; q <= 8; q++) cells.push([c, q]);
  // every carousel card has its own place in the wall: the nearest free one around the middle
  const from = (j) => { const p = hoop(angle(j, GRID + 0.3)), d = EYE - p.at[2]; return [(p.at[0] / d) * LC[0], (p.at[1] / d) * LC[0]]; }, to = ([c, q]) => [(c * COL * LG[0]) / EYE, ((shift(c) + q * ROW) * LG[0]) / EYE], home = new Map([["0,0", front]]), free = new Set([...Array(RING).keys()].filter((j) => j !== front));
  for (const cell of cells.filter(([c, q]) => c || q).sort((a, b) => hypot(...to(a)) - hypot(...to(b))).slice(0, RING - 1)) { const t = to(cell); let pick = -1, least = 1e9; for (const j of free) { const f = from(j), d = hypot(f[0] - t[0], f[1] - t[1]); if (d < least) { least = d; pick = j; } } free.delete(pick); home.set(cell.join(), pick); }
  // the e-mail stands in the middle at the end; no second one next to it: its picture changes places with one from further away
  const at = (c, q) => { const j = home.get(`${c},${q}`); return j !== undefined ? pictures(chosen[j]) : (((c * 5 + q * 7) % 16) + 22) % 16; }, near = [0, 1, 2].flatMap((c) => [0, 1, 2, 3, 4].filter((q) => c !== 1 || q !== 2).map((q) => at(c, q)));
  if (near.includes(15)) { const other = [11, 10, 8, 6, 5, 4, 3, 2, 1, 0, 7, 9, 12, 13, 14].find((n) => !near.includes(n)), raw = pictures; if (other !== undefined) pictures = (i) => { const n = raw(i); return n === 15 ? other : n === other ? 15 : n; }; }
  return { n, tall, box, r, LD,
    marks: { in: MARKS.in[tall ? "tall" : "wide"], out: MARKS.out },
    // the wall's frame opens from the carousel's, and its inner edges are soft
    frame(u) { const e = smooth(GRID, GRID + 0.7, u); return tall ? [-60, -60, W + 60, mix(0.62 * H, frame[3] + 0.4 * soft, e)] : [mix(0.36 * W, frame[0] - 0.4 * soft, e), -60, W + 60, mix(H + 400, H, smooth(11.3, END, u))]; },
    fades: tall ? [[1, soft, 1, 1], [1, soft, 1, 1]] : [[1, 1, soft, 1], [soft, soft * 1.4, 1, 1]],
    floorBox(u) { const e = u < 5 ? (tall ? smooth(2.9, 3.5, u) : smooth(3.2, 3.95, u)) : 1 - smooth(6.22, 6.7, u); return tall ? [-60, -60, W + 60, mix(H * 1.3, box[3] + 0.4 * soft, e)] : [-60, -60, mix(W * 1.15, box[2] + 0.4 * soft, e), H + 400]; },
    drum: blade, pictures: (i) => pictures(i),
    at(u) {
      const out = [], put = (c, picture, key = 0) => c.alpha > 0.004 && c.size > 0.5 && out.push({ ...c, picture, key });
      if (u < 8.7) for (let i = 0; i < n; i++) {
        const j = seat.get(i), e1 = smooth(0, 1, (u - leave(i)) / 0.56); let c = e1 <= 0 ? blade(i, u) : e1 >= 1 ? lay(i, u) : between({ ...blade(i, u), lens: L1 }, { ...lay(i, u), lens: L1 }, e1, 0.45 * r); if (e1 > 0 && u < 4) c.lens = blade(i, u).lens; c.bend += 0.35 * sin(PI * e1);
        if (j !== undefined) { const t = JOIN + j * GAP, e = (u - t + 0.8) / 0.8; if (e >= 1) c = hoop(angle(j, u)); else if (e > 0) { c = between(c, hoop(angle(j, u)), smooth(0, 1, e), 0); c.clip = u < 6.7 ? 1 : 0; c.bend += 0.5 * sin(PI * e); } }
        else { const t = 6.2 + 0.18 * (1 - i / n); if (u > 7.6) continue; if (u > t) { c.lens = [2 * (1 - 0.85 * smooth(t, t + 1.45, u)), LF[1], LF[2]]; c.alpha = 1 - smooth(6.7, 7.2, u); } }
        put(c, pictures(i));
      } else if (u < GRID) for (let j = 0; j < RING; j++) put(hoop(angle(j, u)), pictures(chosen[j]));
      if (u >= GRID) {
        const pan = smooth(PAN[0], PAN[1], u), dip = sin(PI * pan) ** 1.4;
        for (const [c, q] of cells) {
          const j = home.get(`${c},${q}`), k = (c + 5) * 13 + q + 6, e = j === undefined ? 1 : inOut((u - GRID - 0.035 * min(7, 2.2 * hypot(c, q))) / LAND), drift = 0.42 * ROW * smooth(PAN[1] - 0.25, END + 0.6, u) * (c & 1 ? -1 : 1), x = c * COL - goal[0] * pan, y = shift(c) + q * ROW - goal[1] * pan + drift, z = -28.8 - dip * (500 + 1450 * hash(k + 7)), m = (LG[0] * EYE) / (EYE - z);
          if (e >= 1 && abs(x) * m > fw / 2 + 0.36 * SIZE * m || e >= 1 && abs(y) * m > fh / 2 + 0.5 * SIZE * m + 0.4 * soft) continue; let p = card([x, y, z], [0, 0, 0, 1], SIZE, 0, LG, 2); if (e < 1) { p = { ...between(hoop(angle(j, u)), p, e), clip: 2 }; p.bend += 0.25 * sin(PI * e); } else if (j === undefined) p.alpha = smooth(GRID + 0.45, GRID + 0.8, u); put(p, j !== undefined ? pictures(chosen[j]) : c === 1 && q === 2 ? 15 : (((c * 5 + q * 7) % 16) + 22) % 16);
        }
      }
      return out;
    } };
}
