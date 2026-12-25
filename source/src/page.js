// Élaan Media: opening, scroll story and closing, all on one canvas. For tests: ?hold=1 stands still, ?motion=1 ignores "reduce motion", ?at= seconds, ?from= place in the story
// window.study: play, pause, seek(time), to(u) jumps to a place in the story (0 … END), P, T, look(name), fx, cards(), report
import { createGlide } from "./glide.js";
import { createEngine } from "./draw.js";
import { createField, cardSize, ringOf, centreOf, clamp, mix, EYE, RULES } from "./field.js";
import { O, LETTERS, chase, times, bar, springCurve, out4, out3, back, letterAt, lineAt } from "./clock.js";
import { createLoader, TIMES } from "./loader.js";
import { choreography, END, calm, smooth, qMul } from "./choreo.js";
import { planner, corners } from "./order.js";
import { compose, pacing, words as when, LEG, mood, kindOf } from "./compose.js";
import "./site.js";
const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], root = document.documentElement;
const stage = $(".stage"), still = matchMedia("(prefers-reduced-motion: reduce)").matches && !q.has("motion"), LENGTH = 7;
// the colours the cards are drawn with (full colour, chosen 2026-12-23). night: the ground in the second half
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), LOOK = { duo: 0, dark: rgb("#071633"), light: rgb("#FFFFFF"), ground: rgb("#FAF7F1"), night: rgb("#F1E9DB"), lift: 0, prism: 0.85, glow: 0.02 };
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
const mini = $(".nav .mini"), NAV = [...$$(".links a"), $(".btn"), $(".menu"), mini], crest = $(".crest"), spark = $(".crest .acc"), ghost = $(".ghost"), intro = createLoader($("#intro"), Object.fromEntries($$("#logo path").map((e) => [e.dataset.n, e.getAttribute("d")])));
const FLIES = !still;      // the full logo leaves the middle of the opening for the menu bar as you scroll
Object.assign(O, TIMES); let tall = 300, home_ = { x: 0, y: 0, h: 100 };      // the logo's height while loading, and where it stays in the opening

let ending = false, glide = null; const step = () => H; let S = null, C = null, plans = null, pace = pacing(innerWidth / innerHeight < 1.1), planned = -1, speed = 0, Z = 0; const paceOf = (s) => pace.paceOf(s), screensTo = (u) => pace.screensTo(u); let P = 0, aim = 0, fieldT = 0;

// ---- loading, honestly: three fonts, the pictures one by one, the renderer. A picture that hangs doesn't hold the page back ----
const phone = () => innerWidth <= 640, compact = matchMedia("(pointer: coarse)").matches || innerWidth <= 640, [PW, PH] = compact ? [256, 362] : [600, 849], COUNT = 16, PATIENCE = 4, FLY = [0, 5, 2, 9, 4, 3, 6, 10, 8, 11], visit = [[0, 0]];
let done = 0, shown = 0, ready = false, W = 0, H = 0, F = 0, field, T = null, landing; const NEEDED = new Set(FLY), ALL = NEEDED.size + 4, tell = () => done++;
const eng = createEngine($("#scene"), { width: PW, height: PH, layers: COUNT, count: 72, cap: compact ? 1.75 : 2, taps: compact ? 6 : 10 }); tell();
if (eng) { eng.look = LOOK; const blank = () => { const c = document.createElement("canvas"); c.width = PW; c.height = PH; const x = c.getContext("2d"); x.fillStyle = "#c9bca6"; x.fillRect(0, 0, PW, PH); return c; }; for (const i of [...NEEDED, ...Array(COUNT).keys()].filter((x, n, a) => a.indexOf(x) === n)) { const im = new Image(); im.fetchPriority = NEEDED.has(i) ? "auto" : "low"; im.src = `cards/${String(i + 1).padStart(2, "0")}${compact ? "-s" : ""}.webp`; im.decode().then(() => eng.picture(i, im), () => eng.picture(i, blank())).then(() => NEEDED.has(i) && tell()); } } else done += NEEDED.size;
O.fillMin = still ? 0.05 : clamp(O.fillMin - 0.9 * (performance.now() / 1000 - 0.5), 0.42 * O.fillMin, O.fillMin);      // who has already waited for a slow connection sees it written faster
const FONTS = [`400 100px ${getComputedStyle(root).getPropertyValue("--show").trim()}`, '600 16px "Inter Tight"', '500 16px "Inter Tight"'];
Promise.all(FONTS.map((f) => document.fonts.load(f, "Éa").then(tell, tell))).then(() => { words(); document.body.classList.remove("wait"); measure(); ready = true; });
const loadedAt = (t) => (!ready ? Math.min(done / ALL, 0.98) : done >= ALL || t > PATIENCE ? 1 : done / ALL);
const shownAt = (t) => { if (t <= 0) return 0; const n = visit.length; if (t >= visit[n - 1][0]) return visit[n - 1][1]; let i = 1; while (visit[i][0] < t) i++; const [a, b] = [visit[i - 1], visit[i]]; return mix(a[1], b[1], (t - a[0]) / (b[0] - a[0] || 1)); };

// cards fade where the opening's small texts stand; that gives way as the texts leave
const VEIL = 0.7, rowsOf = (box, top) => { const g = document.createRange(); return [...box.querySelectorAll(".row")].map((row) => { const ch = [...row.querySelectorAll("*")], was = ch.map((e) => e.style.transform); ch.forEach((e) => (e.style.transform = "")); g.selectNodeContents(row); const r = g.getBoundingClientRect(), t = 0.16 * r.height; ch.forEach((e, i) => (e.style.transform = was[i])); return [r.left, r.top - top + t, r.right, r.bottom - top - t]; }); };
let zones = [], heads = [], quietAt = -1; const hush = () => { const k = smooth(0.15, 0.6, P); if (k === quietAt || !zones.length) return; quietAt = k; eng?.head(heads, VEIL * (1 - k)); const f = (1 - k) / 2; eng?.quiet(k >= 1 ? [] : zones[0].map(([a, b, c, d]) => [mix((a + c) / 2, a, 2 * f), mix((b + d) / 2, b, 2 * f), mix((a + c) / 2, c, 2 * f), mix((b + d) / 2, d, 2 * f)]), 1 + (phone() ? 30 : 64) * (1 - k)); };
const frame = () => ({ width: W, height: H, cx: W / 2, cy: H / 2, ring: phone() ? 1.15 : 1 });
const measure = () => bare(() => {
  const bar = $(".bar"), was = bar.style.transform; bar.style.transform = ""; mini.style.transform = ""; const r = mini.getBoundingClientRect(); bar.style.transform = was; landing = { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; tall = ghost.getBoundingClientRect().height || tall; { const w = crest.style.transform; crest.style.transform = ""; const c = crest.getBoundingClientRect(); crest.style.transform = w; home_ = { x: c.left + c.width / 2, y: c.top + c.height / 2, h: c.height }; }
  const top = stage.getBoundingClientRect().top; heads = rowsOf($(".film h1"), top); zones = [[".t1", ".t2"].map((e) => { const r = $(e).getBoundingClientRect(); return [r.left - 4, r.top - top - 4, r.right + 4, r.bottom - top + 4]; })];
  const ink = (e) => { const w = document.createTreeWalker(e, 4), g = document.createRange(); let right = 0; while (w.nextNode()) if (w.currentNode.data.trim()) { g.selectNodeContents(w.currentNode); right = Math.max(right, g.getBoundingClientRect().right); } const r = e.getBoundingClientRect(); return { right, left: r.left, top: r.top - top }; };
  // what the words leave free decides where the shapes stand (compose.js). The composition is rebuilt only when that has changed
  const I = panels.map((p) => ink(p.e)), room = { nav: landing.y + 0.5 * r.height + 0.5 * bar.offsetHeight - top, right: I.map((i) => i.right), left: I[1].left, foot: Math.min(...I.map((i) => i.top)) }, key = [W, H, room.nav, ...room.right, room.left, room.foot].map(Math.round).join();
  quietAt = -1; hush(); empty = false; if (key !== measured) { measured = key; C = compose(W, H, room); S = choreography({ W, H, frame: frame(), ...C, soft: 1 }); plans = planner((u) => S.at(u), W, H); plans.add(S.busy.slice(1)); planned = -1; pace = pacing(C.tall); study.S = S; study.C = C; root.style.setProperty("--screens", pace.SCREENS); parts(); }
  // where every letter of Convert stands: it changes colour when the edge of the dark circle passes it
  if (ready4) flips = [...panels[2].chars, ...panels[2].lines].map((e) => { const t = e.style.transform; e.style.transform = ""; const r = e.getBoundingClientRect(); e.style.transform = t; return [e, (r.left + r.right) / 2, (r.top + r.bottom) / 2 - top]; });
}); let measured = "", flips = [];
// where the visitor is, in a form that survives another window size: in the story the place in screens, below it the piece of the page they are looking at
// (touch browsers move the page themselves before they tell us it was turned)
let spot = null, spotAt = 0, spotDue = 0; const touch = matchMedia("(pointer: coarse)").matches; const LOOKED = 0.4, PIECES = "h2,h3,figure,.words,.aims,.way,.plan,.tabs,.proof li,p,.about-text,.claims-text,section,.foot", storyEnd = () => $(".film").offsetHeight / step();
function remember() { const s = scrollY / step(), end = storyEnd(); if (s <= end + 0.004) { spot = { s }; return; } const el_ = document.elementsFromPoint(W / 2, H * LOOKED).map((e) => (e.closest("main,.foot") ? e.closest(PIECES) : null)).find((e) => e?.offsetHeight); if (!el_) return; const r = el_.getBoundingClientRect(); spot = { el: el_, part: (H * LOOKED - r.top) / (r.height || 1), s }; }
// a window that changes before the last movement was noted (a busy computer): worked out from where the sections were
function late(oldH) { const at = touch ? spotAt : scrollY, y = at + oldH * LOOKED, i = tones.findIndex(([a, b]) => y >= a && y < b), end = tones[0]?.[0] ?? 0; if (glide?.run || i < 0 || at <= end + 4) return { s: glide?.run?.s ?? Math.min(at, end || at) / oldH }; const [a, b] = tones[i]; return { el: $$("main > section, .foot")[i], part: (y - a) / (b - a), s: at / oldH }; }
function returnTo({ s, el: e, part }) { if (glide?.run) return glide.resized(); const end = storyEnd(); let y = Math.min(s, end) * step(); if (e?.isConnected) { const r = e.getBoundingClientRect(); y = Math.max(end * step(), scrollY + r.top + part * r.height - H * LOOKED); } scrollTo({ top: y, behavior: "instant" }); glide?.resized(); spotAt = scrollY; spotDue = 0; parts(); }
function resize() {
  const w = stage.clientWidth, h = hero.clientHeight, f = stage.clientHeight; if (w === W && h === H && f === F) return; const wide = W && W !== w, stay = T && H && (w !== W || h !== H) ? (spot && (touch || scrollY === spotAt) && spotDue <= 0 ? spot : late(H)) : null; W = w; H = h; F = f;   // the pinned frame, not the window: a phone's address bar doesn't change it. F: the picture itself goes on to the bottom of the screen when that bar is folded away
  eng?.resize(W, H, ending ? H : F); intro.resize(innerWidth, innerHeight); if (wide && split) words();
  field = createField({ aspects: Array(COUNT).fill(600 / 849), pictures: FLY, count: O.count[+(W < 700)], frame: frame(), tune: { wave: 1 } }); measure(); dusk = -1; if (stay) { returnTo(stay); aim = Z = Math.min(scrollY / step(), pace.SCREENS); if (glide?.run) aim = Z = Math.min(glide.run.s, pace.SCREENS); P = paceOf(Z); speed = 0; was = new Map(); again = Math.max(again, 3); } draw(now);   // F11, zoom or a turned phone: you stay where you were
}

// ---- the cards on their way to the renderer ----
const pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false }; let held = false, forced = 0, empty = false, sway = 0, was = new Map(), wasAt = -1, shutter = 0; const lean = [0, 0];
// the mouse tilts a whole shape a little, about a point deep in it
function leaning(c) { const k = smooth(1.0, 1.5, P) * (1 - 0.75 * smooth(10.1, 10.7, P)); if (!k || (Math.abs(lean[0]) < 1e-4 && Math.abs(lean[1]) < 1e-4)) return; const deep = -650 * smooth(2.2, 3.6, P) - 665 * smooth(6.9, 7.9, P) + 1315 * smooth(9.95, 10.6, P), yaw = lean[0] * k, pitch = lean[1] * k, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), z = c.at[2] - deep, a = c.at[0] * cy + z * sy, b = z * cy - c.at[0] * sy; c.at = [a, c.at[1] * cp - b * sp, deep + c.at[1] * sp + b * cp]; c.q = qMul(qMul([Math.sin(pitch / 2), 0, 0, Math.cos(pitch / 2)], [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]), c.q); }
const SHAPE = [600 / 849, 1];
// a card of the opening, as the renderer wants it
const airborne = (c, size) => ({ id: 1000 + c.key, at: [c.x / c.m, -c.y / c.m, EYE - EYE / c.m], q: c.q, size, bend: c.bend, axis: c.axis, flutter: c.flutter, phase: c.phase, lens: [1, 0, 0], clip: 0, alpha: 1, haze: 0, ao: 0, picture: c.picture, tube: c.toward < 1 ? [c.toward, c.s, c.roll, size, Math.cos(c.angle), -Math.sin(c.angle), c.pushed[0] / c.m, -c.pushed[1] / c.m] : null, run: Math.abs(c.s) });
// the last things before drawing: how far each corner moved since the last picture (that is its blur), how sharp it is, its shadow
function finish(list, focus, f) {
  const l = ringOf(f).a / RULES.ringScale, z0 = EYE - EYE / RULES.ringScale - l, now_ = performance.now(), dt = forced || (now_ - wasAt) / 1000, moving = shutter > 0 && dt > 0.002 && dt < 0.1, k = moving ? shutter / dt : 0, next = new Map(), small = Math.min(W, H) / 900, most = 0.05 * Math.min(W, H);
  for (const c of list) {
    const q = corners(c, W, H), before = was.get(c.id); next.set(c.id, q); c.w = SHAPE[0]; c.h = SHAPE[1]; c.move = null;
    if (before && k) { const m = []; let far = 0; for (let i = 0; i < 4; i++) { const x = (q[i][0] - before[i][0]) * k, y = (q[i][1] - before[i][1]) * k; m.push(x, y); far = Math.max(far, Math.hypot(x, y)); } if (far > 0.4) { const s = far > most ? most / far : 1; c.move = m.map((v) => v * s); } }
    const D = (EYE - c.at[2]) / c.lens[0], off = Math.max(0, Math.abs(focus / D - 1) - 0.1); c.soft = c.focus ? 0 : Math.min(5 * small, 3.4 * small * off + (c.back || 0) * 3.2 * small);
    c.shadow = c.tube ? 0 : 0.3 * Math.sqrt(c.fly || 0) + 0 + (c.rest || 0); c.shadowSoft = (10 + 22 * (c.fly || 0) + (c.focus ? 16 : 0)) * small;
    const reach = (0.62 + Math.abs(c.flutter)) * c.size; let lo = c.at[2] - reach, hi = c.at[2] + reach; if (c.tube && c.tube[0] < 1) { const n = l + c.run + c.tube[3] * 0.62; lo = Math.min(lo, z0 - n); hi = Math.max(hi, z0 + n); } c.near = clamp(EYE - hi, 10, 4e4); c.far = Math.max(c.near + 0.001, clamp(EYE - lo, 10, 4e4));
  }
  was = next; wasAt = now_; return list;
}
function cards(h) {
  if (!eng || !S || ending || (h <= 0 && empty)) return 0; empty = h <= 0;
  const f = frame(), light = out3(h / 1.1), dx = pointer.x - W / 2, dy = pointer.y - H / 2, lens = 1 - 0.2 * light * Math.exp(-((Math.hypot(dx, dy) / Math.min(W, H)) ** 2) / 0.3528), size0 = cardSize(f), ring = ringOf(f), l = ring.a / RULES.ringScale, m = mood(P, S); let list = [];
  if (h > 0 && (P < 1.7 || planned !== fieldT)) {
    const fly = P < 0.09 || planned !== fieldT ? field.at(h, playing && P < 0.1 ? { ...pointer, x: W / 2 + dx * lens, y: H / 2 + dy * lens, vx: pointer.vx * lens, vy: pointer.vy * lens } : null) : [];
    // once scrolling begins the air stands still, and the way of every card into the drum is laid out
    if (P < 0.09) { if (S.plan) { S.gather(null); planned = -1; } list = fly.map((c) => airborne(c, size0)); }
    else { if (planned !== fieldT) { planned = fieldT; S.gather(fly.map((c) => airborne(c, size0))); plans.add(S.busy); }
      list = S.at(P); for (const c of list) { const o = c.own; if (o?.tube && c.t < 1) { c.tube = [mix(o.tube[0], 1, smooth(0, 0.5, c.t)), ...o.tube.slice(1)]; c.run = o.run; } } }
  } else if (h > 0) list = S.at(P);
  if (P >= 0.09) { list = plans.sort(P, list); if (P > 1) list.forEach(leaning); } else list.sort((a, b) => a.at[2] - b.at[2]);
  if (P > 8 && P < 10.2) list.forEach((c) => { c.rest = 0.1; });
  finish(list, m.focus, f); const [cx, cy] = S.centre(), go = smooth(0.2, 1.1, P), wide = mix(1, S.LD[0] * 0.95, go);
  eng.draw(list, { centre: [mix(W / 2, W / 2 + cx, go), mix(H / 2, H / 2 - cy, go)], ring: [mix(ring.R, 280 * wide, go), mix(ring.a, 99 * wide, go)], tube: [ring.R / RULES.ringScale, l, EYE - EYE / RULES.ringScale], light: light * (1 - smooth(0.1, 0.55, P)), rays: light * m.rays, edges: m.edges, frame: (P > 2.6 && P < 6.75) || P > 9.9 ? S.cut(P) : null, night: dusk }); study.list = list; return list.length;
}

// ---- the page turns navy between "Engage" and "Convert", in a circle like the loading screen ----
let dusk = -1; function night() { const g = smooth(6.55, 7.75, P); if (g === dusk) return; dusk = g; const [cx, cy] = S ? [W / 2 * (1 + S.LC[1]), H / 2 * (1 - S.LC[2])] : [W / 2, H / 2], r = g > 0 ? g * g * Math.hypot(Math.max(cx, W - cx), Math.max(cy, F - cy)) * 1.03 : -9; eng?.night(cx, cy, r); if (!eng) stage.classList.toggle("night", g > 0.5); for (const [e, x, y] of flips) e.classList.toggle("lit", r > Math.hypot(cx - x, cy - y)); panels[3].e.classList.toggle("lit", g > 0.98); }
// the menu bar and the browser's own bar take the colour of what is behind them
let tones = []; const parts = () => (tones = $$("main > section, .foot").map((e) => { const r = e.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY, e.classList.contains("navy"), e.matches(".close")]; })); new ResizeObserver(parts).observe(document.body);
let was2 = null; function tone(loading) { const y = scrollY + 40, below = tones.find(([a, b]) => y >= a && y < b), dark = below ? below[2] && !below[3] : false, k = `${dark}${loading}`; if (k === was2) return; was2 = k; $(".nav").classList.toggle("dark", dark); bright.content = loading || dark ? "#071633" : "#FAF7F1"; }
const landed = () => !!T && now >= T.landed;
// four bars, like the ones on top of a Story: how far along you are, and a way to jump
let told = ""; function story() { const on = P > 0.8 && scrollY < (pace.SCREENS + 0.6) * step(), f = bars.map((_, i) => clamp(Z / LEG - i, 0, 1)), near = Math.round(Z / LEG) - 1, k = `${on}${f.map((x) => x.toFixed(3))}`; if (k === told) return; told = k; nav.classList.toggle("telling", on); bars.forEach((b, i) => { b.firstElementChild.style.transform = `scaleX(${f[i].toFixed(3)})`; b.setAttribute("aria-current", i === near ? "step" : "false"); }); }
// phones start with small pictures; the large ones follow once someone scrolls
let sharp = !compact || !!navigator.connection?.saveData; async function sharpen() { sharp = true; const pause = () => new Promise((r) => { const wait = () => requestAnimationFrame(() => (glide.run ? wait() : setTimeout(r, 24))); wait(); });      // while a scene rests, not in the middle of a glide
  try { const store = eng.larger(600, 849); for (let i = 0; i < COUNT; i++) { const r = await fetch(`cards/${String(i + 1).padStart(2, "0")}.webp`); if (!r.ok) return; const im = await createImageBitmap(await r.blob()); await pause(); store.add(i, im); } await pause(); store.done(); study.sharp = true; again = 2; } catch { /* the small ones stay */ } }

// ---- the closing: the opening's cards come back behind "What's your story?" ----
const last = $(".close"), slot = $(".close .stage"), home = $(".film .stage"), scene = $("#scene"); let endT = 0, endField = null, endSeen = false;
new IntersectionObserver(([e]) => { endSeen = e.isIntersecting; }, { rootMargin: "20% 0px" }).observe(slot);
function closing(dt) {
  if (!eng || !W) return; if (endSeen !== ending) { ending = endSeen; if (ending) { slot.prepend(scene); eng.resize(W, H); endField = createField({ aspects: Array(COUNT).fill(600 / 849), pictures: FLY, count: O.count[+(W < 700)], frame: frame(), tune: { wave: 1 } }); endT = still ? 60 : 0; const top = slot.getBoundingClientRect().top; eng.head(rowsOf($(".ask-big"), top), VEIL); eng.quiet([...slot.querySelectorAll(".hush")].map((e) => { const r = e.getBoundingClientRect(); return [r.left - 4, r.top - top - 4, r.right + 4, r.bottom - top + 4]; }), phone() ? 30 : 64); eng.night(W / 2, H / 2, 1e5); } else { home.prepend(scene); eng.resize(W, H, F); quietAt = dusk = -1; hush(); night(); again = 3; } study.ending = ending; }
  if (!ending || document.hidden) return; const r = slot.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return;
  if (!still && r.top < innerHeight * 0.75) endT += dt; else if (!still && !endT) { eng.draw([], view(0)); return; } const at_ = pointer.active && fine && !still ? { ...pointer, y: pointer.y - r.top } : null; flight(endField.at(Math.max(1 / 60, endT), at_), out3(endT / 1.1));
}
const view = (light) => { const ring = ringOf(frame()), l = ring.a / RULES.ringScale; return { centre: [W / 2, H / 2], ring: [ring.R, ring.a], tube: [ring.R / RULES.ringScale, l, EYE - EYE / RULES.ringScale], light, rays: light, edges: 1, night: 1 }; };
function flight(list, light) { const f = frame(), size = cardSize(f), out = finish(list.map((c) => airborne(c, size)).sort((a, b) => a.at[2] - b.at[2]), 1000, f); eng.draw(out, view(light)); return out.length; }

// ---- one moment on screen ----
let lastDraw = 0, again = 2, now = 0, playing = !q.has("hold") && !still, before = 0; const FAR = { full: 1e9, fly: 1e9, hero: 1e9, head: 1e9, nav: 1e9, landed: 1e9, open: 1e9 }, bright = $("meta[name=theme-color]"), bars = $$(".bars a"), nav = $(".nav");
function draw(t) {
  if (!W) return; const Q = T || FAR, v = T && t >= T.full ? 1 : shownAt(t), landed = t >= Q.landed; $(".loader").style.display = landed ? "none" : ""; if (!landed) tone(true);
  if (!landed) { ghost.style.visibility = "hidden"; $(".loader").classList.add("drawn"); intro.frame(t, Q === FAR ? { full: 1e9, fly: 1e9 } : Q, still ? 1 : v, O, tall, home_); }
  { const g = smooth(0.03, 0.34, P), up = smooth(0.02, 0.22, P); crest.style.visibility = !FLIES && landed && g < 1 ? "visible" : "hidden"; set(crest, g ? `translateY(${pct(-20 * g)}%) rotate(${pct(-40 * g)}deg) scale(${pct(1 - g)})` : ""); spark.style.transform = up ? `translate(${pct(150 * up)}px, ${pct(-420 * up)}px) rotate(${pct(70 * up)}deg)` : "";
    if (FLIES) { const f = smooth(0.02, 0.62, P), k = mix(home_.h / landing.h, 1, f), a = Math.sin(Math.PI * f); mini.style.visibility = landed ? "" : "hidden"; mini.style.pointerEvents = f < 1 ? "none" : ""; root.classList.toggle("out", landed && f < 1); set(mini, f < 1 ? `translate(${((home_.x - landing.x) * (1 - f)).toFixed(2)}px, ${((home_.y - landing.y) * (1 - f) - 0.06 * H * a).toFixed(2)}px) rotate(${pct(-14 * a)}deg) scale(${pct(k)})` : ""); } }
  const b = bar(t, Q); set($(".bar"), b < 1 ? `translateY(calc(${pct(b - 1)} * (100% + var(--top) + 2px)))` : "");
  NAV.forEach((e, i) => { if (FLIES && e === mini) return; const y = e !== mini ? 118 * (1 - out4((t - Q.nav - (i + 1) * 0.05) / 0.65)) : 120 * (1 - back((t - Q.nav) / 0.65)); set(e, Math.abs(y) > 0.01 ? `translateY(${pct(y)}%)` : ""); });
  const h = t - Q.head, gone = (i) => smooth(0.05 + i * 0.009, 0.3 + i * 0.009, P); chars.forEach((c, i) => { const l = letterAt(h, i, LETTERS, curve), g = gone(i); set(c, `translateY(${pct(l.y - 70 * g)}%) scaleY(${+l.sy.toFixed(4)})`, +(Math.max(h > 0 ? 0.001 : 0, l.o) * (1 - g)).toFixed(3)); });
  paras.forEach((g, i) => g.forEach((l, j) => { const s = lineAt(h, 0.45 + i * 0.14, j, LETTERS); const g = gone(j * 2); set(l, `translateY(${pct(s.y - 110 * g)}%)`, +(s.o * (1 - g)).toFixed(3)); }));
  // words that have left are taken out of the page, not just made see-through: Safari on phones kept showing their last faint frame
  hero.classList.toggle("past", P > 0.62);
  panels.forEach((p, k) => { const { in: H1, off } = when(Z / LEG, k), on = H1 > 0 && off < 0.4; p.e.classList.toggle("off", !on); p.e.style.visibility = on ? "visible" : ""; if (!on) return; p.chars.forEach((c, i) => { const l = letterAt(H1, i, LETTERS, curve), g = smooth(0.012 * i, 0.012 * i + 0.24, off); set(c, `translateY(${pct(l.y - 70 * g)}%) scaleY(${+l.sy.toFixed(4)})`, +(l.o * (1 - g)).toFixed(3)); }); p.lines.forEach((e, j) => { const s = lineAt(H1, 0.22, j * 1.6, LETTERS), g = smooth(0.03 * j, 0.03 * j + 0.22, off); set(e, `translateY(${pct(s.y - 110 * g)}%)`, +(s.o * (1 - g)).toFixed(3)); }); });
  if (!ready4 && split && T && (P > 0.02 || t > Q.landed + 0.4)) { sections(); measure(); } hush(); night(); story(); if (!playing) fieldT = t - Q.hero; study.n = cards(t >= Q.hero - 1e-6 ? Math.max(0, fieldT) + 1 / 60 : 0); if (t >= Q.hero) root.classList.remove("locked");
}
const study = (window.study = { SCREENS: () => pace.SCREENS, fx: eng?.fx, get report() { return plans?.report; }, get planning() { return plans?.busy; }, get speed_() { return speed; }, look: () => "editorial", duration: LENGTH, visit, eng: () => eng, get T() { return T; }, get t() { return now; }, get ready() { return !!T; }, field: () => field.poses(), seek(t) { playing = false; now = t; draw(t); again = 2; }, get P() { return P; }, get pace() { return pace; }, get aim() { return aim; }, END, get step() { return step(); }, to(p) { root.classList.remove("locked"); scrollTo({ top: screensTo(p) * step(), behavior: "instant" }); glide.hush(); aim = Z = screensTo(p); P = p; speed = 0; was = new Map(); while (plans?.busy && P > 0) { cards(1); plans.run(50, P); } draw(now); again = 2; }, glide(u, dt = 1 / 60) { held = true; forced = dt; root.classList.remove("locked"); scrollTo({ top: screensTo(u) * step(), behavior: "instant" }); if (Math.abs(u - P) > 0.12 || dt <= 0) { was = new Map(); forced = 0; } aim = Z = screensTo(u); P = u; speed = 0; let guard = 0; while (plans?.busy && P >= 0.09 && guard++ < 40) { if (planned !== fieldT) cards(1); plans.run(50, P); } shutter = 1 / 75; draw(now); forced = 0; }, free() { held = false; again = 2; }, get held() { return held; }, play(from) { if (from !== undefined) { now = from; fieldT = T ? from - T.hero : 0; } playing = true; before = 0; }, pause() { playing = false; } });
history.scrollRestoration = "manual"; addEventListener("resize", resize); resize();
const at = (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY }); let px = null;
addEventListener("pointermove", (e) => { at(e); pointer.active = e.pointerType === "mouse" || e.buttons > 0; }, { passive: true }); addEventListener("pointerdown", (e) => { at(e); pointer.active = true; }, { passive: true }); for (const n of ["pointerup", "pointercancel"]) addEventListener(n, (e) => e.pointerType !== "mouse" && (pointer.active = false), { passive: true }); root.addEventListener("pointerleave", () => (pointer.active = false));

// the story follows the scroll like something with weight: a spring that never overshoots. Exact at any frame rate; speed never jumps
const follow = (dt) => { if (still) { Z = LEG * clamp(Math.round(aim / LEG), 0, 4); P = paceOf(Z); return; } const w = glide.run || glide.near ? 24 : fine ? 11.5 : 17, x = Z - aim, e = Math.exp(-w * dt), v = (speed + w * x) * dt; Z = aim + (x + v) * e; speed = (speed - w * v) * e; if (Math.abs(Z - aim) < 2e-5 && Math.abs(speed) < 1e-4) { Z = aim; speed = 0; } P = paceOf(Z); };
// a small scroll is enough: the page then glides to the next resting place of the story by itself (glide.js). ?free=1 scrolls the ordinary way
let places = [], placesFor = null; const stopsNow = () => { const h = $(".film").offsetHeight / step(); if (placesFor !== pace || Math.abs(h - places.at(-1)) > 1e-3) { placesFor = pace; places = [0, 1, 2, 3, 4].map((i) => i * LEG).concat(h); } return places; };
const menu = $(".sheet"); glide = createGlide({ stops: stopsNow, step, ready: () => !still && !!T && !!W && !held && !q.has("free") && !root.classList.contains("locked") && !menu.open }); study.guide = glide;
// if pictures take too long, draw fewer pixels (never fewer cards). Measured while something moves; one step at a time
// Not in Safari: its engine can lose the picture when a canvas changes size while it is running (seen in a test build, 2026-12-23)
const SAFARI = /^((?!chrome|crios|android|edg).)*safari/i.test(navigator.userAgent); let slow = 0, seen_ = 0; const governor = (dt) => { if (glide.run) { seen_++; slow += dt > 0.0215 ? 1 : 0; return; } if (!eng || eng.scale < 0.62 || SAFARI) return; seen_++; slow += dt > 0.0215 ? 1 : 0; if (seen_ < 45) return; if (slow > 0.4 * seen_) eng.scale *= 0.84; seen_ = slow = 0; };
let live = 0; const first = q.get("at"), from_ = q.get("from"), fine = matchMedia("(pointer: fine)").matches; function tick(ms) {
  requestAnimationFrame(tick); if (!before) before = ms; const dt = Math.min(0.05, (ms - before) / 1000); before = ms;
  if (!T) { live += dt; shown = chase(shown, loadedAt(performance.now() / 1000), dt, O); visit.push([live, shown]); if (shown >= 1) { T = times(live, O); fieldT = live - T.hero; parent !== window && parent.postMessage({ opening: "ready", T }, "*"); if (from_ !== null) { now = T.hero + 3; fieldT = 3; root.classList.remove("locked"); sections(); measure(); study.to(+from_); } else if (first) study.seek(+first); else if (still) { now = 60; again = 2; } } if (playing) { now = live; draw(now); } return; }
  const place_ = glide.tick(dt); aim = Math.min(place_ ?? scrollY / step(), pace.SCREENS); const was = P; follow(dt); { const r = glide.run; plans?.run(r ? (P < 0.7 ? 6 : 2.5) : 7, P, r ? paceOf(r.to) : 99); }      // during a glide only what this change needs; the rest is worked out while a scene rests
  if (P !== was) again = Math.max(again, 2); if (scrollY !== spotAt) { spotAt = scrollY; if (glide.run || scrollY <= (pace.SCREENS + 1) * H) spot = { s: glide.run?.s ?? scrollY / step() }; else if (spotDue <= 0) spotDue = 0.12; } if (spotDue > 0 && (spotDue -= dt) <= 0) remember(); tone(!landed()); story(); closing(dt); if (eng && !sharp && P > 0.3) sharpen();
  if (!playing && again) { again--; draw(now); }          // Safari only shows what is drawn inside a frame
  if (held && T && now > T.landed + 2) return; if (!playing || document.hidden || !dt || (now > T.landed + 2 && scrollY > (pace.SCREENS + 1) * step())) return;      // the opening always finishes, also when someone is already further down
  const mouse = pointer.active && fine && P > 0.9 ? [((pointer.x / W) * 2 - 1) * 0.075, ((pointer.y / H) * 2 - 1) * 0.05] : [0, 0], e4 = 1 - Math.exp(-dt / 0.35); let moved = 0; for (const i of [0, 1]) { const d = (mouse[i] - lean[i]) * e4; lean[i] += d; moved += Math.abs(d); } if (moved > 2e-5) again = Math.max(again, 1);
  shutter = 1 / 75; const idle = P > 8.7 && P < 10.75 && !still; if (idle) { sway += dt; S && (S.spin = 8 * Math.sin(sway * 0.55)); } if (P >= 0.09 && !again && !idle && now > T.landed + 2) return; governor((performance.now() - lastDraw) / 1000); lastDraw = performance.now(); again = Math.max(0, again - 1);        // once a shape stands still there is nothing to draw
  const on = pointer.active && px, vx = on ? (pointer.x - px[0]) / dt : 0, vy = on ? (pointer.y - px[1]) / dt : 0; pointer.vx += (vx - pointer.vx) * 0.35; pointer.vy += (vy - pointer.vy) * 0.35; px = pointer.active ? [pointer.x, pointer.y] : null;
  const d = dt * (study.speed || 1);   now += d; fieldT += d * (1 - smooth(0.01, 0.09, P)); draw(now); shutter = 0;
}
requestAnimationFrame(tick);
if (parent !== window) addEventListener("message", (e) => { if (e.source !== parent) return; const m = e.data || {}; if (m.v2 === "seek") study.seek(m.value); if (m.v2 === "play") study.play(m.value); if (m.v2 === "pause") study.pause(); if (m.v2 === "speed") study.speed = m.value; });

bars.forEach((b, i) => b.addEventListener("click", (e) => { e.preventDefault(); const s = LEG * (i + 1); if (still) scrollTo({ top: s * step(), behavior: "instant" }); else glide.to(s, 4); }));
if (!eng) { root.classList.add("nogl"); }
