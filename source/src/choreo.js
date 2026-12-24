// The choreography: where every card is at every place in the story. Own formulas; the proportions were measured on the reference.
//
//   field  ->  drum (Attract)  ->  floor (Engage)  ->  carousel (Convert)  ->  wall, which pans to the email (Retain)
//
// u = place in the story, 0 ... END. Same u, same picture, forwards and backwards. How much scrolling a place takes: paceOf() in compose.js.
// Coordinates: px from the middle, y up, z towards the viewer; the eye is EYE away. Every card carries its own lens [zoom, shift x, shift y].
//
// Three rules keep the movement calm:
//   1. A flight always aims at a place that is itself moving (a slot of the turning drum), blended with a curve whose speed AND acceleration
//      are zero at both ends. So a card arrives with exactly the speed of its slot: no stop, no jerk.
//   2. Flights are planned on the screen (across, up, size) and in depth separately, so a card can pass in front of others without growing.
//   3. A card slides into the drum along the plane of its own slot, like a page into a file: it cannot cut through its neighbours.
const { PI, sin, cos, min, max, hypot, sqrt, abs, round, exp, log } = Math, RAD = PI / 180;
export const EYE = 1000, END = 12;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const calm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); };      // speed and acceleration 0 at both ends
export const hump = (t) => (t <= 0 || t >= 1 ? 0 : 64 * (t * (1 - t)) ** 3);                                               // 0 -> 1 -> 0, just as calm
export const hash = (i) => { const s = sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

// ---- turning ----
export const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const rotate = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
const X = (a) => [sin(a / 2), 0, 0, cos(a / 2)], Y = (a) => [0, sin(a / 2), 0, cos(a / 2)], dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v) => { const n = hypot(...v); return v.map((x) => x / n); };
function axes(x, y, z) { const t = x[0] + y[1] + z[2]; if (t > 0) { const s = 0.5 / sqrt(t + 1); return [(y[2] - z[1]) * s, (z[0] - x[2]) * s, (x[1] - y[0]) * s, 0.25 / s]; } if (x[0] > y[1] && x[0] > z[2]) { const s = 2 * sqrt(1 + x[0] - y[1] - z[2]); return [0.25 * s, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; } if (y[1] > z[2]) { const s = 2 * sqrt(1 + y[1] - x[0] - z[2]); return [(y[0] + x[1]) / s, 0.25 * s, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; } const s = 2 * sqrt(1 + z[2] - x[0] - y[1]); return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, 0.25 * s, (x[1] - y[0]) / s]; }
// from a to b; sign says which way round and stays the same for a whole flight (choosing it anew each frame makes cards jump)
export function slerp(a, b, t, sign = dot4(a, b) < 0 ? -1 : 1) { const d = clamp(dot4(a, b) * sign, -1, 1), o = Math.acos(d), k = sin(o), p = k < 1e-4 ? 1 - t : sin((1 - t) * o) / k, r = k < 1e-4 ? t : sin(t * o) / k, q = [0, 1, 2, 3].map((i) => p * a[i] + sign * r * b[i]), n = hypot(...q) || 1; return q.map((x) => x / n); }

// ---- a card, and how it is seen ----
export const card = (at, q, size, bend = 0, lens = [1, 0, 0], more = {}) => ({ at, q, size, bend, axis: 0, flutter: 0, phase: 0, lens, clip: 0, alpha: 1, haze: 0, ao: 0, ...more });
// a card shows the same picture on both sides: turned over it looks the same, and may have a shorter way to go
const over = (c) => ({ ...c, q: qMul(c.q, [0, 1, 0, 0]), bend: -c.bend, axis: -c.axis, flutter: -c.flutter, ao: -c.ao });

export function choreography({ W, H, frame, regions, tall, soft }) {
  const hw = W / 2, hh = H / 2;
  const seen = (c) => { const D = (EYE - c.at[2]) / c.lens[0], k = EYE / D; return { X: c.at[0] * k + c.lens[1] * hw, Y: c.at[1] * k + c.lens[2] * hh, D, S: c.size * k }; };
  const put = (c, X_, Y_, D, S, lens) => { const k = D / EYE; return { ...c, at: [(X_ - lens[1] * hw) * k, (Y_ - lens[2] * hh) * k, EYE - D * lens[0]], size: S * k, lens }; };
  // one flight, at its moment t: a and b are where the card would be now in the shape it leaves and in the shape it goes to
  function fly(a, b, t, o) {
    if (t <= 0) return a; if (t >= 1) return b;
    const A = seen(a), B = seen(b), s = calm(0, o.arrive ?? 1, t), h = hump(t), v = [B.X - A.X, B.Y - A.Y], near = 1 - (o.lane ?? 0) * h;
    const lens = [a.lens[0] ** (1 - s) * b.lens[0] ** s, mix(a.lens[1], b.lens[1], s), mix(a.lens[2], b.lens[2], s)], arc = (o.arc ?? 0) * h;
    const c = put(b, mix(A.X, B.X, s) + v[1] * arc, mix(A.Y, B.Y, s) - v[0] * arc, near / mix(1 / A.D, 1 / B.D, s), exp(mix(log(A.S), log(B.S), s)), lens);
    c.q = slerp(a.q, b.q, calm(o.turn?.[0] ?? 0, o.turn?.[1] ?? 1, t), o.sign); c.bend = mix(a.bend, b.bend, s); c.axis = mix(a.axis, b.axis, s); c.haze = mix(a.haze, b.haze, s); c.ao = mix(a.ao, b.ao, s * s); c.alpha = mix(a.alpha, b.alpha, s); c.clip = a.clip || b.clip; c.fly = h;
    return c;
  }
  // paper in the air: it bends against the way it goes, a little late, and sways. at(u) = the flight itself
  const paper = (c, at, u, id) => { if (!c.fly) return c; const e = 0.012, p = at(u - 0.02 - e), n = at(u - 0.02 + e), nz = rotate(c.q, [0, 0, 1]), k = EYE / (EYE - c.at[2]) / (2 * e), v = [0, 1, 2].map((i) => (n.at[i] - p.at[i]) * k), press = dot(v, nz) / (3.1 * H), rush = hypot(...v) / (3.1 * H), w = c.fly; c.bend = clamp(c.bend - w * 0.95 * Math.tanh(press), -1.25, 1.25); c.flutter = w * 0.05 * Math.tanh(rush) * sin(u * 15 + id * 2.4); c.phase = id * 1.7 + u * 9; return c; };
  // which side up and which way round gives a flight the least turning, looked at half way
  const easiest = (a, b) => { let best = null; for (const flip of [false, true]) { const q = flip ? over(b).q : b.q, d = dot4(a.q, q); if (!best || abs(d) > best.d + 0.02) best = { d: abs(d), flip, sign: d < 0 ? -1 : 1 }; } return best; };

  // ---- 1. the drum: leans 22 degrees towards us, 245 degrees round per unit of story ----
  let plan = null; const LEAN = X(22 * RAD), TURN = 245, OFF = 85, r = 216, SHEET = 0.9435 * r, PEEL = 1.72, FOR = 0.66, warp = (u) => (u > 1.55 ? u : 1.55 - (1.55 - u) * 0.72);
  // ---- 2. the floor: rows of cards on a tilted plane that slide against each other ----
  const N = unit([0.083, 0.794, 0.602]), A = unit([0.851, 0.258, -0.458]), B = cross(N, A), PLANE = -601.8, FLAT = axes(A, B, N), SHIFT = [0.41, 0.27, 0.1, 0.12, -0.38, 0.44, -0.4];
  const box = regions.floor, BIG = max(1, sqrt(W * H) / 1138), LF = [2 * BIG, (box[0] + box[2]) / W - 1, 1 - (box[1] + box[3]) / H], tight = tall || W / H < 1.45; let fs = (0.226 * sqrt(W * H) * (regions.floorSize ?? 1)) / BIG, da, db; const a0 = (PLANE / N[2]) * A[2], b0 = (PLANE / N[2]) * B[2], bw = ((box[2] - box[0]) / W) * 0.99, bh = ((box[3] - box[1]) / H) * 0.99;
  const point = (a, b) => [0, 1, 2].map((i) => N[i] * PLANE + A[i] * a + B[i] * b), slide = (row, u) => (row & 1 ? 1 : -1) * (fs / 258) * 72 * max(0, min(u, 6.25) - 4.2) ** 2;
  const shows = (a, b) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const i of [-0.36, 0.36]) for (const j of [-0.5, 0.5]) { const p = point(a + i * fs, b + j * fs), d = EYE - p[2]; if (d < 60) return false; const x = (4 * BIG * EYE * p[0]) / (d * W), y = (4 * BIG * EYE * p[1]) / (d * H); x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); } return x1 > -bw && x0 < bw && y1 > -bh && y0 < bh; };
  // as many cards as the frame needs, but never more than 50: larger cards instead
  let slots = []; for (;;) { slots = []; da = 0.8075 * fs; db = 1.1 * fs; for (let j = -5; j <= 7; j++) for (let i = -11; i <= 11; i++) { const a = a0 + (i + SHIFT[(j + 14) % 7]) * da, b = b0 + j * db; if (shows(a, b) || shows(a + slide(j + 8, 5.9), b)) slots.push({ a, b, row: j + 8 }); } if (slots.length <= 50) break; fs *= 1.03; }
  slots.sort((p, q) => q.b - p.b || p.a - q.a); const n = slots.length, gap = 360 / n, leave = (i) => PEEL + (i * gap) / TURN;
  const lie = (i, u) => { const s = slots[i]; return card(point(s.a + slide(s.row, u), s.b), FLAT, fs, 0, LF, { clip: 1 }); };
  // its picture of the drum: zoomed so that its outline fills the room beside (or above) the words
  const blade0 = (i, u, lens) => { const f = OFF + TURN * (warp(u) - leave(i)), a = min(f, 92) * RAD, R = r * (1 + 0.72 * calm(25, 88, f)); return card([R * sin(a), -R * cos(a) * sin(22 * RAD), R * cos(a) * cos(22 * RAD)], qMul(LEAN, Y(a - PI / 2)), SHEET, 0.44 - 0.12 * hash(i), lens, { ao: 0.42 * (1 - smooth(40, 88, f)), away: f }); };
  const outline = (cards) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const c of cards) for (const i of [-0.3534, 0.3534]) for (const j of [-0.5, 0.5]) { const v = rotate(c.q, [i * c.size, j * c.size, 0]), k = EYE / (EYE - c.at[2] - v[2]), x = (c.at[0] + v[0]) * k, y = (c.at[1] + v[1]) * k; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); } return [x0, y0, x1, y1]; };
  const fit = (cards, room, most = 9) => { const [x0, y0, x1, y1] = outline(cards), z = min((room[2] - room[0]) / (x1 - x0), (room[3] - room[1]) / (y1 - y0), most); return [z, ((room[0] + room[2]) / 2 - hw - (z * (x0 + x1)) / 2) / hw, (hh - (room[1] + room[3]) / 2 - (z * (y0 + y1)) / 2) / hh]; };
  const all = [...Array(n).keys()], LD = fit(all.map((i) => blade0(i, 1.3, [1, 0, 0])), regions.drum);
  const lensD = (u) => { const e = calm(PEEL + (tight ? 0.42 : 0.12), tight ? 4.05 : 3.95, u); return [LD[0] ** (1 - e) * LF[0] ** e, mix(LD[1], LF[1], e), mix(LD[2], LF[2], e)]; }, blade = (i, u) => blade0(i, u, lensD(u));

  // ---- 3. the carousel: a leaning hoop of twelve; the lowest and right-most cards of the floor go there, one after the other ----
  const UP = unit([-0.136, 0.969, 0.208]), FRONT = unit([0, 0, 1].map((v, i) => v - UP[i] * UP[2])), SIDE = cross(UP, FRONT), HOOP = axes(SIDE, UP, FRONT), DEEP = -1315.6, RING = 12, JOIN = 6.98, GAP = 30 / 217, SWING = 0.92;
  let spin = 0; const wheel = (u) => { const a = 8.5, b = 9.1, t = clamp((u - a) / (b - a)); return 217 * min(u, a) + (b - a) * (217 * t + (24 - 217) * (t ** 3 - t ** 4 / 2)) + 24 * max(0, u - b) + spin * calm(8.55, 8.95, u); }, angle = (j, u) => -41.8 + wheel(u) - wheel(JOIN + j * GAP);
  const hoop0 = (f, lens) => { const a = f * RAD; return card([0, 1, 2].map((i) => (i === 2 ? DEEP : 0) + 1000 * (FRONT[i] * cos(a) + SIDE[i] * sin(a))), qMul(HOOP, Y(a)), 518.7, -0.366, lens); };
  const LC = fit(Array.from({ length: 48 }, (_, i) => hoop0(i * 7.5, [1, 0, 0])), regions.carousel), hoop = (f) => hoop0(f, LC);
  const look = (i) => { const p = point(slots[i].a, slots[i].b), d = EYE - p[2]; return [p[0] / d / W, p[1] / d / H]; }, low = (i) => look(i)[1];
  const ranked = all.slice().sort((a, b) => look(b)[0] + 0.55 * look(b)[1] - look(a)[0] - 0.55 * look(a)[1]); let chosen = [], seat = new Map();
  // no picture twice in the carousel, and never the email: that one has its own moment at the end
  function choose() { const seen_ = new Set([15]), take = []; for (const i of ranked) { const p = plan?.[i]?.own?.picture ?? -1; if (p >= 0 && seen_.has(p)) continue; if (p >= 0) seen_.add(p); take.push(i); if (take.length === RING) break; } chosen = take.sort((a, b) => low(a) - low(b)); seat = new Map(chosen.map((i, j) => [i, j])); }

  // ---- 4. the wall: columns of large cards. The carousel's twelve cards fly to the places around the middle, everything else waits outside the frame.
  // Then the wall moves on as one body: it steps back, turns a little, its columns slide one after the other, and it closes in on the email.
  const OPEN = 10, LAND4 = 0.62, WAIT4 = 0.03, PAN = [10.98, 11.66], wall = regions.wall, SZ = wall.size, CW = SZ * 0.7067 * 1.03, RH = SZ * 1.021, wf = wall.frame, LW = [1, (wf[0] + min(wf[2], W)) / W - 1, 1 - (max(wf[1], wall.top) + min(wf[3], wall.end)) / H], lift = (c) => (c === 0 ? 0 : c === 1 ? -0.18 : c === -1 ? 0.28 : hash(c + 40) - 0.5), MAILS = [1, 2];
  const cells = []; for (let c = -5; c <= 6; c++) for (let q = -4; q <= 6; q++) cells.push([c, q]); const keyOf = (c, q) => (c + 5) * 11 + q + 4;
  const pane = (c, q, u) => {
    const t = clamp((u - PAN[0]) / (PAN[1] - PAN[0])), h = hump(t), e = calm(0, 0.94, t), k = 1 - 0.3 * h, late = 0.05 * (c - 1), slide = calm(0.03 + max(0, late), 0.97 + min(0, late), t) * (MAILS[1] + lift(1)), x = (c - MAILS[0] * e) * CW * k, y = (lift(c) + q - slide) * RH * k, yaw = -0.2 * h, pitch = 0.1 * h, f = qMul(X(-pitch), Y(yaw));
    return card(rotate(f, [x, y, 0]), f, SZ * k, 0, LW, { clip: 1 });
  };
  const inFrame = (c, m = 0) => { const v = seen(c), a = 0.36 * v.S * 1.12 + m, b = 0.5 * v.S * 1.12 + m; return v.X + hw + a > wf[0] && v.X + hw - a < W && hh - v.Y + b > 0 && hh - v.Y - b < min(H, wf[3]); };
  let home = new Map(), into = [], fill = new Map();
  function hang() {          // who goes where: the card in front takes the middle, the others the nearest place that is free
    const u = OPEN + 0.25, now = all.slice(0, RING).map((_, j) => seen(hoop(angle(j, u)))), front = now.reduce((b, v, j) => (v.D < now[b].D ? j : b), 0), free = new Set(now.keys()); home = new Map([[keyOf(0, 0), front]]); free.delete(front);
    const spots = cells.filter(([c, q]) => c || q).map(([c, q]) => ({ k: keyOf(c, q), v: seen(pane(c, q, u)) })).sort((a, b) => hypot(a.v.X - LW[1] * hw, a.v.Y - LW[2] * hh) - hypot(b.v.X - LW[1] * hw, b.v.Y - LW[2] * hh)).slice(0, RING - 1), pairs = []; for (const s of spots) for (const j of free) pairs.push([hypot((now[j].X - LW[1] * hw) * 1.6 - (s.v.X - LW[1] * hw), (now[j].Y - LW[2] * hh) * 1.6 - (s.v.Y - LW[2] * hh)), s.k, j]);
    for (const [, k, j] of pairs.sort((a, b) => a[0] - b[0])) if (free.has(j) && !home.has(k)) { home.set(k, j); free.delete(j); }
    into = []; for (const [c, q] of cells) { const j = home.get(keyOf(c, q)); if (j === undefined) continue; const start = OPEN + WAIT4 * min(6, 2 * hypot(c, q)), m = start + LAND4 * 0.45; into[j] = { c, q, start, ...easiest(side3(j, hoop(angle(j, m))), pane(c, q, m)) }; }
  }

  // ---- the plan of the first gathering. field = the opening's cards as they hang in the air ----
  // Measured on the reference (40 cards, every 25 px of scroll): two places take cards in while the drum turns past them.
  //   right, in front: new cards rise from below the screen, one after the other, each into the slot next to the last one and in front of it;
  //   left: the cards that hang in the air, taken from left to right, each behind the last one. The few furthest right wait and slip in at the back.
  // Neighbours follow each other, so cards hardly ever have to pass. A card is about as large as its slot all the way.
  const LAND = [0.5, 1.25], centre = () => [LD[1] * hw, LD[2] * hh], round_ = (f) => ((((f + 180) % 360) + 360) % 360) - 180, SPEED = TURN * 0.72, SPAN = (LAND[1] - LAND[0]) * SPEED, LEFT = [-72, -157], MEET = LEFT[0] + SPAN;      // MEET: where the two rows close the drum, in front
  function gathering(field) {
    const [cx, cy] = centre(), plan = Array(n), S0 = SHEET * LD[0], rx = r * LD[0], ends = all.map((i) => ({ i, e: round_(OFF + TURN * (warp(LAND[1]) - leave(i))) })), time = (s) => mix(LAND[0], LAND[1], s);
    const left = ends.filter(({ e }) => e <= MEET && e > LEFT[1]).sort((p, q) => q.e - p.e), right = ends.filter((x) => !left.includes(x)).map((x) => ({ ...x, e: x.e < MEET ? x.e + 360 : x.e })).sort((p, q) => q.e - p.e), wide = 360 + LEFT[1] - MEET;
    left.forEach((x) => (x.u = time((MEET - x.e) / (MEET - LEFT[1])))); right.forEach((x) => (x.u = time((MEET + wide - x.e) / wide)));
    const own = field.slice().sort((p, q) => seen(p).X - seen(q).X), late = own.splice(own.length - min(3, round(own.length * 0.15))), some = min(own.length, left.length - 2); while (own.length > some) late.unshift(own.pop());
    const give = (x, a, c0, takes) => { const t1 = x.u, t0 = max(0.1, t1 - takes), b = blade(x.i, t1 - 0.15), v = seen(a); plan[x.i] = { a, t0, t1, own: c0, up: clamp((v.Y - cy) / S0, -1, 1), ...easiest(a, b) }; };
    // from beyond the edge: nearly in the position of its slot already, only tipped a little
    const outside = (x, X_, Y_, k) => { const b = blade(x.i, x.u - 0.1), h = hash(x.i + 3) - 0.5, tip = qMul([0, 0, sin(0.16 * h + 0.06), cos(0.16 * h + 0.06)], X(0.22 + 0.2 * h)); return put(card([0, 0, 0], qMul(tip, b.q), 1, b.bend * 0.8), X_, Y_, EYE, S0 * k, [1, 0, 0]); };
    // left row: the hanging cards from left to right, new ones evenly in between; those come from below on the left, then from the left, then from above
    let lag = 0; const every = left.length / max(1, own.length), at_ = new Map(own.map((c, i) => [Math.floor((i + 0.5) * every), c]));
    left.forEach((x, k) => { const c = at_.get(k); if (c) return give(x, c, c, 0.5);
      const straggler = lag < 2 && x.e < -38 - 34 * lag; if (straggler) { x.u = [1.2, 1.13][lag++]; return give(x, outside(x, -hw - 0.6 * S0, cy + (lag > 1 ? 0.9 : -0.35) * S0, 1), null, 0.66); }      // two come late, from the left edge, when the drum already stands
      const s = k / left.length, a = (-128 - 170 * s) * RAD, m = 0.62 * S0, w = hw + m, h = hh + m, d = 1 / max(abs(cos(a)) / w, abs(sin(a)) / h); give(x, outside(x, cos(a) * d, sin(a) * d, 0.92), null, 0.6); });
    // right row: the ones that waited go to the back, the rest rises from below, starting further and further to the left
    right.forEach((x, k) => { const j = k - 1, c = j >= 0 && j < late.length * 2 && j % 2 === 0 ? late[late.length - 1 - j / 2] : null; if (c) { x.u = 1.24 - 0.06 * (late.length - 1 - j / 2); return give(x, c, c, 0.46); } const s = k / right.length, X_ = cx + rx * (1.45 - 2.5 * sqrt(s)); give(x, outside(x, clamp(X_, -hw - 0.3 * S0, hw + 0.4 * S0), -hh - 0.62 * S0, 0.84), null, 0.62); });
    return plan;
  }
  // a slot, pulled out of the drum within its own plane (up or down, and a little outwards): that is where a card aims at first, so it can't cut through a neighbour
  const AXIS = [0, cos(22 * RAD), sin(22 * RAD)], rail = (i, u, out, up) => { const c = blade(i, u); if (out > 0) c.at = c.at.map((x, k) => x * (1 + 0.35 * out) + AXIS[k] * up * SHEET * 0.9 * out); return c; };
  let tips = all.map(() => ({ flip: false, sign: 1 })), joins = [], pics = all.map((i) => (i * 5 + 2) % 16);
  const side1 = (i, c) => (plan?.[i]?.flip ? over(c) : c), side2 = (i, c) => (tips[i].flip ? over(c) : c), side3 = (j, c) => (joins[j].flip ? over(c) : c);
  function decide() { choose();       // which side up every card lands, for the rest of the story
    tips = all.map((i) => { const t = leave(i) + FOR * 0.45; return easiest(side1(i, blade(i, t)), lie(i, t)); }); joins = chosen.map((i, j) => { const t = JOIN + j * GAP - SWING * 0.45; return easiest(side2(i, lie(i, t)), hoop(angle(j, t))); });
  }
  // pictures stay with their cards. Cards caught from the opening keep theirs; the others get one that none of their neighbours has
  const FEED = 16, MAIL = 15; function paint() {
    const got = all.map((i) => (plan?.[i]?.own ? plan[i].own.picture : -1)), used = Array(FEED).fill(0), ring = new Set(chosen.map((i) => got[i])); used[MAIL] = 1.5; got.forEach((p) => p >= 0 && used[p]++);
    const close = (i) => { const s = slots[i], out = [(i + 1) % n, (i + n - 1) % n, (i + 2) % n, (i + n - 2) % n]; slots.forEach((t, k) => k !== i && abs(t.b - s.b) < 1.2 * db && abs(t.a - s.a) < 1.7 * da && out.push(k)); const j = seat.get(i); if (j !== undefined) for (const d of [1, 2, RING - 1, RING - 2]) out.push(chosen[(j + d) % RING]); return out; };
    for (const i of [...chosen, ...all]) if (got[i] < 0) { const sits = seat.has(i), taken = new Set(close(i).map((k) => got[k])); let best = -1, least = 1e9; for (let k = 0; k < FEED; k++) { const p = (i * 5 + 2 + k * 7) % FEED; if (sits && p === MAIL) continue; const cost = (sits && ring.has(p) ? 200 : 0) + used[p] + (taken.has(p) ? 50 : 0) + k * 0.01; if (cost < least) { least = cost; best = p; } } got[i] = best; used[best]++; if (sits) ring.add(best); }
    pics = got; hang(); fill = new Map(); for (const [k, j] of home) fill.set(k, pics[chosen[j]]); fill.set(keyOf(...MAILS), MAIL); const count = Array(FEED).fill(0); for (const v of fill.values()) count[v]++;
    for (const [c, q] of cells.slice().sort((a, b) => hypot(a[0] - 1, a[1] - 2) - hypot(b[0] - 1, b[1] - 2))) { if (fill.has(keyOf(c, q))) continue; let best = 0, least = 1e9; for (let k = 0; k < MAIL; k++) { const p = (keyOf(c, q) * 7 + k) % MAIL; let cost = count[p] + k * 0.01; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (abs(c + a) <= 6 && fill.get(keyOf(c + a, q + b)) === p) cost += 12 / (abs(a) + abs(b)); if (cost < least) { least = cost; best = p; } } fill.set(keyOf(c, q), best); count[best]++; }
  }
  decide(); paint();

  // ---- everything on the screen at u, before anybody decides who is in front ----
  const gatherAt = (i, u) => { const p = plan[i], t = clamp((u - p.t0) / (p.t1 - p.t0)); if (t <= 0) return p.a; const to = side1(i, rail(i, u, 1 - calm(0.35, 1, t), p.up)); if (t >= 1) return to; const c = fly(p.a, to, t, { arc: 0.1, turn: [0.04, 0.9], lane: 0.06, sign: p.sign }); return c; };
  const peelAt = (i, u) => { const t = (u - leave(i)) / FOR; return t <= 0 ? side1(i, blade(i, u)) : fly(side1(i, blade(i, u)), side2(i, { ...lie(i, u), lens: u < 4.05 ? lensD(u) : LF }), t, { arc: 0.24, lane: 0.05, turn: [0.02, 0.92], sign: tips[i].sign }); };
  const joinAt = (i, j, u) => { const t = (u - JOIN - j * GAP + SWING) / SWING; return t <= 0 ? side2(i, lie(i, u)) : fly(side2(i, lie(i, u)), side3(j, hoop(angle(j, u))), t, { arc: 0.2, lane: 0.1, turn: [0.05, 0.96], sign: joins[j].sign }); };
  const hangAt = (j, u) => { const p = into[j], t = clamp((u - p.start) / LAND4), to = pane(p.c, p.q, u); return fly(side3(j, hoop(angle(j, u))), p.flip ? over(to) : to, t, { arc: 0.1, lane: 0.12, turn: [0.02, 0.94], sign: p.sign }); };
  function at(u) {
    const out = [], add = (c, id, picture, extra_) => { if (c.alpha > 0.004 && c.size > 0.5) { c.id = id; c.picture = picture; if (extra_) Object.assign(c, extra_); out.push(c); } };
    if (u < 1.7) { if (plan) for (const i of all) { const p = plan[i], c = paper({ ...gatherAt(i, u) }, (x) => gatherAt(i, x), u, i); add(c, i, pics[i], p.own ? { own: p.own, t: clamp((u - p.t0) / (p.t1 - p.t0)) } : undefined); } else for (const i of all) add(blade(i, u), i, pics[i]); }
    else if (u < 6) { for (const i of all) add(paper({ ...peelAt(i, u) }, (x) => peelAt(i, x), u, i), i, pics[i]); }
    else if (u < OPEN) for (const i of all) {
      const j = seat.get(i); if (j !== undefined) { const c = paper({ ...joinAt(i, j, u) }, (x) => joinAt(i, j, x), u, i); c.clip = u < 6.75 ? c.clip : 0; add(c, i, pics[i]); continue; }
      if (u > 7.5) continue; const e = calm(6.3, 7.62, u), c = side2(i, lie(i, u)); c.lens = [LF[0] * exp(-1.75 * e), LF[1], LF[2]]; c.haze = 0.3 * smooth(6.8, 7.4, u); c.alpha = 1 - smooth(7.14, 7.46, u);   // the cards left over go away together, as one sheet, in full colour; they fade only when they are small
      add(c, i, pics[i], { deep: 1 });
    }
    else for (const [c, q] of cells) {
      const k = keyOf(c, q), j = home.get(k); if (j !== undefined && u < into[j].start + LAND4) { const g = (x) => hangAt(j, x); add(paper({ ...g(u) }, g, u, chosen[j]), chosen[j], fill.get(k)); continue; }
      let p = pane(c, q, u); if (j === undefined) { const e = 1 - calm(OPEN + 0.12, OPEN + LAND4 + 0.16, u); if (e > 0) { const v = [c - 0, q + lift(c)], n_ = hypot(v[0], v[1] * 1.4) || 1; p.at = [p.at[0] + (v[0] / n_) * e * W * 0.9, p.at[1] + ((v[1] * 1.4) / n_) * e * H * 0.9, 0]; } }
      if (j !== undefined && into[j].flip) p = over(p); if (inFrame(p)) { if (k === keyOf(...MAILS)) p.focus = 1; add(p, j === undefined ? 200 + k : chosen[j], fill.get(k)); }
    }
    return out;
  }
  const cut = (u) => {
    if (u > 8) { const e = calm(OPEN + 0.05, OPEN + (tall ? 0.5 : 0.62), u); return tall ? [-60, -60, W + 60, mix(H * 1.3, wf[3], e)] : [mix(-0.3 * W, wf[0], e), -60, W + 60, H + 400]; }
    const e = u < 5 ? calm(tall ? 2.95 : 3.0, tall ? 3.55 : 3.85, u) : 1 - calm(6.02, 6.6, u); return tall ? [-60, -60, W + 60, mix(H * 1.35, box[3], e)] : [-60, -60, mix(W * 1.3, box[2], e), H + 400];
  };
  return { n, r, at, seen, cut, LD, LC, LF, get chosen() { return chosen; }, centre, LAND, OPEN, PAN,
    // between these places cards cross each other, so who is in front is worked out beforehand (order.js); in between plain depth is enough
    busy: [[0.1, leave(n - 1) + FOR + 0.02], [6.02, JOIN + (RING - 1) * GAP + 0.02], [OPEN, OPEN + 6 * WAIT4 + LAND4 + 0.02]],
    gather(field) { plan = field ? gathering(field) : null; decide(); paint(); }, get plan() { return plan; }, get spin() { return spin; }, set spin(v) { spin = v; }, soft };
}
