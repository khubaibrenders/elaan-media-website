// Élaan's card field: the approved burst simulation (recreations/logo-burst-v2/burst.js) with four changes of our own:
// the centre can sit anywhere (frame.cx, cy), the ring can be larger (frame.ring), cards stay nearly upright so their words can be
// read, and they can leave in waves (tune.wave = cards per wave) instead of one by one.
//
// The idea: nothing "explodes". One steady fountain of cards climbs out of a ring, rolls over its lip and drifts outwards.
// During the first 2.5 seconds its clock runs up to 6 times faster and it is fed 1.8 times as often: that is the burst.
export const EYE = 1000;                                      // distance camera → picture plane, px
export const RULES = {
  golden: Math.PI * (3 - Math.sqrt(5)), jitter: 0.1,         // each card leaves 137.5° further round the ring (± 0.1 rad)
  card: 325, ringScale: 0.55,                                // card's long side; the ring sits further away: seen at 0.55
  lip: (50 * Math.PI) / 180, nearest: [0.7, 1.2],            // where it lets go of the lip; how close it finally comes
  boost: 6, boostFor: 2.5, feed: 1.8, feedUntil: 2.6, firstCard: 0.6, freeEase: 0.4,
  pace: { root: 0.6, soft: 0.35 },
  air: { flow: 1000, gusts: 0.35, pull: 1.6, eddy: 0.22, spin: 2.6, size: 620 },
  push: { min: 190, share: 0.42, base: 1950, perSpeed: 4.4, along: 4.8, cap: 2000 },
};
const { sin, cos, PI, hypot, sqrt, abs, exp, min, max, floor, atan2, tanh } = Math, TAU = 2 * PI;
export const clamp = (x, a, b) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const random = (seed) => { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// vectors and quaternions [x, y, z, w]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => times(a, 1 / max(1e-12, sqrt(dot(a, a))));
export const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qUnit = (q) => { const l = hypot(...q); return q.map((v) => v / l); };
const qTurn = (v) => { const a = sqrt(dot(v, v)); return a < 1e-9 ? [0, 0, 0, 1] : [...times(v, sin(a / 2) / a), cos(a / 2)]; };
const qMix = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; return qUnit(a.map((v, i) => v * (1 - t) + b[i] * s * t)); };
export const rotate = (q, v) => { const t = times(cross(q, v), 2), u = cross(q, t); return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]]; };
// a damped spring, implicit: stable at any step
export const spring = (s, force, dt, omega, damp) => { const v = (s.v + (force - omega * omega * s.x) * dt) / (1 + 2 * damp * omega * dt); return { x: s.x + v * dt, v: clamp(v, -1e5, 1e5) }; };

// ---- sizes that follow the window ----
export const scaleOf = (f) => clamp(min(f.width, f.height) / 900, 0.55, 1.15);
export const cardSize = (f) => RULES.card * scaleOf(f);
export const ringOf = (f) => { const s = min(f.width, f.height); return { R: clamp(0.312 * s, 110, 350) * (f.ring || 1), a: clamp(0.11 * s, 39, 125) }; };
export const centreOf = (f) => [f.cx ?? f.width / 2, f.cy ?? f.height / 2];   // radius of the ring, radius of its lip
const nearer = (z) => EYE / (EYE - z);                        // how much larger something at height z looks

// ---- pace along the way: a root curve with a soft start and a 2 s run-up ----
const { root, soft } = RULES.pace, span = (1 + soft) ** root - soft ** root;
const far = (t) => ((t + soft) ** root - soft ** root) / span, farAt = (d) => (d * span + soft ** root) ** (1 / root) - soft;
const runUp = (t) => t - 2 * (1 - exp(-t / 2));
const runUpAt = (d) => { let lo = 0, hi = d + 2; for (let i = 0; i < 48; i++) { const m = (lo + hi) / 2; if (runUp(m) < d) lo = m; else hi = m; } return (lo + hi) / 2; };

// ---- the ring's profile: straight up the inside, round the lip, then straight off it ----
function profile(s, R, a) {
  const round = a * (PI - RULES.lip); if (s < 0) return { rho: R - a, z: s };
  const th = PI - min(s, round) / a, rest = max(0, s - round);
  return { rho: R + a * cos(th) + rest * sin(th), z: a * sin(th) - rest * cos(th) };
}
const ringTop = (a) => EYE - EYE / RULES.ringScale - a;

// ---- one card's way: from below the ring to outside the frame ----
export function wayOf(n, f, aspect) {
  const r = random(Math.imul(n + 1, 0x9e3779b1)), angle = n * RULES.golden + (r() * 2 - 1) * RULES.jitter, near = mix(...RULES.nearest, r());
  const c = cos(angle), s = sin(angle), size = cardSize(f), half = (aspect >= 1 ? size / aspect : size) / 2, ring = ringOf(f), R = ring.R / RULES.ringScale, a = ring.a / RULES.ringScale;
  const from = -half - 0.1 * a, off = a * (PI - RULES.lip) + half, p = profile(off, R, a), z = ringTop(a) + p.z, roll = -0.3 * c + (r() * 2 - 1) * 0.16, [cx, cy] = centreOf(f), sideX = c > 0 ? f.width - cx : cx, sideY = s > 0 ? f.height - cy : cy;
  const lean = PI / 2 - RULES.lip, leaves = qMul(qTurn([s * lean, c * lean, 0]), [0, 0, sin(roll / 2), cos(roll / 2)]);
  const past = (k) => size * k * 0.8;                         // far enough that the whole card is out of the frame
  const exit = min(sideX / max(1e-9, abs(c)), sideY / max(1e-9, abs(s))) + past(near), reach = hypot(max(cx, f.width - cx), max(cy, f.height - cy)) + past(RULES.nearest[1]);
  const onRing = RULES.ringScale * (off - from), time = (d) => runUpAt(10 * farAt(d / reach));
  return { n, angle, cos: c, sin: s, roll, near, R, a, from, off, leaves, rho: p.rho, z, exit, reach, freeAt: time(onRing), life: time(onRing + exit - p.rho * nearer(z)) };
}
const hermite = (a, da, b, db, t) => { const q = t * t, c = q * t; return (2 * c - 3 * q + 1) * a + (c - 2 * q + t) * da + (3 * q - 2 * c) * b + (c - q) * db; };
export function along(w, t) {
  const gone = w.reach * far(runUp(clamp(t, 0, w.life)) / 10), onRing = RULES.ringScale * (w.off - w.from), s = w.from + gone / RULES.ringScale, wrapped = t < w.freeAt;
  let rho, z;
  if (wrapped) { const p = profile(s, w.R, w.a); rho = p.rho; z = ringTop(w.a) + p.z; }
  else { const u = clamp((gone - onRing) / (w.exit - w.rho * nearer(w.z)), 0, 1), r1 = w.exit / w.near, z1 = EYE - EYE / w.near, len = hypot(r1 - w.rho, z1 - w.z);
    rho = hermite(w.rho, sin(RULES.lip) * len, r1, r1 - w.rho, u); z = hermite(w.z, -cos(RULES.lip) * len, z1, z1 - w.z, u); }
  const m = nearer(z); return { s, wrapped, toward: wrapped ? 0 : smooth(w.freeAt, w.freeAt + RULES.freeEase, t), m, x: rho * m * w.cos, y: rho * m * w.sin };
}

// ---- the air: four slow eddies and a gusting head wind; it only tilts, bends and slips the cards ----
export function makeAir(seed = 5) {
  const r = random(seed), A = RULES.air;
  const eddies = Array.from({ length: 4 }, () => {
    const z = r() * 2 - 1, a = r() * TAU, dir = [sqrt(1 - z * z) * cos(a), sqrt(1 - z * z) * sin(a), z], side = unit(cross(dir, abs(dir[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const k = (TAU / A.size) * (0.7 + 0.6 * r()); return { k: times(dir, k), push: times(cross(times(dir, k), side), (A.eddy * A.flow) / k), swirl: times(side, A.spin), phase: r() * TAU, beat: (1 + floor(r() * 3)) * (r() < 0.5 ? -1 : 1) };
  });
  return { sway: [0, 0, 0, 0].map(() => r() * TAU), eddies };
}
const FLIGHT = { steps: 480, every: 4, fields: 8 };
// a card's whole flight, worked out when it is born: slip (2), attitude (4), press, rush
function flightOf(w, n, air, t0, duration) {
  const { steps, every, fields } = FLIGHT, out = new Float32Array((steps / every + 1) * fields), r = random(Math.imul(n + 1, 0x85ebca6b)), any = (k) => (r() * 2 - 1) * k;
  const A = RULES.air, dt = 1 / steps, wind = unit([0.22 * cos(w.angle), -0.22 * sin(w.angle), 1]), spot = [any(4000), any(4000), any(4000)];
  let at = [0, 0, 0], v = [0, 0, 0], q = [...w.leaves], spin = [0, 0, 0];
  for (let i = 0; i <= steps; i++) {
    const u = i * dt, k = smooth(0, 0.14, u) * (0.5 + 0.5 * (1 - smooth(0.14, 0.7, u))), T = t0 + u * duration, W = TAU * T, where = [spot[0] + at[0], spot[1] + at[1], spot[2] + 0.35 * A.flow * u];
    const g = A.flow * A.gusts * 0.25; let gust = [-A.pull * at[0] + g * sin(W + air.sway[2]), -A.pull * at[1] + g * 0.6 * sin(2 * W + air.sway[3]), 0], curl = [0, 0, 0];
    for (const e of air.eddies) { const ph = dot(e.k, where) + e.phase + e.beat * W, c = cos(ph), s = sin(ph) * k; for (let j = 0; j < 3; j++) { gust[j] += c * e.push[j]; curl[j] += s * e.swirl[j]; } }
    const face = rotate(q, [0, 0, 1]), rel = [0, 1, 2].map((j) => gust[j] * k - v[j]), head = 0.35 * k * A.flow * (1 + A.gusts * (0.6 * sin(W + air.sway[0]) + 0.4 * sin(2 * W + air.sway[1]))), to = unit([wind[0] * k, wind[1] * k, wind[2]]), felt = rel.map((x, j) => x + head * to[j]);
    if (i % every === 0) out.set([at[0] * 1.3, at[1] * 1.3, ...q, clamp(dot(felt, face) / (0.8 * A.flow), -1, 1), clamp(sqrt(dot(felt, felt)) / (0.8 * A.flow), 0, 1)], (i / every) * fields);
    if (i === steps) break;
    const flat = dot(rel, face), edge = rel.map((x, j) => x - flat * face[j]), eSpeed = sqrt(dot(edge, edge)), acc = [0, 1, 2].map((j) => ((8 * flat * abs(flat)) / A.flow) * face[j] + ((0.8 * eSpeed) / A.flow) * edge[j]);
    const turn = cross(face, to), hold = 34 * (dot(to, face) < 0 ? -1 : 1), up = rotate(q, [0, 1, 0]), off = atan2(-up[0], up[1]) - w.roll, right = -68 * sin(atan2(sin(off), cos(off)) / 2);
    const tq = [0, 1, 2].map((j) => hold * turn[j] + (j === 2 ? right : 0) + 3 * (curl[j] - spin[j]) - spin[j]);
    v = v.map((x, j) => x + acc[j] * dt); at = [at[0] + v[0] * dt, at[1] + v[1] * dt, 0]; spin = spin.map((x, j) => x + tq[j] * dt);
    const d = qMul([...spin, 0], q); q = qUnit(q.map((x, j) => x + 0.5 * dt * d[j]));
  }
  return out;
}
function flightAt(tab, u) {
  const x = clamp(u, 0, 1) * (FLIGHT.steps / FLIGHT.every), i = min(FLIGHT.steps / FLIGHT.every, floor(x)), f = x - i, at = (k) => { const o = k * FLIGHT.fields; return { slip: [tab[o], tab[o + 1]], q: [tab[o + 2], tab[o + 3], tab[o + 4], tab[o + 5]], press: tab[o + 6], rush: tab[o + 7] }; };
  const a = at(i); if (!f) return a; const b = at(i + 1);
  return { slip: [mix(a.slip[0], b.slip[0], f), mix(a.slip[1], b.slip[1], f)], q: qMix(a.q, b.q, f), press: mix(a.press, b.press, f), rush: mix(a.rush, b.rush, f) };
}

// ---- the whole field ----
const SWAY = TAU / 1.15, TWIST = TAU / 1.5, still = () => ({ x: 0, v: 0 }), soft6 = (x) => 0.6 * tanh(x / 0.6);
export const NO_POINTER = { x: 0, y: 0, vx: 0, vy: 0, active: false };
// the fountain's clock: real seconds in, card seconds out (fast at first, calm after boostFor)
export const clockAt = (real, boost = RULES.boost, over = RULES.boostFor) => { const x = clamp(real / over, 0, 1); return real + (boost - 1) * over * (x - x ** 3 + x ** 4 / 2); };
// paper never bends tighter than a set radius, and follows its forces with a short delay
const BENDS = { least: 0.5, follow: 0.08 };
function limit(bend, flutter, w, h) { const k = PI / max(w, h), a = abs(bend) / w + abs(flutter) * k * k, o = 1 / (BENDS.least * w); if (a <= o / 2) return [bend, flutter]; const b = a >= o * 1.5 ? o : o - (o * 1.5 - a) ** 2 / (2 * o), s = b / a; return [bend * s, flutter * s]; }
const half = (a) => atan2(sin(2 * a), cos(2 * a)) / 2, whole = (a) => atan2(sin(a), cos(a));
export function createField({ aspects, count, frame, tune = {}, pictures }) {
  const K = { boost: RULES.boost, boostFor: RULES.boostFor, feed: RULES.feed, feedUntil: RULES.feedUntil, ...tune }, air = makeAir();
  const meanLife = () => { let s = 0; for (let i = 0; i < 64; i++) s += wayOf(i, frame, aspects[i % aspects.length]).life; return s / 64; };
  let clock = 0, real = 0, next = 0, due = RULES.firstCard, cards = [], gap = meanLife() / count, paper = new Map(), known = new Map();
  const born = (n, at) => { let c = known.get(n); if (!c) { const picture = pictures ? pictures[n % pictures.length] : n % aspects.length, way = wayOf(n, frame, aspects[picture]); c = { n, picture, born: at, way, flight: flightOf(way, n, air, at / 10, (way.life - way.freeAt) / 10), phase: random(Math.imul(n + 1, 0xc2b2ae35))() * TAU }; known.set(n, c); } return calm(c); };
  const calm = (c) => Object.assign(c, { curl: PI / 2, thrown: 0, ox: still(), oy: still(), felt: [0, 0], tx: still(), ty: still(), tz: still() });
  const fill = () => { while (clock >= due) { cards.push(born(next++, due)); const g = due < K.feedUntil ? gap / K.feed : gap; due += K.wave > 1 ? (next % K.wave ? g * 0.22 : g * (K.wave - (K.wave - 1) * 0.22)) : g; } cards = cards.filter((c) => clock - c.born < c.way.life); };
  const restart = () => { clock = real = next = 0; due = RULES.firstCard; cards = []; paper.clear(); };
  // the pointer pushes nearby cards away; they spring back and twist (same rules as the original)
  function shove(p, dt) {
    const P = RULES.push, reach = max(P.min, P.share * min(frame.width, frame.height)), { R, a } = ringOf(frame), [cx, cy] = centreOf(frame);
    for (const c of cards) {
      const w = along(c.way, clock - c.born), pose = poseOf(c), x = cx + pose.x - p.x, y = cy + pose.y - p.y, d = hypot(x, y); let fx = 0, fy = 0;
      if (p.active && d < reach) { const o = (1 - (d / reach) ** 2) ** 2, sp = hypot(p.vx, p.vy), cap = min(sp, P.cap), ux = d > 0.001 ? x / d : sp > 0 ? p.vx / sp : 0, uy = d > 0.001 ? y / d : sp > 0 ? p.vy / sp : 0, k = sp > 0 ? (cap / sp) * P.along : 0; fx = o * (ux * (P.base + P.perSpeed * cap) + p.vx * k); fy = o * (uy * (P.base + P.perSpeed * cap) + p.vy * k); }
      const loose = 0.08 + 0.92 * smooth(0.35 * (R + a), 1.45 * (R + a), hypot(pose.x - c.ox.x, pose.y - c.oy.x)), k = 1 - exp(-dt * 8);
      c.felt[0] += (fx * loose - c.felt[0]) * k; c.felt[1] += (fy * loose - c.felt[1]) * k; c.ox = spring(c.ox, c.felt[0], dt, SWAY, 0.56); c.oy = spring(c.oy, c.felt[1], dt, SWAY, 0.56);
      const speed = hypot(c.ox.v, c.oy.v), free = smooth(0, 0.6, clock - c.born - c.way.freeAt), hit = smooth(0, 520, hypot(speed, 0.6 * SWAY * hypot(c.ox.x, c.oy.x))) * free; c.thrown += (hit - c.thrown) * (1 - exp(-dt * (hit > c.thrown ? 6 : 2.5)));
      const axis = speed > 70 ? atan2(-c.oy.v, c.ox.v) - c.way.roll : PI / 2; c.curl += Math.atan(Math.tan(axis - c.curl)) * (1 - exp(-dt * 3));
      const T = TWIST * TWIST * free, z = x * c.felt[1] - y * c.felt[0];
      c.tx = spring(c.tx, T * soft6(-(c.oy.v * 0.003 + c.felt[1] * 8e-4)), dt, TWIST, 0.45); c.ty = spring(c.ty, T * soft6(-(c.ox.v * 0.003 + c.felt[0] * 8e-4)), dt, TWIST, 0.45); c.tz = spring(c.tz, T * soft6(-z * 9e-6), dt, TWIST, 0.45); void w;
    }
  }
  function poseOf(c) {
    const age = clock - c.born, a = along(c.way, age), base = { key: c.n, picture: c.picture, m: a.m, wrapped: a.wrapped, s: a.s, toward: a.toward, angle: c.way.angle, roll: c.way.roll, phase: c.phase + clock * 9, pushed: [c.ox.x, c.oy.x] };
    if (a.wrapped) return { ...base, axis: PI / 2, x: a.x + c.ox.x, y: a.y + c.oy.x, q: c.way.leaves, bend: 0, flutter: 0 };
    const f = flightAt(c.flight, clamp((age - c.way.freeAt) / (c.way.life - c.way.freeAt), 0, 1)), g = scaleOf(frame) * a.m;
    return { ...base, axis: c.curl, x: a.x + f.slip[0] * g + c.ox.x, y: a.y - f.slip[1] * g + c.oy.x, q: qMul(qTurn([c.tx.x, c.ty.x, c.tz.x]), f.q), bend: 1.5 * f.press * (1 - c.thrown) + 1.5 * c.thrown, flutter: 0.045 * f.rush + 0.05 * c.thrown };
  }
  // the same poses with paper as it is drawn: bend and flutter limited, then eased towards over 0.08 s
  function drawn(dt) {
    const was = paper; paper = new Map(); const k = 1 - exp(-min(dt, 0.1) / BENDS.follow);
    return cards.map(poseOf).map((p) => { const a = aspects[p.picture], [w, h] = a >= 1 ? [1, 1 / a] : [a, 1], [bend, flutter] = limit(p.bend, p.flutter, w, h), o = was.get(p.key);
      const q = o && dt > 0 ? { bend: mix(o.bend, bend, k), flutter: mix(o.flutter, flutter, k), axis: o.axis + half(p.axis - o.axis) * k, phase: o.phase + whole(p.phase - o.phase) * k } : { bend, flutter, axis: p.axis, phase: p.phase };
      q.phase = whole(q.phase); q.axis = half(q.axis); paper.set(p.key, q); return { ...p, ...q, w, h }; }).sort((a, b) => a.m - b.m || b.key - a.key);   // far to near
  }
  function go(to, pointer) { const dt = to - real; real = to; clock = clockAt(real, K.boost, K.boostFor); fill(); if (pointer) for (let left = dt; left > 1e-9; left -= 1 / 120) shove(pointer, min(1 / 120, left)); return drawn(dt); }
  return {
    get clock() { return clock; }, get real() { return real; }, get size() { return cards.length; }, tune: K,
    // the field at any moment. Playing on: one step. Jumping or going back: a short run-up from 0.4 s before (paper needs it)
    at(t, pointer = null) {
      if (t <= 0) { restart(); return []; }
      if (t >= real && t - real <= 0.1 + 1e-6) return go(t, pointer);
      restart(); for (let s = max(0, t - 0.4); s < t - 1e-6; s += 1 / 60) go(s, null); return go(t, null);
    },
    resize(f) { frame = f; gap = meanLife() / count; known.clear(); restart(); },
    poses: () => cards.map(poseOf),
  };
}
