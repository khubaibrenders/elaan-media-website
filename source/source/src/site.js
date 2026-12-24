// Everything below the scroll story, plus the phone menu: packages with their month, headings that rise, the booking button.
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], root = document.documentElement;

// ---- phone menu ----
const sheet = $(".sheet"), openMenu = $(".nav .menu"), shut = () => sheet.close();
openMenu.addEventListener("click", () => sheet.showModal()); $(".shut").addEventListener("click", shut); sheet.addEventListener("click", (e) => { if (e.target.closest("a")) shut(); }); matchMedia("(min-width: 1025px)").addEventListener("change", (e) => e.matches && sheet.open && shut());

// ---- headings rise once, the first time they are seen ----
const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("seen"); seen.unobserve(e.target); } }), { rootMargin: "0px 0px -12% 0px", threshold: 0.15 });
const groups = [[".mean-text"], [".ways h3"], [".tabs button"], [".proof"], [".claims-text p"], [".about .big"]]; for (const [q] of groups) { let n = 0, was = null; for (const e of $$(q)) { e.classList.add("rise"); n = e.parentElement === was ? n + 1 : 0; was = e.parentElement; e.style.setProperty("--n", n); } }
$$(".up, .proof li, .month, .way, .rise").forEach((e) => seen.observe(e));

// ---- the curve on top of a section: full when it comes in at the bottom of the window, flat before it reaches the menu bar ----
if (!matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(location.search).has("motion")) { const list = $$(".services, .packages, .claims, .close").map((e) => ({ e, was: "" })); let due = false; const bend = () => { due = false; const h = innerHeight; for (const s of list) { const t = s.e.getBoundingClientRect().top / h, x = Math.min(1, Math.max(0, (t - 0.12) / 0.78)), v = t > 1.3 || t < -0.1 ? "0" : (x * x * (3 - 2 * x)).toFixed(3); if (v !== s.was) s.e.style.setProperty("--arc", (s.was = v)); } }, ask = () => { if (!due) { due = true; requestAnimationFrame(bend); } }; addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); ask(); }

// ---- pictures that move with the page, the way the cards above do: they come in tilted, small and close to the reader's eye level, and lie flat once they are in the middle ----
const ease3 = (x) => ((x = Math.min(1, Math.max(0, x))), 1 - (1 - x) ** 3), flat = matchMedia("(prefers-reduced-motion: reduce)").matches && !new URLSearchParams(location.search).has("motion"), put = (e, t) => { if (e.was !== t) e.style.transform = e.was = t; };
if (!flat) {
  const opens = [...$$(".open").map((e) => [e, e.firstElementChild, -5]), ...$$(".tilt").map((e, i) => [e, e.firstElementChild.firstElementChild, i ? 3.5 : -3.5])], pile = $$(".aim .pic"), prints = pile.map((e) => e.firstElementChild), rowOf = $(".aims"); let due = false;
  const topOf = (e) => { let y = -scrollY; for (; e; e = e.offsetParent) y += e.offsetTop; return y; };       // the place on the page without the movement itself
  const move = () => { due = false; const h = innerHeight, slim = innerWidth <= 900;
    for (const [e, pic, turn] of opens) { const t = topOf(e) / h; if (t > 1.4 || t < -1.6) continue; const x = Math.min(1, Math.max(0, (1.02 - t) / 0.8)), k = (1 - x) ** 2.2, box = e.classList.contains("tilt") ? e.firstElementChild : e; put(box, k ? `perspective(1400px) translateY(${(-6 * k).toFixed(2)}%) rotateX(${(26 * k).toFixed(2)}deg) rotate(${(turn * k).toFixed(2)}deg) scale(${(1 - 0.42 * k).toFixed(4)})` : ""); put(pic, k ? `scale(${(1 + 0.32 * k).toFixed(4)})` : ""); }
    const at = topOf(rowOf) / h; if (at > 1.3 || at + rowOf.offsetHeight / h < -0.3) return;
    if (slim) { const w = rowOf.clientWidth; prints.forEach((p, i) => { const c = pile[i].parentElement, d = (c.offsetLeft - rowOf.offsetLeft + c.offsetWidth / 2 - rowOf.scrollLeft - w / 2) / w, x = Math.max(-1, Math.min(1, d)); put(p, `perspective(900px) translateX(${(x * -16).toFixed(1)}%) rotateY(${(x * -38).toFixed(1)}deg)`); }); return; }
    // the pile: each picture swings up from below onto the ones before it, and those sink back a little
    const seat = parseFloat(getComputedStyle(pile[0]).top), inAt = pile.map((p, i) => { const home = topOf(rowOf) + (i ? rowsTop[i] : 0); return i ? ease3(1 - (home - seat) / (0.62 * h)) : 1; });
    prints.forEach((p, i) => { let under = 0; for (let j = i + 1; j < 4; j++) under += inAt[j]; const k = 1 - inAt[i]; put(p, `perspective(1400px) translateY(${(-0.9 * under).toFixed(2)}rem) rotateX(${(-34 * k).toFixed(2)}deg) rotate(${(7 * k).toFixed(2)}deg) scale(${(1 - 0.045 * under + 0.06 * k).toFixed(4)})`); }); };
  let rowsTop = []; const plan = () => { rowsTop = $$(".aim .words").map((e) => e.offsetTop - rowOf.offsetTop); prints.forEach((p) => put(p, "")); ask(); }, ask = () => { if (!due) { due = true; requestAnimationFrame(move); } };
  addEventListener("scroll", ask, { passive: true }); rowOf.addEventListener("scroll", ask, { passive: true }); addEventListener("resize", plan); addEventListener("load", plan); document.fonts.ready.then(plan); plan();
}

// ---- packages: an example month of four weeks, Monday to Sunday ----
const ICON = { reel: '<svg viewBox="0 0 12 12"><path d="M3 1.6v8.8L10.4 6z"/></svg>', call: '<svg viewBox="0 0 24 24"><path d="M6.6 3 9.8 3l1.6 4.4-2.2 1.7a12 12 0 0 0 5.7 5.7l1.7-2.2L21 14.200v3.200A3.400 3.400 0 0 1 17.600 21 14.600 14.600 0 0 1 3 6.400 3.400 3.400 0 0 1 6.600 3z"/></svg>', report: '<svg viewBox="0 0 24 24"><path d="M4 20V11h4v9zM10 20V4h4v16zM16 20v-6h4v6z"/></svg>' };
const MONTH = {
  announce: { posts: [0, 2, 4], reels: [2], calls: [], report: 24, ads: null, film: "you film" },
  amplify: { posts: [0, 1, 3, 4], reels: [1, 4], calls: [2], report: 23, ads: [6, 8], film: "you film" },
  elaan: { posts: [0, 1, 3, 4], reels: [1, 4], calls: [2, 16], report: 23, ads: [15, 20], film: "we film" },
};
const STILLS = [0, 1, 2, 3, 4, 5, 6, 7], REELS = [8, 9, 10, 11, 12, 13, 14, 15], ADS = [15, 7, 10, 3, 12, 6, 13, 0, 9, 5, 2, 14, 1, 8, 11, 4];       // which small picture stands where
const days = $(".days"), key = $(".key"), ads = $(".ads"), tabs = $$("[role=tab]"), plans = $$(".plan"), about = $(".ask .chosen");
days.innerHTML = ["M", "T", "W", "T", "F", "S", "S"].map((d) => `<b>${d}</b>`).join("") + Array.from({ length: 28 }, (_, i) => `<div style="--i:${(i % 7) + Math.floor(i / 7) * 2}"><u></u></div>`).join(""); const cells = $$("div", days);
function month(name) {
  const m = MONTH[name]; let still = 0, reel = 0, posts = 0, reels = 0;
  cells.forEach((c, i) => { const d = i % 7, post = m.posts.includes(d), isReel = post && m.reels.includes(d), call = m.calls.includes(i), kind = isReel ? "reel" : post ? "still" : call ? "call" : m.report === i ? "report" : ""; const n = isReel ? REELS[reel++ % 8] : post ? STILLS[still++ % 8] : -1; posts += post; reels += isReel; if (c.dataset.kind !== kind || c.dataset.n !== String(n)) { c.dataset.kind = kind; c.dataset.n = n; const u = document.createElement("u"); if (n >= 0) u.style.backgroundPosition = `${((n % 8) / 7) * 100}% ${n > 7 ? 100 : 0}%`; u.innerHTML = ICON[kind] || ""; c.replaceChildren(u); } });
  key.innerHTML = [["still", `${posts - reels} carousels and stills`], ["reel", `${reels} reels, ${m.film}`], m.calls.length && ["call", m.calls.length > 1 ? `${m.calls.length} strategy calls` : "1 strategy call"], ["report", "1 report"]].filter(Boolean).map(([k, t]) => `<li><i class="${k}">${ICON[k] || ""}</i>${t}</li>`).join("");
  ads.hidden = !m.ads; if (m.ads) { ads.firstElementChild.textContent = `Plus ${m.ads[0]} to ${m.ads[1]} ad creatives`; ads.lastElementChild.innerHTML = Array.from({ length: m.ads[1] }, (_, i) => `<i${i >= m.ads[0] ? ' class="maybe"' : ""} style="--i:${i};background-position:${((ADS[i % 16] % 8) / 7) * 100}% ${ADS[i % 16] > 7 ? 100 : 0}%"></i>`).join(""); }
}
function choose(tab, focus) { tabs.forEach((t) => { const on = t === tab; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; }); plans.forEach((p) => p.classList.toggle("on", p.id === tab.getAttribute("aria-controls"))); about.textContent = ` about ${$("b", tab).textContent}`; month(tab.getAttribute("aria-controls")); if (focus) tab.focus(); }
tabs.forEach((t, i) => { t.addEventListener("click", () => choose(t)); t.addEventListener("keydown", (e) => { const k = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: 2 }[e.key]; if (k === undefined) return; e.preventDefault(); choose(tabs[(k + 3) % 3], true); }); });
choose(tabs[1]);

// ---- services on phones: a row you swipe through, with dots like under a post ----
const row = $(".aims"), dots = $$(".dots i"), slim = matchMedia("(max-width: 900px)"), stop = () => (row.tabIndex = slim.matches ? 0 : -1); slim.addEventListener("change", stop); stop(); row.addEventListener("scroll", () => { const n = Math.round((row.scrollLeft / Math.max(1, row.scrollWidth - row.clientWidth)) * 3); dots.forEach((d, i) => d.classList.toggle("on", i === n)); }, { passive: true });

// ---- booking: the real addresses go into <html data-booking="https://…" data-email="…">. Until then the buttons say so instead of leading nowhere ----
const { booking, email } = root.dataset, soon = $(".soon");
$$("[data-book]").forEach((a) => { if (booking) { a.href = booking; a.target = "_blank"; a.rel = "noopener"; } else a.addEventListener("click", (e) => { e.preventDefault(); soon.textContent = "Preview: the booking link isn’t connected yet."; }); });
$$("[data-mail]").forEach((a) => { if (email) a.href = `mailto:${email}`; else a.addEventListener("click", (e) => { e.preventDefault(); soon.textContent = "Preview: the email address isn’t connected yet."; }); });
