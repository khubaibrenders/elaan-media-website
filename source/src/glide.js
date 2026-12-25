// Half-automatic scrolling through the story: a small scroll starts it, then the page glides to the next resting place by itself.
// Places are counted in screens scrolled. The page's own scroll position is what moves, so the scrollbar, links and going back keep working.
//   again in the same direction: the glide goes faster    the other way: it turns round, without a jerk    below the story: ordinary scrolling
const TIME = 3, START = 0.55, LAND = 1.35, HURRY = 1.6, NEAR = 0.012, ON = 0.62, SECOND = 0.9;      // seconds for one change (the same for all), seconds to get going, seconds to come to rest; ON: from this share of the time a new push goes straight on to the change after; SECOND: a push later than this means "and the next one too"
const { abs, min, max, sign } = Math;

// speed rises from v0 to V, stays, and falls to 0; every change of speed is itself smooth
export function travel(d, v0 = 0, longest = TIME, leg = 1.04) {
  const T = min(longest, max(0.8, TIME * min(1, abs(d) / leg) ** 0.6)), a = min(START, 0.3 * T), b = min(LAND, 0.55 * T), V = (d - (v0 * a) / 2) / (T - (a + b) / 2), s = (x) => x * x * (3 - 2 * x), S = (x) => x ** 3 - x ** 4 / 2;
  return { T, place: (t) => (t >= T ? d : t < a ? v0 * t + (V - v0) * a * S(t / a) : t < T - b ? ((v0 + V) * a) / 2 + V * (t - a) : d - (V * b) / 2 + V * b * ((x) => x - S(x))((t - T + b) / b)), speed: (t) => (t >= T ? 0 : t < a ? v0 + (V - v0) * s(t / a) : t < T - b ? V : V * (1 - s((t - T + b) / b))) };
}

export function createGlide({ stops, step, ready }) {
  let run = null, ours = -1, arrived = -1e9, clock = 0, seen = 0, armed = false, way = 1, was = scrollY, grip = false;
  const here = () => (run ? run.s : scrollY / step()), last = () => stops().at(-1), put = (s) => { ours = Math.round(s * step() * 100) / 100; scrollTo({ top: ours, behavior: "instant" }); };
  const next = (s, dir) => { const l = stops(); return dir > 0 ? l.find((x) => x > s + NEAR) : l.findLast((x) => x < s - NEAR); };
  const mine = (dir, s = here()) => (dir > 0 ? s < last() - NEAR : s <= last() + NEAR && s > NEAR);
  const start = (to, v0 = 0, longest) => { if (to === undefined) return; const s = here(); if (abs(to - s) < 1e-4) return; run = { from: s, s, to, t: 0, rate: 1, want: 1, dir: sign(to - s), ...travel(to - s, v0, longest) }; armed = false; };
  const push = (dir, fresh, v0) => { if (!run) return start(next(here(), dir), v0); if (dir !== run.dir) { const v = run.speed(run.t) * run.rate; start(next(run.s, dir), v); } else if (run.t > ON * run.T) { const to = next(run.to, dir); if (to !== undefined) start(to, run.speed(run.t) * run.rate, TIME * 1.15); } else if (fresh && run.t > 0.35) { run.want = HURRY; run.then = run.t > SECOND && next(run.to, dir) !== undefined; } };
  const stop = () => { run = null; };

  // ---- wheel and trackpad. One push of a trackpad keeps sending events for a second or more: those fade away and must not start the next glide.
  // A pause alone proves nothing (a busy computer makes pauses too): after it, a push must be as strong as before ----
  let log = [], tail = null, sum = 0, chain = false, steady = 0; const mean = (l) => l.reduce((n, x) => n + x[1], 0) / l.length, out = (dir, s) => dir > 0 && s >= last() - NEAR;      // out: nothing more to glide to, the rest of the page scrolls the ordinary way
  const wheel = (e) => {
    if (e.ctrlKey || !ready() || abs(e.deltaX) > abs(e.deltaY) || !e.deltaY) return; const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1), dir = sign(d), size = abs(d), t = e.timeStamp || performance.now(), before = tail;
    const gap = before ? t - before[0] : 1e9, turned = before && dir !== before[2]; if (gap > 140 || turned) { log = []; sum = 0; } tail = [t, size, dir]; log = log.filter((x) => t - x[0] < 320); const old = log.findLast((x) => t - x[0] > 110); log.push([t, size, dir]); seen = performance.now(); sum += d;
    const low = min(...log.slice(0, -1).filter((x) => t - x[0] < 260).map((x) => x[1])), fresh = gap > 400 || turned || (gap > 140 && size >= 4 && size >= 0.9 * before[1]) || (size >= 14 && size > 1.6 * low), kept = old && size >= 8 && size >= 0.92 * old[1];      // kept: still being pushed, not fading
    // someone who simply keeps scrolling, however softly, is not a fading push: that counts too
    const older = log.filter((x) => t - x[0] >= 150), newer = log.filter((x) => t - x[0] < 150); if (gap > 140 || !older.length || mean(newer) < 0.95 * mean(older)) steady = 0; else if (size >= 2) steady += size;
    if (!e.cancelable && !run) return;
    if (run && run.t > ON * run.T && out(dir, run.to) && (fresh || kept)) { stop(); chain = false; return; }      // already leaving the story: scrolling on takes over from the glide
    if (run) { if (e.cancelable) e.preventDefault(); if (dir === run.dir ? fresh || (kept && run.t > 0.8 * run.T) : abs(sum) >= 10) { push(dir, fresh); if (fresh) log = log.slice(-1); } return; }
    if (chain && !fresh && !(kept && seen - arrived > 260) && !(steady > 60 && seen - arrived > 450) && !(out(dir, here()) && seen - arrived > 120)) return e.preventDefault();
    chain = false; if (!mine(dir)) return; e.preventDefault(); if (abs(sum) >= 10) { chain = true; push(dir); }
  };
  // ---- finger: the page follows it for a moment, then goes on by itself ----
  let finger = null; const at = (e) => e.touches[0];
  const down = (e) => { finger = e.touches.length === 1 && ready() && !(visualViewport?.scale > 1.02) ? { x: at(e).clientX, y: at(e).clientY, s: here(), on: false, spent: false, trail: [] } : null; };
  const move = (e) => {
    const f = finger; if (!f || !e.cancelable) return; if (e.touches.length > 1) return (finger = null); const dx = at(e).clientX - f.x, dy = f.y - at(e).clientY, dir = sign(dy), t = performance.now(); if (f.spent) return e.preventDefault();
    if (!f.on) { if (!dir && !dx) return; if (abs(dx) > abs(dy)) return abs(dx) > 8 ? void (finger = null) : undefined; if (!run && !mine(dir)) return abs(dy) > 8 ? void (finger = null) : undefined; f.on = true; }
    e.preventDefault(); f.trail.push([t, dy]); f.trail = f.trail.filter((x) => t - x[0] < 90); if (run) { if (abs(dy) > 14) { f.spent = true; push(dir, true); } return; }
    const go = dy / step(); if (!mine(dir, f.s)) return put(f.s); if (abs(go) > 0.035) { f.spent = true; put(f.s + go); start(next(f.s, dir), speedOf(f)); } else put(f.s + go);
  };
  const speedOf = (f) => { const a = f.trail[0], b = f.trail.at(-1); return a && b[0] - a[0] > 8 ? max(-0.6, min(0.6, ((b[1] - a[1]) / (b[0] - a[0]) / step()) * 1000)) : 0; };
  const up = (e) => { const f = finger; if (e.touches.length) return; finger = null; if (!f || !f.on || f.spent || run) return; const go = here() - f.s, v = speedOf(f); if (abs(go) < 1e-4) return; const on = abs(go) > 0.02 || abs(v) > 0.25; start(on ? next(f.s, sign(go)) : f.s, sign(v) === sign(go) || !on ? v : 0); };
  // ---- keyboard ----
  const key = (e) => {
    if (e.key === "Tab" || e.key === "Home" || e.key === "End") return stop(); if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || !ready() || e.target.closest?.("input,textarea,select,dialog,[role=tab],[contenteditable]")) return;
    const dir = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key] || (e.key === " " && !e.target.closest?.("button") ? (e.shiftKey ? -1 : 1) : 0); if (!dir || !(run || mine(dir))) return;
    e.preventDefault(); if (run ? !e.repeat || dir !== run.dir : !e.repeat || performance.now() - arrived > 500) push(dir, !e.repeat);
  };
  // ---- everything else that moves the page (scrollbar, links, the swing of a swipe that began further down): let it finish, then go to a resting place ----
  addEventListener("scroll", () => { const y = scrollY; if (y !== was) way = sign(y - was); was = y; if (run || abs(y - ours) < 1.5) return; ours = -1; armed = true; seen = performance.now(); }, { passive: true });
  addEventListener("pointerdown", (e) => { grip = e.pointerType === "mouse" && e.clientX >= document.documentElement.clientWidth; }, { passive: true }); addEventListener("pointermove", (e) => { if (!e.buttons) grip = false; }, { passive: true }); addEventListener("pointerup", () => { grip = false; }, { passive: true });
  addEventListener("click", (e) => { if (e.target.closest?.("a[href^='#']")) stop(); }, true); addEventListener("touchend", up, { passive: true }); addEventListener("touchcancel", up, { passive: true }); addEventListener("keydown", key);
  // listeners that may hold the scroll back exist only while the story is on screen, so the rest of the page scrolls as light as ever
  let on = false; const listen = (want) => { if (want === on) return; on = want; const f = want ? addEventListener : removeEventListener; f("wheel", wheel, { passive: false }); f("touchstart", down, { passive: true }); f("touchmove", move, { passive: false }); };

  return {
    // once per picture, before the story looks where the page is. Gives the exact place while gliding (the browser rounds to whole pixels)
    tick(dt) {
      const t = performance.now(); listen(!!run || (chain && t - seen < 400) || scrollY / step() < last() + 0.06); if (!ready()) return null;
      if (run) { run.rate += (run.want - run.rate) * (1 - Math.exp(-dt / 0.18)); run.t += dt * run.rate; run.s = run.from + run.place(run.t); const s = run.s; put(s); if (run.then && run.t > ON * run.T) { run.then = false; push(run.dir, true); } if (run.t >= run.T) { arrived = t; steady = 0; run = null; } return s; }
      if (armed && !finger && !grip && t - seen > 170) { armed = false; const s = here(), l = stops(); if (s > NEAR && s < last() - NEAR && !l.some((x) => abs(x - s) < NEAR)) { const back = next(s, -way), to = next(s, way); start(abs(s - back) < 0.05 ? back : to); } }
      return null;
    },
    // the window changed (F11, a turned phone, zoom): places are counted in screens, so a glide simply goes on in the new size
    resized() { if (run) { const to = stops().reduce((a, b) => (abs(b - run.to) < abs(a - run.to) ? b : a)); if (abs(to - run.to) > 1e-3) { const v = run.speed(run.t) * run.rate; start(to, v); } if (run) put(run.s); } else ours = scrollY; was = scrollY; armed = !run && armed; },
    to: (s, longest) => start(s, run ? run.speed(run.t) * run.rate : 0, longest), stop, hush() { stop(); armed = false; ours = scrollY; }, get run() { return run; }, get near() { return performance.now() - arrived < 400; },
  };
}
