// Builds the site into dist/: bun build.ts <version number>. Needs bun and python with fontTools (for the outline of the É).
const here = import.meta.dir, v = process.argv[2] || "1";
const r = await Bun.build({ entrypoints: [here + "/src/page.js"], minify: true, target: "browser", format: "esm" });
if (!r.success) { console.log(r.logs); process.exit(1); }
const t = await r.outputs[0].text(); await Bun.write(here + "/dist/app.js", t); console.log("app.js", (t.length / 1024).toFixed(1), "KB, packed", (Bun.gzipSync(new TextEncoder().encode(t)).length / 1024).toFixed(1), "KB");
console.log((await Bun.$`python ${here}/make-html.py ${v}`.text()).trim());
