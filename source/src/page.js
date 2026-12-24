// Élaan Media: opening, scroll story and closing, all on one canvas. For tests: ?hold=1 stands still, ?motion=1 ignores "reduce motion", ?at= seconds, ?from= place in the story
// window.study: play, pause, seek(time), to(u) jumps to a scroll place (0 … END, in screen heights), P, T
import { createEngine } from "./draw.js";
import { createField, cardSize, ringOf, centreOf, clamp, mix, EYE, RULES } from "./field.js";
import { O, LETTERS, chase, times, way, opened, bar, accentTurn, springCurve, out4, out3, back, letterAt, lineAt } from "./clock.js";
import { layout, MARKS, END, SCREENS, paceOf, screensTo, between, slerp, smooth, inOut, hash, qMul, turned } from "./shapes.js";
import "./site.js";
const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], root = document.documentElement;
const NAVY = false, stage = $(".stage"), still = matchMedia("(prefers-reduced-motion: reduce)").matches && !q.has("motion"), LENGTH = 7, GROUND = NAVY ? [0, 0, 0] : [0.94043, 0.90865, 0.83544];
const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text !== undefined ? { textContent: text } : {}), pct = (v) => +v.toFixed(3);
const set = (e, tr, o) => { if (e.style.transform !== tr) e.style.transform = tr; if (o !== undefined && e.style.opacity !== String(o)) e.style.opacity = o; };

// ---- words into letters that keep their places (kerning included), texts into lines ----
const hero = $(".film .hero"), bare = (f) => { hero.classList.add("all"); const r = f(); hero.classList.remove("all"); return r; };   // everything is laid out while we measure, also what has left the screen
function letters(box) {
  const places = [], out = [], r = document.createRange(), walk = (n) => { for (const c of [...n.childNodes]) c.nodeType === 3 ? places.push(c) : walk(c); }; walk(box);
  const jobs = places.map((n) => [n, [...n.data].map((ch, i) => { r.setStart(n, i); r.setEnd(n, i + 1); return [ch, r.getBoundingClientRect().left]; })]);
  for (const [n, list] of jobs) { const f = document.createDocumentFragment(); let word = null; for (const [ch, x] of list) { if (ch === " ") { f.append(" "); word = null; continue; } if (!word) f.append((word = el("span", "word_"))); const s = el("span", "ch", ch); s.x = x; word.append(s); out.push(s); } n.replaceWith(f); }
  const now = out.map((s) => s.getBoundingClientRect().left), em = out.map((s) => parseFloat(getComputedStyle(s).fontSize)); out.forEach((s, i) => { const b = out[i + 1]; if (!b || b.parentElement !== s.parentElement) return; const d = b.x - s.x - (now[i + 1] - now[i]); if (Math.abs(d) > 0.01) s.style.marginRight = `${d / em[i]}em`; });
  return out;
}
function lines(p, text) { p.textContent = text; const r = document.createRange(), n = p.firstChild, L = []; let y = null; text.split(/(?<= )/).reduce((i, w) => { r.setStart(n, i); r.setEnd(n, i + 1); const t = Math.round(r.getBoundingClientRect().top); if (t !== y) { L.push(""); y = t; } L[L.length - 1] += w; return i + w.length; }, 0); p.textContent = ""; return L.map((s) => { const m = el("span", "mask"), i = el("span", "", s.trim()); m.append(i, " "); p.append(m); return i; }); }
const HEAD = $("h1").innerHTML, COPY = [".t1", ".t2"].map((s) => $(s).textContent), curve = springCurve(LETTERS.bounce), panels = $$(".panel").map((e) => ({ e, h: e.querySelector("h2"), head: e.querySelector("h2").innerHTML, texts: [...e.querySelectorAll(".say, li")].map((x) => [x, x.textContent]), chars: [], lines: [] })); let chars = [], paras = [], split = false;
// the later sections are prepared once the opening has landed (or at the first scroll), so they don't slow the start
let ready4 = false; const sections = () => bare(() => { ready4 = true; panels.forEach((p) => { p.h.innerHTML = p.head; p.chars = letters(p.h); p.chars.forEach((c) => c.setAttribute("aria-hidden", "true")); p.lines = p.texts.flatMap(([e, t]) => lines(e, t)); }); });
const words = () => { bare(() => { const h = $("h1"); h.innerHTML = HEAD; chars = letters(h); chars.forEach((c) => c.setAttribute("aria-hidden", "true")); paras = [".t1", ".t2"].map((s, i) => lines($(s), COPY[i])); }); if (ready4) sections(); split = true; };

// ---- the mark: an outline in the page itself (E 45.3 × 70.9 at size 100), so it is there before any font ----
const eW = 45.3, cap = 70.9, mini = $(".mini"), under = $(".under"), over = $(".over"), NAV = [$(".word b"), ...$$(".links a"), $(".btn"), $(".menu")], cover = $(".cover"), box = $(".count");
const place = (s, x, y, k) => { s.style.width = `${eW * k}px`; s.style.height = `${cap * k}px`; if (x !== null) s.style.transform = `translate(${pct(x)}px, ${pct(y)}px)`; };

let ending = false; const step = () => H, dwell = [0, 1.55, 4.6, 9.3, 11.7], pictures = (i) => (i * 5 + 2) % 16; let S = null; let P = 0, aim = 0, fieldT = 0;

// ---- loading, honestly: three fonts, the pictures one by one, the renderer. A picture that hangs doesn't hold the page back ----
const phone = () => innerWidth <= 640, compact = matchMedia("(pointer: coarse)").matches || innerWidth <= 640, [PW, PH] = compact ? [256, 362] : [600, 849], COUNT = 16, PATIENCE = 4, FLY = [0, 5, 2, 9, 4, 3, 6, 10, 8, 11], visit = [[0, 0]];
let done = 0, shown = 0, ready = false, W = 0, H = 0, F = 0, field, T = null, landing, big = 1.6; const ALL = COUNT + 4, tell = () => done++;
const eng = createEngine($("#scene"), { width: PW, height: PH, layers: COUNT, ground: GROUND, lift: NAVY ? 0.13 : 0, count: 150, cap: compact ? 1.5 : 2 }); tell();
const pen = Object.assign(document.createElement("canvas"), { width: PW, height: PH }).getContext("2d", { willReadFrequently: true });
if (eng) for (let i = 0; i < COUNT; i++) { const im = new Image(); im.src = `cards/${String(i + 1).padStart(2, "0")}${compact ? "-s" : ""}.webp`; im.decode().then(() => { pen.drawImage(im, 0, 0, PW, PH); const d = pen.getImageData(0, 0, PW, PH).data, g = new Uint8Array(PW * PH); for (let j = 0; j < g.length; j++) g[j] = d[j * 4]; eng.picture(i, g); }, () => eng.picture(i, new Uint8Array(PW * PH).fill(150))).then(tell); } else done += COUNT;
const FONTS = ['400 100px "Instrument Serif"', 'italic 400 100px "Instrument Serif"', '500 16px "Inter Tight"'];
Promise.all(FONTS.map((f) => document.fonts.load(f, "Éa").then(tell, tell))).then(() => { box.style.visibility = ""; words(); document.body.classList.remove("wait"); measure(); ready = true; });
const loadedAt = (t) => (!ready ? Math.min(done / ALL, 0.98) : done >= ALL || t > PATIENCE ? 1 : done / ALL);
const shownAt = (t) => { if (t <= 0) return 0; const n = visit.length; if (t >= visit[n - 1][0]) return visit[n - 1][1]; let i = 1; while (visit[i][0] < t) i++; const [a, b] = [visit[i - 1], visit[i]]; return mix(a[1], b[1], (t - a[0]) / (b[0] - a[0] || 1)); };

// cards fade where the opening's small texts stand; that gives way as the texts leave
const VEIL = 0.7, rowsOf = (box, top) => { const g = document.createRange(); return [...box.querySelectorAll(".row")].map((row) => { const ch = [...row.querySelectorAll("*")], was = ch.map((e) => e.style.transform); ch.forEach((e) => (e.style.transform = "")); g.selectNodeContents(row); const r = g.getBoundingClientRect(), t = 0.16 * r.height; ch.forEach((e, i) => (e.style.transform = was[i])); return [r.left, r.top - top + t, r.right, r.bottom - top - t]; }); };
let zones = [], heads = [], quietAt = -1; const hush = () => { const k = smooth(0.15, 0.6, P) + (zones[1] ? smooth(7.05, 7.4, P) * (1 - smooth(8.5, 8.7, P)) : 0); if (k === quietAt || !zones.length) return; quietAt = k; if (heads.length) eng?.head(heads, VEIL * (1 - smooth(0.15, 0.6, P))); if (k > 1) { const [a, b, c, d] = zones[1][0], f = (k - 1) / 2, x = (a + c) / 2, y = (b + d) / 2; eng?.quiet([[mix(x, a, 2 * f), mix(y, b, 2 * f), mix(x, c, 2 * f), mix(y, d, 2 * f)]], 1 + 40 * (k - 1)); return; } const f = (1 - k) / 2; eng?.quiet(k >= 1 ? [] : zones[0].map(([a, b, c, d]) => [mix((a + c) / 2, a, 2 * f), mix((b + d) / 2, b, 2 * f), mix((a + c) / 2, c, 2 * f), mix((b + d) / 2, d, 2 * f)]), 1 + (phone() ? 30 : 64) * (1 - k)); };
const frame = () => ({ width: W, height: H, cx: W / 2, cy: H / 2, ring: phone() ? 1.15 : 1 });
const measure = () => bare(() => {
  const k = parseFloat(getComputedStyle($(".logo")).fontSize) / 100; place(mini, null, 0, k); const bar = $(".bar"), was = bar.style.transform; bar.style.transform = ""; const r = mini.getBoundingClientRect(); bar.style.transform = was; landing = { x: r.left, y: r.top, k };
  const top = stage.getBoundingClientRect().top; heads = rowsOf($(".film h1"), top); zones = [[".t1", ".t2"].map((e) => { const r = $(e).getBoundingClientRect(); return [r.left - 4, r.top - top - 4, r.right + 4, r.bottom - top + 4]; })];
  const ink = (e) => { const w = document.createTreeWalker(e, 4), g = document.createRange(); let right = 0; while (w.nextNode()) if (w.currentNode.data.trim()) { g.selectNodeContents(w.currentNode); right = Math.max(right, g.getBoundingClientRect().right); } return { right, top: e.getBoundingClientRect().top - top }; };
  // on wide screens cards fly past the words of Convert on their way to the carousel
  if (ready4 && W / H >= 1.1) { const g = document.createRange(), R = [...panels[2].e.querySelectorAll("h2 .ch, .mask > span")].map((e) => { const t = e.style.transform; e.style.transform = ""; g.selectNodeContents(e); const r = g.getBoundingClientRect(); e.style.transform = t; return r; }).filter((r) => r.width > 1); zones[1] = [[Math.min(...R.map((r) => r.left)) - 4, Math.min(...R.map((r) => r.top)) - top - 4, Math.max(...R.map((r) => r.right)) + 4, Math.max(...R.map((r) => r.bottom)) - top + 4]]; }
  quietAt = -1; hush(); empty = false;
  // the drum stands in the middle, as in the original, and gives way only where the words of Attract need the room
  const base = layout(W, H, pictures), z = ready4 ? ink(panels[0].e) : null, n = [0, 0]; let size = 1; if (z) { if (base.tall) { const from = $(".bar").offsetHeight + 40, to = z.top - 16, low = (r) => (0.9 * r) / (1 - 0.0011 * r), high = 1.05; let r = base.r; while (r > 60 && low(r) + high * r > to - from) r -= 2; size = r / base.r; n[1] = Math.min(0, Math.max(to - (H / 2 + low(r)), from - (H / 2 - high * r))); } else { n[0] = 0.4 * (z.right - panels[0].e.getBoundingClientRect().left + 48); size = Math.min(1, (W / 2 + n[0] - z.right - 34) / 1.42 / base.r); } } S = layout(W, H, pictures, n, size, ready4 ? Math.min(...panels.map((p) => ink(p.e).top)) : undefined); study.S = S;
});
function resize() {
  const w = stage.clientWidth, h = hero.clientHeight, f = stage.clientHeight; if (w === W && h === H && f === F) return; const wide = W && W !== w; W = w; H = h; F = f;   // the pinned frame, not the window: a phone's address bar doesn't change it. F: the picture itself goes on to the bottom of the screen when that bar is folded away
  eng?.resize(W, H, ending ? H : F); if (wide && split) words(); big = phone() ? 1.25 : 1.6;
  field = createField({ aspects: Array(COUNT).fill(600 / 849), pictures: FLY, count: O.count[+(W < 700)], frame: frame(), tune: { wave: 1 } }); measure(); draw(now);
}

// ---- cards into the renderer's 29 numbers: flying cards, gathered into a shape by scrolling ----
const pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false }; let empty = false; const lean = [0, 0];
function leaning(p) { const k = smooth(0.9, 1.5, P); if (!k || (Math.abs(lean[0]) < 1e-4 && Math.abs(lean[1]) < 1e-4)) return p; const deep = -650 * smooth(2.2, 3.6, P) - 665 * smooth(6.9, 7.9, P) + 1290 * smooth(10.2, 10.9, P); return { ...p, ...turned(p.at, p.q, lean[0] * k, lean[1] * k, deep) }; }
function cards(h) {
  if (!eng || !S || ending || (h <= 0 && empty)) return 0; empty = h <= 0;
  const f = frame(), light = out3(h / 1.1), dx = pointer.x - W / 2, dy = pointer.y - H / 2, lens = 1 - 0.2 * light * Math.exp(-((Math.hypot(dx, dy) / Math.min(W, H)) ** 2) / 0.3528), size0 = cardSize(f), ring = ringOf(f), l = ring.a / RULES.ringScale, z0 = EYE - EYE / RULES.ringScale - l, wide = Math.hypot(W, H);
  const fly = h > 0 && P < 1.6 ? field.at(h, playing && P < 0.1 ? { ...pointer, x: W / 2 + dx * lens, y: H / 2 + dy * lens, vx: pointer.vx * lens, vy: pointer.vy * lens } : null) : [], out = [], taken = new Map(), one = [1, 0, 0];
  const flying = (c) => ({ at: [c.x / c.m, -c.y / c.m, EYE - EYE / c.m], q: c.q, size: size0, bend: c.bend, axis: c.axis, lens: one, clip: 0, alpha: 1 });
  if (h > 0 && P < 1.6) {                       // the opening's cards, and others from outside the page, slot into the turning drum one by one
    for (const c of [...fly].sort((a, b) => a.key - b.key)) { c.slot = undefined; for (let i = 0; i < S.n; i++) if (!taken.has(i) && pictures(i) === c.picture) { taken.set(i, c); c.slot = i; break; } }
    for (const c of fly) if (c.slot === undefined) { const p = flying(c), k = smooth(0.3, 1.1, P), d = Math.hypot(p.at[0], p.at[1]) || 1; p.at[0] += (p.at[0] / d) * k * wide; p.at[1] += (p.at[1] / d) * k * wide; if (k < 1) out.push({ p, c, e: 0, w: c.w, h: c.h, picture: c.picture }); }
    for (let i = 0; i < S.n; i++) { const c = taken.get(i), g = (i * 0.618034) % 1, e = inOut((P - (c ? 0.42 : 0.3) - g * 0.5) / 0.46), a = i * RULES.golden + 0.7, side = Math.sin(a) < 0 ? -1 : 1; if (!c && e <= 0) continue;
      const from = c ? flying(c) : { at: [Math.cos(a) * W * 0.3, side * (H * 0.62 + S.r * 0.6), -80 + 260 * hash(i)], q: slerp([0, 0, 0, 1], [Math.sin(0.6) * Math.cos(a), Math.sin(0.6) * Math.sin(a), 0, Math.cos(0.6)], 1), size: 0.9435 * S.r, bend: 0.3, axis: 0, lens: one, clip: 0, alpha: 1 }, to = leaning(S.drum(i, P)), p = e >= 1 ? to : between(from, to, e, 0); p.clip = 0; p.bend += 0.4 * Math.sin(Math.PI * e); out.push({ p, c, e, w: 600 / 849, h: 1, picture: pictures(i) }); }
  } else if (h > 0) for (const p of S.at(P)) out.push({ p: leaning(p), e: 1, w: 600 / 849, h: 1, picture: p.picture });
  out.sort((a, b) => (a.p.key || 0) - (b.p.key || 0) || a.p.at[2] - b.p.at[2]);
  const rows = out.map(({ p, c, e, w, h: hh, picture }, i) => {
    const flutter = c ? c.flutter * (1 - e) : 0, reach = (Math.hypot(w, hh) / 2 + Math.abs(flutter)) * p.size, inside = c && c.toward < 1 && e < 1; let lo = p.at[2] - reach, hi = p.at[2] + reach;
    if (inside) { const n = l + Math.abs(c.s) + (size0 * Math.hypot(w, hh)) / 2; lo = Math.min(lo, z0 - n); hi = Math.max(hi, z0 + n); }
    const near = clamp(EYE - hi, 10, 40000);
    return [...p.at, ...p.q, w, hh, p.bend, p.axis, flutter, c ? c.phase : 0, ...p.lens, p.size, ...(inside ? [mix(c.toward, 1, smooth(0, 0.5, e)), c.s, c.roll, size0, Math.cos(c.angle), -Math.sin(c.angle), c.pushed[0] / c.m, -c.pushed[1] / c.m] : [1, 0, 0, 0, 0, 0, 0, 0]), i, near, Math.max(near + 0.001, clamp(EYE - lo, 10, 40000)), picture, p.clip, p.alpha];
  });
  eng.draw(rows, { fov: EYE / (H / 2), centre: [W / 2, H / 2], ring: [ring.R, ring.a], tube: [ring.R / RULES.ringScale, l, EYE - EYE / RULES.ringScale], light: light * (1 - smooth(0.2, 0.9, P)), frames: [S.floorBox(P), S.frame(P)], fades: S.fades }); return rows.length;
}

// ---- the page turns navy between "Engage" and "Convert", in a circle like the loading screen ----
let dusk = -1, inNavy = false; function night() { const g = smooth(6.55, 7.75, P); if (g === dusk) return; dusk = g; const [cx, cy] = S && !S.tall ? [W * 0.715, H / 2] : [W / 2, H * 0.27], r = g > 0 ? g * g * Math.hypot(Math.max(cx, W - cx), Math.max(cy, F - cy)) * 1.03 : -9; eng?.navy(cx, cy, r, 0.13 * g); if (!eng) stage.style.background = g > 0.5 ? "#000" : ""; inNavy = r > Math.hypot(cx - W / 2, cy - 40); }
// the menu bar and the browser's own bar take the colour of what is behind them
let tones = []; const parts = () => (tones = $$("main > section, .foot").map((e) => { const r = e.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY, e.classList.contains("navy")]; })); new ResizeObserver(parts).observe(document.body);
let was2 = null; function tone(loading) { const y = scrollY + 40, below = tones.find(([a, b]) => y >= a && y < b), dark = below ? below[2] : inNavy, k = `${dark}${loading}`; if (k === was2) return; was2 = k; $(".nav").classList.toggle("dark", dark); bright.content = loading || dark ? "#0B1F44" : "#E8DCC8"; }
const landed = () => !!T && now >= T.landed;
// four bars, like the ones on top of a Story: how far along you are, and a way to jump
let told = ""; function story() { const on = P > 0.8 && scrollY < (SCREENS + 0.6) * step(), f = bars.map((_, i) => clamp((P - MARKS.bars[i]) / (MARKS.bars[i + 1] - MARKS.bars[i]), 0, 1)), k = `${on}${f.map((x) => x.toFixed(3))}`; if (k === told) return; told = k; nav.classList.toggle("telling", on); bars.forEach((b, i) => { b.firstElementChild.style.transform = `scaleX(${f[i].toFixed(3)})`; b.setAttribute("aria-current", f[i] > 0 && f[i] < 1 ? "step" : "false"); }); }
// phones start with small pictures; the large ones follow once someone scrolls
let sharp = !compact || !!navigator.connection?.saveData; async function sharpen() { sharp = true; const w = 600, h = 849, pen2 = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d", { willReadFrequently: true }), list = []; try { for (let i = 0; i < COUNT; i++) { const im = new Image(); im.src = `cards/${String(i + 1).padStart(2, "0")}.webp`; await im.decode(); pen2.drawImage(im, 0, 0, w, h); const d = pen2.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h); for (let j = 0; j < g.length; j++) g[j] = d[j * 4]; list.push(g); await new Promise((r) => setTimeout(r, 30)); } eng.pictures(w, h, list); study.sharp = true; again = 2; } catch { /* the small ones stay */ } }

// ---- the closing: the opening's cards come back behind "What's your story?" ----
const last = $(".close"), slot = $(".close .stage"), home = $(".film .stage"), scene = $("#scene"); let endT = 0, endField = null, endSeen = false;
new IntersectionObserver(([e]) => { endSeen = e.isIntersecting; }, { rootMargin: "20% 0px" }).observe(slot);
function closing(dt) {
  if (!eng || !W) return; if (endSeen !== ending) { ending = endSeen; if (ending) { slot.prepend(scene); eng.resize(W, H); endField = createField({ aspects: Array(COUNT).fill(600 / 849), pictures: FLY, count: O.count[+(W < 700)], frame: frame(), tune: { wave: 1 } }); endT = still ? 60 : 0; const top = slot.getBoundingClientRect().top; eng.head(rowsOf($(".ask-big"), top), VEIL); eng.quiet([...slot.querySelectorAll(".hush")].map((e) => { const r = e.getBoundingClientRect(); return [r.left - 4, r.top - top - 4, r.right + 4, r.bottom - top + 4]; }), phone() ? 30 : 64); eng.navy(W / 2, H / 2, 1e5, 0.13); } else { home.prepend(scene); eng.resize(W, H, F); quietAt = dusk = -1; hush(); night(); again = 3; } study.ending = ending; }
  if (!ending || document.hidden) return; const r = slot.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return;
  if (!still && r.top < innerHeight * 0.75) endT += dt; else if (!still && !endT) { eng.draw([], view([W / 2, H / 2], 0)); return; } const at_ = pointer.active && fine && !still ? { ...pointer, y: pointer.y - r.top } : null; flight(endField.at(Math.max(1 / 60, endT), at_), out3(endT / 1.1));
}
const view = (centre, light) => { const ring = ringOf(frame()), l = ring.a / RULES.ringScale; return { fov: EYE / (H / 2), centre, ring: [ring.R, ring.a], tube: [ring.R / RULES.ringScale, l, EYE - EYE / RULES.ringScale], light, frames: [[0, 0, W, H], [0, 0, W, H]] }; };
function flight(list, light) {
  const f = frame(), size = cardSize(f), ring = ringOf(f), l = ring.a / RULES.ringScale, z0 = EYE - EYE / RULES.ringScale - l;
  const rows = list.map((c) => ({ c, at: [c.x / c.m, -c.y / c.m, EYE - EYE / c.m] })).sort((a, b) => a.at[2] - b.at[2]).map(({ c, at }, i) => {
    const reach = (Math.hypot(c.w, c.h) / 2 + Math.abs(c.flutter)) * size, inside = c.toward < 1; let lo = at[2] - reach, hi = at[2] + reach; if (inside) { const n = l + Math.abs(c.s) + (size * Math.hypot(c.w, c.h)) / 2; lo = Math.min(lo, z0 - n); hi = Math.max(hi, z0 + n); } const near = clamp(EYE - hi, 10, 40000);
    return [...at, ...c.q, c.w, c.h, c.bend, c.axis, c.flutter, c.phase, 1, 0, 0, size, ...(inside ? [c.toward, c.s, c.roll, size, Math.cos(c.angle), -Math.sin(c.angle), c.pushed[0] / c.m, -c.pushed[1] / c.m] : [1, 0, 0, 0, 0, 0, 0, 0]), i, near, Math.max(near + 0.001, clamp(EYE - lo, 10, 40000)), c.picture, 0, 1];
  }); eng.draw(rows, view([W / 2, H / 2], light)); return rows.length;
}

// ---- one moment on screen ----
let again = 2, now = 0, playing = !q.has("hold") && !still, before = 0; const FAR = { full: 1e9, fly: 1e9, hero: 1e9, head: 1e9, nav: 1e9, landed: 1e9, open: 1e9 }, bright = $("meta[name=theme-color]"), bars = $$(".bars a"), nav = $(".nav");
function draw(t) {
  if (!W) return; const Q = T || FAR, v = T && t >= T.full ? 1 : shownAt(t), landed = t >= Q.landed; $(".loader").style.display = landed ? "none" : ""; if (!landed) tone(true);
  if (!landed) {
    const w = way(t, Q, O), k = mix(big, landing.k, w), x = mix((W - eW * big) / 2, landing.x, w), y = mix((H - cap * big) / 2, landing.y, w), turn = `rotate(${pct(accentTurn(v))} ${eW / 2} ${-cap / 2})`;
    for (const m of [under, over]) { place(m, x, y, k); m.querySelector(".acc").setAttribute("transform", turn); }
    if (!NAVY) { const r = t >= Q.fly ? opened(t, Q, O) * Math.hypot(W, H) * 0.5 : 0; cover.style.maskImage = cover.style.webkitMaskImage = r > 0 ? `radial-gradient(circle at 50% 50%, transparent ${r}px, #000 ${r + 1}px)` : ""; under.style.visibility = t >= Q.fly ? "visible" : ""; }
    const s = String(Math.floor(v * 100 + 1e-6)); if (box.dataset.n !== s) { box.dataset.n = s; box.replaceChildren(...[...s].map((c) => el("span", "", c))); } [...box.children].forEach((e, i) => { const g = out4((t - Q.full - i * 0.025) / 0.4); set(e, g ? `translateY(${pct(-135 * g)}%) scaleY(${pct(1 + 0.3 * g)})` : ""); });
  }
  const b = bar(t, Q); set($(".bar"), b < 1 ? `translateY(calc(${pct(b - 1)} * (100% + var(--top) + 2px)))` : ""); mini.style.visibility = landed ? "" : "hidden";
  NAV.forEach((e, i) => { const y = i ? 118 * (1 - out4((t - Q.nav - i * 0.05) / 0.65)) : 120 * (1 - back((t - Q.nav) / 0.65)); set(e, Math.abs(y) > 0.01 ? `translateY(${pct(y)}%)` : ""); });
  const h = t - Q.head, gone = (i) => smooth(0.05 + i * 0.009, 0.3 + i * 0.009, P); chars.forEach((c, i) => { const l = letterAt(h, i, LETTERS, curve), g = gone(i); set(c, `translateY(${pct(l.y - 70 * g)}%) scaleY(${+l.sy.toFixed(4)})`, +(Math.max(h > 0 ? 0.001 : 0, l.o) * (1 - g)).toFixed(3)); });
  paras.forEach((g, i) => g.forEach((l, j) => { const s = lineAt(h, 0.45 + i * 0.14, j, LETTERS); const g = gone(j * 2); set(l, `translateY(${pct(s.y - 110 * g)}%)`, +(s.o * (1 - g)).toFixed(3)); }));
  // words that have left are taken out of the page, not just made see-through: Safari on phones kept showing their last faint frame
  hero.classList.toggle("past", P > 0.62);
  panels.forEach((p, k) => { const m = S?.marks || { in: MARKS.in.wide, out: MARKS.out }, inn = P - m.in[k], off = P - m.out[k], on = inn > 0 && off < 0.4; p.e.classList.toggle("off", !on); p.e.style.visibility = on ? "visible" : ""; if (!on) return; const H1 = inn * 3; p.chars.forEach((c, i) => { const l = letterAt(H1, i, LETTERS, curve), g = smooth(0.012 * i, 0.012 * i + 0.24, off); set(c, `translateY(${pct(l.y - 70 * g)}%) scaleY(${+l.sy.toFixed(4)})`, +(l.o * (1 - g)).toFixed(3)); }); p.lines.forEach((e, j) => { const s = lineAt(H1, 0.22, j * 1.6, LETTERS), g = smooth(0.03 * j, 0.03 * j + 0.22, off); set(e, `translateY(${pct(s.y - 110 * g)}%)`, +(s.o * (1 - g)).toFixed(3)); }); });
  if (!ready4 && split && T && (P > 0.02 || t > Q.landed + 0.4)) { sections(); measure(); } hush(); night(); story(); if (!playing) fieldT = t - Q.hero; study.n = cards(t >= Q.hero - 1e-6 ? Math.max(0, fieldT) + 1 / 60 : 0); if (t >= Q.hero) root.classList.remove("locked");
}
const study = (window.study = { duration: LENGTH, visit, eng: () => eng, get T() { return T; }, get t() { return now; }, get ready() { return !!T; }, field: () => field.poses(), seek(t) { playing = false; now = t; draw(t); again = 2; }, get P() { return P; }, get aim() { return aim; }, END, get step() { return step(); }, to(p) { root.classList.remove("locked"); scrollTo({ top: screensTo(p) * step(), behavior: "instant" }); aim = P = p; draw(now); again = 2; }, play(from) { if (from !== undefined) { now = from; fieldT = T ? from - T.hero : 0; } playing = true; before = 0; }, pause() { playing = false; } });
box.style.visibility = "hidden"; history.scrollRestoration = "manual"; addEventListener("resize", resize); resize();
const at = (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY }); let px = null;
addEventListener("pointermove", (e) => { at(e); pointer.active = e.pointerType === "mouse" || e.buttons > 0; }, { passive: true }); addEventListener("pointerdown", (e) => { at(e); pointer.active = true; }, { passive: true }); for (const n of ["pointerup", "pointercancel"]) addEventListener(n, (e) => e.pointerType !== "mouse" && (pointer.active = false), { passive: true }); root.addEventListener("pointerleave", () => (pointer.active = false));

let live = 0; const first = q.get("at"), from_ = q.get("from"), fine = matchMedia("(pointer: fine)").matches; function tick(ms) {
  requestAnimationFrame(tick); if (!before) before = ms; const dt = Math.min(0.05, (ms - before) / 1000); before = ms;
  if (!T) { live += dt; shown = chase(shown, loadedAt(performance.now() / 1000), dt, O); visit.push([live, shown]); if (shown >= 1) { T = times(live, O); fieldT = live - T.hero; parent !== window && parent.postMessage({ opening: "ready", T }, "*"); if (from_ !== null) { now = T.hero + 3; fieldT = 3; root.classList.remove("locked"); sections(); measure(); study.to(+from_); } else if (first) study.seek(+first); else if (still) { now = 60; again = 2; } } if (playing) { now = live; draw(now); } return; }
  aim = paceOf(scrollY / step()); const was = P; P = still ? dwell.reduce((a, b) => (Math.abs(b - aim) < Math.abs(a - aim) ? b : a)) : Math.abs(aim - P) < 1e-4 ? aim : P + (aim - P) * (1 - Math.exp(-dt / 0.13)); if (P !== was) again = Math.max(again, 2); tone(!landed()); story(); closing(dt); if (eng && !sharp && P > 0.3) sharpen();
  if (!playing && again) { again--; draw(now); }          // Safari only shows what is drawn inside a frame
  if (!playing || document.hidden || !dt || (now > T.landed + 2 && scrollY > (SCREENS + 1) * step())) return;      // the opening always finishes, also when someone is already further down
  const mouse = pointer.active && fine && P > 0.9 ? [((pointer.x / W) * 2 - 1) * 0.075, ((pointer.y / H) * 2 - 1) * 0.05] : [0, 0], e4 = 1 - Math.exp(-dt / 0.35); let moved = 0; for (const i of [0, 1]) { const d = (mouse[i] - lean[i]) * e4; lean[i] += d; moved += Math.abs(d); } if (moved > 2e-5) again = Math.max(again, 1);
  if (P >= 1.6 && !again && now > T.landed + 2) return; again = Math.max(0, again - 1);        // once a shape stands still there is nothing to draw
  const on = pointer.active && px, vx = on ? (pointer.x - px[0]) / dt : 0, vy = on ? (pointer.y - px[1]) / dt : 0; pointer.vx += (vx - pointer.vx) * 0.35; pointer.vy += (vy - pointer.vy) * 0.35; px = pointer.active ? [pointer.x, pointer.y] : null;
  const d = dt * (study.speed || 1);   now += d; fieldT += d * (1 - smooth(0.01, 0.09, P)); draw(now);
}
requestAnimationFrame(tick);
if (parent !== window) addEventListener("message", (e) => { if (e.source !== parent) return; const m = e.data || {}; if (m.v2 === "seek") study.seek(m.value); if (m.v2 === "play") study.play(m.value); if (m.v2 === "pause") study.pause(); if (m.v2 === "speed") study.speed = m.value; });

bars.forEach((b, i) => b.addEventListener("click", (e) => { e.preventDefault(); scrollTo({ top: screensTo(dwell[i + 1]) * step(), behavior: still ? "instant" : "smooth" }); }));
if (!eng) { root.classList.add("nogl"); }
