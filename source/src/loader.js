// The opening, told by the logo's accent. It writes the é, pulls MEDIA round the foot like a train, knocks LAAN up into place as it passes underneath, swings up the side and stamps itself on top.
// Then it grows into the window the page is seen through, and a new accent drops on the logo; that knock sets the cards flying. All of it is a function of the true loading (v, 0…1) and of time.
import { clamp, mix } from "./field.js";
const { PI, cos, sin, min, max, hypot, log, exp } = Math, R = PI / 180, ease = (x) => ((x = clamp(x, 0, 1)) < 0.5 ? 4 * x ** 3 : 1 - 4 * (1 - x) ** 3), soft = (x) => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x)), part = (v, a, b) => clamp((v - a) / (b - a), 0, 1), spring = (x) => ((x = clamp(x, 0, 1)), 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);
export const LOGO = { w: 853.4, h: 1068, round: [437, 618], accent: [482.6, 71] }, NAVY = "#071633", GOLD = "#D5BB98", LIGHT = "#FAF7F1";
const STAMP = 0.9, WIDE = 0.66, DROP = 0.46, KNOCK = 0.72;      // the share of loading spent travelling; seconds: window open, second accent falls, lands
export const TIMES = { fillMin: 1.6, hold: 0.16, fly: 1.06, hero: KNOCK - 0.2, head: -0.32, nav: 0.45, open: 0.95 };
// the accent's way: along the bar of the e, round its corner, over the back, round the foot, up the right side and above its place. [x, y, angle round the logo]
const [cx, cy] = LOGO.round, WAY = (() => { const p = [[165, 472], [450, 472], [715, 472], [786, 446], [782, 385]].map(([x, y]) => [x, y, null]); for (let a = -48; a >= -443; a -= 4) { const r = a > -90 ? mix(330, 400, soft((a + 90) / 42)) : a > -217 ? 330 : a > -350 ? mix(330, 402, soft((-217 - a) / 90)) : mix(402, 690, soft((-350 - a) / 93)); p.push([cx + r * cos(a * R), cy + r * sin(a * R), a]); } let d = 0; return p.map((q, i) => { if (i) d += hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); return [...q, d]; }); })(), FULL = WAY[WAY.length - 1][3];
const along = (s) => { s = clamp(s, 0, FULL); let i = 1; while (WAY[i][3] < s) i++; const a = WAY[i - 1], b = WAY[i], f = (s - a[3]) / (b[3] - a[3]), g = b[2] === null ? null : mix(a[2] ?? -40, b[2], f); return { x: mix(a[0], b[0], f), y: mix(a[1], b[1], f), a: g, turn: g === null ? 150 - 100 * soft((s - 480) / 260) : g + 85 - 5 * soft((-380 - g) / 60) }; };
const pace = (u) => 0.62 * u ** 1.3 + 0.38 * (1 - (1 - u) ** 1.35);      // sets off gently, hangs a moment at the top before the stamp
export function createLoader(canvas, d) {
  const x = canvas.getContext("2d"), P = Object.fromEntries(Object.entries(d).map(([k, s]) => [k, new Path2D(s)])), body = Object.keys(P).filter((n) => n !== "accent"), LAAN = [["L", 266, 118], ["A1", 422, 94], ["A2", 598, 68], ["N", 756, 40]], MEDIA = ["M", "E", "D", "I", "A3"]; let W = 0, H = 0, dpr = 1;
  const pen = new Path2D("M150 472H870"), wedge = new Path2D(); wedge.moveTo(cx, cy); wedge.arc(cx, cy, 1200, 0, 141.6 * R); wedge.closePath();
  const at = (px, py, k, f) => { x.save(); x.translate(px, py); x.scale(k, k); x.translate(-LOGO.w / 2, -LOGO.h / 2); f(); x.restore(); };
  const piece = (px, py, turn, k = 1) => { x.save(); x.translate(px, py); x.rotate(turn * R); x.scale(k, k); x.translate(-LOGO.accent[0], -LOGO.accent[1]); x.fill(P.accent); x.restore(); };
  const squash = (b, much) => { const s = much * sin(PI * clamp(b, 0, 1)) * (1 - clamp(b, 0, 1) * 0.5); x.translate(cx, 1068); x.scale(1 + s, 1 - s); x.translate(-cx, -1068); };
  function draw(v, since) {
    x.globalAlpha = 0.09; x.fillStyle = GOLD; for (const p of Object.values(P)) x.fill(p); x.globalAlpha = 1;
    const s = pace(part(v, 0, STAMP)) * FULL, n = along(s), a = n.a === null ? 0 : n.a, foot = a + 360, hit = since / 0.26; x.save(); squash(hit, 0.05);
    if (a <= -222) x.fill(P.e); else { x.save(); x.clip(P.e); x.strokeStyle = GOLD; x.lineCap = "round"; x.lineWidth = 150; x.setLineDash([clamp(s + 8, 0.1, 720), 9e3]); x.stroke(pen); if (n.a !== null) { x.setLineDash([]); x.lineCap = "butt"; x.lineWidth = 340; x.beginPath(); x.arc(cx, cy, 330, -0.33, (n.a - 6) * R, true); x.stroke(); } x.restore(); }
    if (n.a !== null && foot < 143) {
      const lag = 9 * log(1 + exp((foot - 34) / 9)); x.save(); if (v < 1) x.clip(wedge); x.translate(cx, cy); x.rotate((v < 1 ? lag : 0) * R); x.translate(-cx, -cy); for (const m of MEDIA) x.fill(P[m]); x.restore();
      LAAN.forEach(([m, mx, from], i) => { const q = part(-foot, -from, -from + 78); if (!q) return; const k = spring(q), hop = since > 0 ? -16 * sin(PI * clamp(since / 0.2 - 0.25 - i * 0.13, 0, 1)) : 0; x.save(); x.translate(mx, 790 + 60 * (1 - k) + hop); x.rotate((1 - q) ** 2 * (i % 2 ? 0.5 : -0.5)); x.scale(k, k); x.translate(-mx, -790); x.fill(P[m]); x.restore(); });
    }
    x.restore();
    // the accent itself: light while it works, champagne once it sits
    if (v < STAMP) { for (let i = 5; i; i--) { const o = along(s - i * 34 * clamp(s / 300, 0, 1)); x.globalAlpha = 0.17 - i * 0.026; piece(o.x, o.y, o.turn); } x.globalAlpha = 1; x.fillStyle = LIGHT; piece(n.x, n.y, n.turn, 0.94); }
    else { const f = part(v, STAMP, 1) ** 2, [ax, ay] = LOGO.accent, lift = since > 0 ? 0 : 1 - f; x.save(); squash(hit, 0.05); x.fillStyle = LIGHT; const e = along(FULL); if (since > 0) { x.fillStyle = GOLD; piece(ax, ay, 0); x.globalAlpha = 1 - clamp(since / 0.18, 0, 1); x.fillStyle = LIGHT; piece(ax, ay, 0); x.globalAlpha = 1; } else piece(mix(ax, e.x, lift), mix(ay, e.y, lift), e.turn * lift, mix(1, 0.94, lift)); x.restore(); }
  }
  return {
    resize(w, h) { W = w; H = h; dpr = min(devicePixelRatio || 1, 2); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); },
    // place: the logo's height in the middle of the screen; crest: where it stays in the opening
    frame(t, T, v, O, place, crest) {
      if (!W) return; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); x.globalCompositeOperation = "source-over"; const s = t - T.fly, k0 = place / LOGO.h, mx = W / 2, my = H / 2;
      x.fillStyle = NAVY; x.fillRect(0, 0, W, H); if (s <= 0) return at(mx, my, k0, () => draw(v, t - T.full));
      const [ax, ay] = LOGO.accent, u = clamp(s / WIDE, 0, 1), sx = mx + (ax - LOGO.w / 2) * k0, sy = my + (ay - LOGO.h / 2) * k0, K = max(1.5, (hypot(W, H) / 2 / (46 * k0))), k = k0 * exp(log(K) * u * u * (1.8 - 0.8 * u)) * (1 - 0.16 * sin(PI * clamp(s / 0.16, 0, 1))), go = soft(u * 1.3), hole = new Path2D(); hole.addPath(P.accent, new DOMMatrix().translate(mix(sx, mx, go), mix(sy, my, go)).scale(k).translate(-ax, -ay));
      const g = ease(s / KNOCK), logo = () => { for (const n of body) x.fill(P[n]); }, lk = mix(k0, crest.h / LOGO.h, g), lx = mix(mx, crest.x, g), ly = mix(my, crest.y, g), knock = (s - KNOCK) / 0.3;
      x.fillStyle = GOLD; if (u < 1) at(lx, ly, lk, logo); x.globalCompositeOperation = "destination-out"; if (u < 1) x.fill(hole); else x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over";
      const seen = clamp(s / 0.14, 0, 1); if (seen < 1) { x.globalAlpha = 1 - seen; x.fillStyle = GOLD; x.fill(hole); x.globalAlpha = 1; }
      x.save(); if (u < 1) x.clip(hole); x.fillStyle = NAVY; at(lx, ly, lk, () => { squash(knock, 0.075); logo(); }); x.restore();
      const f = clamp((s - DROP) / (KNOCK - DROP), 0, 1); if (f) { x.fillStyle = NAVY; at(lx, ly, lk, () => { squash(knock, 0.075); const q = 1 - f * f; piece(ax + 170 * q, ay - (ly / lk + 200) * q, 200 * q); }); }
    },
  };
}
