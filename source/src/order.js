// Who is in front. Cards that overlap on the screen must not swap places while they do: that is what looks like one passing through the other.
// For every stretch of the story in which two cards overlap without a pause, one of them stays in front for the whole stretch:
// the one that is nearer to us for most of it. Worked out ahead of time in small portions, so it never costs a frame.
import { rotate, EYE } from "./choreo.js";
const { min, max, abs } = Math, HX = 0.3534;
export const STEP = 0.01;

// the four corners on the screen (px from the middle, y up) and how far away each is, zoom included
export function corners(c, W, H) {
  const out = [], z = c.lens[0]; for (const [i, j] of [[-HX, -0.5], [HX, -0.5], [HX, 0.5], [-HX, 0.5]]) { const v = rotate(c.q, [i * c.size, j * c.size, 0]), d = max(20, EYE - c.at[2] - v[2]), k = (EYE * z) / d; out.push([(c.at[0] + v[0]) * k + (c.lens[1] * W) / 2, (c.at[1] + v[1]) * k + (c.lens[2] * H) / 2, d / z]); } return out;
}
const boxOf = (q) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of q) { a = min(a, p[0]); b = min(b, p[1]); c = max(c, p[0]); d = max(d, p[1]); } return [a, b, c, d]; };
// the shared piece of two four-cornered shapes (cut one by the sides of the other)
function shared(p, q) {
  const area = (s) => { let a = 0; for (let i = 0; i < s.length; i++) { const u = s[i], v = s[(i + 1) % s.length]; a += u[0] * v[1] - v[0] * u[1]; } return a / 2; };
  let out = p.map((v) => [v[0], v[1]]); const way = area(q) < 0 ? -1 : 1;
  for (let i = 0; i < 4 && out.length; i++) { const a = q[i], b = q[(i + 1) % 4], side = (v) => way * ((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0])), was = out; out = []; for (let k = 0; k < was.length; k++) { const u = was[k], v = was[(k + 1) % was.length], su = side(u), sv = side(v); if (su >= 0) out.push(u); if (su >= 0 !== sv >= 0) { const t = su / (su - sv); out.push([u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]); } } }
  if (out.length < 3) return null; const A = abs(area(out)); let x = 0, y = 0; for (const v of out) { x += v[0]; y += v[1]; } return { area: A, x: x / out.length, y: y / out.length };
}
// how far away the card's plane is at a place on the screen (1/distance runs evenly over the screen)
function depthAt(q, x, y) { const [a, b, , d] = q, e = [b[0] - a[0], b[1] - a[1]], f = [d[0] - a[0], d[1] - a[1]], det = e[0] * f[1] - e[1] * f[0]; if (abs(det) < 40) return (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4; const u = ((x - a[0]) * f[1] - (y - a[1]) * f[0]) / det, v = (e[0] * (y - a[1]) - e[1] * (x - a[0])) / det, near = min(...q.map((p) => p[2])), far = max(...q.map((p) => p[2])); return min(far, max(near, 1 / (1 / a[2] + u * (1 / b[2] - 1 / a[2]) + v * (1 / d[2] - 1 / a[2])))); }

export function overlaps(cards, W, H, least = 30) {
  const Q = cards.map((c) => corners(c, W, H)), B = Q.map(boxOf), out = []; for (let i = 0; i < cards.length; i++) { const a = B[i]; if (a[2] < -W / 2 || a[0] > W / 2 || a[3] < -H / 2 || a[1] > H / 2) continue; for (let j = i + 1; j < cards.length; j++) { const b = B[j]; if (a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]) continue; const s = shared(Q[i], Q[j]); if (!s || s.area < least) continue; out.push([i, j, depthAt(Q[j], s.x, s.y) - depthAt(Q[i], s.x, s.y), s.area]); } }      // > 0: i is nearer
  return out;
}
const byDepth = (cards) => cards.map((c, i) => i).sort((a, b) => (cards[b].deep || 0) - (cards[a].deep || 0) || (EYE - cards[b].at[2]) / cards[b].lens[0] - (EYE - cards[a].at[2]) / cards[a].lens[0]);

// the order of the step before, with newcomers put in by their depth: nothing changes place without a reason
function keep(before, cards) { const at = new Map(cards.map((c, i) => [c.id, i])), D = (c) => (c.deep ? 1e6 : 0) + (EYE - c.at[2]) / c.lens[0], out = before.filter((id) => at.has(id)).map((id) => at.get(id)), known = new Set(out); for (const i of byDepth(cards)) if (!known.has(i)) { let k = out.length; while (k > 0 && D(cards[out[k - 1]]) < D(cards[i])) k--; out.splice(k, 0, i); } return out; }

// plans the stretches one portion at a time. at(u) gives the cards; ready stretches answer rank(u, cards) -> cards from far to near
export function planner(at, W, H) {
  const done = []; let jobs = [];
  function* work(a, b) {
    const n = Math.ceil((b - a) / STEP) + 1, steps = [], open = new Map(), runs = [];
    for (let s = 0; s < n; s++) {
      const cards = at(a + s * STEP), pairs = overlaps(cards, W, H), now = new Set(); steps.push([]);
      for (const [i, j, d, area] of pairs) { const x = cards[i].id, y = cards[j].id, flip = x > y, key = flip ? `${y}:${x}` : `${x}:${y}`, v = (flip ? -d : d) * Math.sqrt(area) * (cards[i].fly || cards[j].fly ? 1 : 14); let run = open.get(key); const g = abs(d) > 6 ? Math.sign(flip ? -d : d) : 0; if (run && g && run.last && g !== run.last && area < 0.02 * cards[i].size * EYE / max(1, EYE - cards[i].at[2]) * cards[i].lens[0] * cards[i].size * EYE / max(1, EYE - cards[i].at[2]) * cards[i].lens[0]) run = null;      // hardly a sliver in common: they may change places here
        if (!run) { run = { a: flip ? y : x, b: flip ? x : y, sum: 0, swaps: 0, last: 0, first: s }; open.set(key, run); runs.push(run); } if (g && area > 200) { if (run.last && g !== run.last) { run.swaps++; run.at = s; } run.last = g; } run.sum += v; now.add(key); steps[s].push(run); }
      for (const k of open.keys()) if (!now.has(k)) open.delete(k);
      yield;
    }
    // far to near, keeping every pair the right way round
    const ranks = []; let before = [];
    for (let s = 0; s < n; s++) {
      const cards = at(a + s * STEP), first = keep(before, cards), pos = new Map(first.map((i, k) => [cards[i].id, k])), after = first.map(() => []), waits = first.map(() => 0);
      // strongest claims first; a claim that would close a circle (a before b before c before a) is dropped
      const leads = (from, to) => { const todo = [from], seen = new Uint8Array(first.length); while (todo.length) { const k = todo.pop(); if (k === to) return true; if (seen[k]) continue; seen[k] = 1; for (const m of after[k]) todo.push(m); } return false; };
      for (const r of steps[s].sort((p, q) => abs(q.sum) - abs(p.sum))) { const [far, near] = r.sum >= 0 ? [r.b, r.a] : [r.a, r.b], f = pos.get(far), m = pos.get(near); if (f === undefined || m === undefined || leads(m, f)) continue; after[f].push(m); waits[m]++; }
      const out = [], left = new Set(first.map((_, k) => k)); while (left.size) { let pick = -1; for (const k of left) if (!waits[k]) { pick = k; break; } if (pick < 0) pick = left.values().next().value; left.delete(pick); out.push(pick); for (const m of after[pick]) waits[m]--; }
      before = out.map((k) => cards[first[k]].id); ranks.push(new Map(out.map((k, r) => [cards[first[k]].id, r]))); yield;
    }
    return { a, b, ranks, runs };
  }
  return {
    // new stretches to plan; the same stretch planned again replaces the old one
    add(list) { for (const [a, b] of list) { for (let i = done.length - 1; i >= 0; i--) if (done[i].a === a) done.splice(i, 1); jobs = jobs.filter((j) => j.a !== a); jobs.push({ a, it: work(a, b) }); } },
    get busy() { return jobs.length; },
    // works for so many milliseconds; first the stretch nearest to where we are
    run(ms, u = 0, upto = 99) { if (!jobs.length) return; jobs.sort((p, q) => abs(p.a - u) - abs(q.a - u)); if (jobs[0].a > upto) return; const until = performance.now() + ms; do { const j = jobs[0], r = j.it.next(); if (r.done) { done.push(r.value); jobs.shift(); if (!jobs.length) return; } } while (performance.now() < until); },
    sort(u, cards) { const s = done.find((d) => u >= d.a && u <= d.b); if (!s) return byDepth(cards).map((i) => cards[i]); const r = s.ranks[min(s.ranks.length - 1, Math.floor((u - s.a) / STEP + 0.5))]; return cards.slice().sort((p, q) => (r.get(p.id) ?? -1) - (r.get(q.id) ?? -1)); },
    get report() { return done.map((d) => ({ from: d.a, to: d.b, pairs: d.runs.length, swaps: d.runs.filter((r) => r.swaps).map((r) => ({ cards: [r.a, r.b], at: +(d.a + r.at * STEP).toFixed(2), times: r.swaps })) })); },
  };
}
