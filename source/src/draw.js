// The card renderer of opening-a, plus two numbers per card: a frame that cuts it (0 none, 1 the floor's, 2 the grid's) and how solid it is.
// Everything is in greys; the page turns grey into navy and cream.
const CARD_VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec2 aAt; layout(location=1) in vec3 iAt; layout(location=2) in vec4 iQ; layout(location=3) in vec2 iShape; layout(location=4) in vec4 iPaper; layout(location=5) in vec4 iLens; layout(location=6) in vec4 iTube; layout(location=7) in vec4 iWay; layout(location=8) in vec3 iMore; layout(location=9) in vec3 iLayer;
uniform mat4 projectionMatrix; const float EYE = 1000.0;
uniform float uSlots, uFit; uniform vec3 uTube;
out vec2 vUv; out vec3 vN; out vec2 vLit; flat out vec4 vCut;
vec3 rot(vec4 q, vec3 v) { vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
void main() {
  vUv = aAt + 0.5; vCut = vec4(iShape.x / iShape.y, iLayer);
  vec2 d = aAt * iShape;                 // the quad scaled to the card's own shape
  float ca = cos(iPaper.y), sa = sin(iPaper.y);
  float u = d.x * ca + d.y * sa, w = -d.x * sa + d.y * ca;   // across / along the bend axis
  float z = 0.0, tilt = 0.0, bu = u;
  if (abs(iPaper.x) > 1e-4) { float r = iShape.x / iPaper.x; tilt = u / r; bu = r * sin(tilt); z = r * (1.0 - cos(tilt)); }
  float k = 3.14159265 / max(iShape.x, iShape.y), ph = w * k + iPaper.w;
  z += iPaper.z * sin(ph);                          // half a wave of sway along the longer side
  vec3 nrm = normalize(vec3(-sin(tilt), -iPaper.z * k * cos(ph), cos(tilt)));
  vec3 p = vec3(bu * ca - w * sa, bu * sa + w * ca, z);
  vec3 world = iAt + rot(iQ, p * iLens.w);
  vec3 n = normalize(rot(iQ, vec3(nrm.x * ca - nrm.y * sa, nrm.x * sa + nrm.y * ca, nrm.z)));
  float shown = 1.0;
  if (iTube.w > 0.0) {                              // opening: the card slides up the inside of a flared tube and over its lip
    float R = uTube.x, lip = uTube.y; vec2 out2 = iWay.xy, side = vec2(-out2.y, out2.x);
    float cr = cos(iTube.z), sr = sin(iTube.z);
    vec2 e = mat2(cr, sr, -sr, cr) * d * iTube.w;   // the flat card, turned on the tube's skin
    float s = iTube.y + dot(e, out2);               // distance travelled past the start of the lip
    vec2 prof = vec2(R - lip, s), dirp = vec2(0.0, 1.0); // (radius, height) along the profile, and its direction
    if (s > 0.0) { float bendMax = 2.268928, a = min(s / lip, bendMax), rest = max(0.0, s - lip * bendMax);
      dirp = vec2(sin(a), cos(a)); prof = vec2(R - lip * cos(a), lip * sin(a)) + rest * dirp; }
    vec3 onTube = vec3(out2 * prof.x + side * dot(e, side) + iWay.zw, uTube.z - lip + prof.y);
    world = mix(onTube, world, iTube.x); n = normalize(mix(vec3(-out2 * dirp.y, dirp.x), n, iTube.x));
    shown = mix(smoothstep(0.0, 0.42 * 1.5707963 * lip, s), 1.0, iTube.x);   // appears as it rounds the lip
  }
  vN = n;
  gl_Position = projectionMatrix * vec4(world.xy, world.z - EYE, 1.0);
  // depth: each card has its own slot (later = nearer) so crossings resolve per card, not per pixel
  float far = clamp((gl_Position.w - iMore.y) / max(iMore.z - iMore.y, 1e-3), 0.0, 1.0);
  vLit = vec2(shown, (uSlots - 1.0 - iMore.x + 0.999 * far) / uSlots);
  gl_Position.xy = gl_Position.xy * iLens.x + iLens.yz * gl_Position.w;   // per-card lens: zoom and shift
  gl_Position.y = gl_Position.y * uFit + (1.0 - uFit) * gl_Position.w;   // the scene fills the top part, the canvas may go on below it
}`;
const CARD_FRAG = /* glsl */ `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray uPics; uniform float uLift; uniform vec4 uFrame[2], uFade[2]; const float SHADE = 0.3, EDGE = 0.14, ROUND = 0.02; const vec3 LIGHT = vec3(-0.34783, 0.49690, 0.79505);
in vec2 vUv; in vec3 vN; in vec2 vLit; flat in vec4 vCut; out vec4 col_;
void main() {
  vec2 uv = vUv; vec3 n = normalize(vN);
  if (!gl_FrontFacing) { uv.x = 1.0 - uv.x; n = -n; }   // the back shows the picture the right way round
  vec4 col = vec4(texture(uPics, vec3(uv.x, 1.0 - uv.y, vCut.y)).rrr, 1.0);
  col.rgb = uLift + col.rgb * (1.0 - uLift);                               // on a navy ground the darkest cards stay a step lighter
  // signed distance in pixels from the rounded edge
  vec2 px = max(fwidth(vUv), vec2(1e-6)); vec2 hs = 0.5 / px;
  float r = 0.5 * ROUND * (1.0 / px.x + vCut.x / px.y);
  vec2 qq = abs(vUv - 0.5) / px - (hs - r);
  float inside = r - length(max(qq, 0.0)) - min(max(qq.x, qq.y), 0.0);
  col.rgb *= 1.0 - EDGE * (1.0 - smoothstep(0.0, 1.4, inside));          // a hair of shade along the edge
  float lit = dot(n, LIGHT);
  float dim = 1.0 - SHADE * (1.0 - smoothstep(-0.1, 0.8, lit));           // darker as it turns from the light
  float a = vLit.x * clamp(inside, 0.0, 1.0) * vCut.w;
  if (vCut.z > 0.5) { bool g = vCut.z > 1.5; vec4 b = g ? uFrame[1] : uFrame[0], s = g ? uFade[1] : uFade[0]; vec2 f = gl_FragCoord.xy; a *= smoothstep(0.0, s.x, f.x - b.x) * smoothstep(0.0, s.z, b.z - f.x) * smoothstep(0.0, s.y, f.y - b.y) * smoothstep(0.0, s.w, b.w - f.y); }
  if (a < 0.004) discard;
  gl_FragDepth = vLit.y;
  col_ = vec4(col.rgb * dim, a);
}`;
const POST_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uScene; uniform vec2 uSize, uCentre, uRing; uniform float uLight, uPixel; uniform vec3 uPaper; uniform vec4 uQuiet[2]; uniform float uSoft; uniform vec3 uHole; uniform vec4 uHead[2]; uniform vec2 uVeil;
in vec2 vUv; out vec4 col_;
vec4 tap(vec2 p) { vec2 uv = p / uSize; if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec4(0.0); return texture(uScene, uv); }
float sm(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
void main() {
  vec2 p = vUv * uSize, c = p - uCentre; float dist = length(c); float shorter = min(uSize.x, uSize.y);
  float q0 = dist / shorter; c *= 1.0 - 0.2 * uLight * exp(-q0 * q0 / 0.3528); p = uCentre + c; dist = length(c);   // opening lens: the middle seen larger
  vec2 dir = dist > 0.0 ? c / dist : vec2(0.0);
  float x = (dist - uRing.x) / max(uRing.y, 1.0);
  float near = uLight * exp(-pow((x + 1.0) / 0.6, 2.0));
  vec2 e = abs(2.0 * vUv - 1.0);
  float far = sm((max(e.x, e.y) - 0.8) / 0.2);                     // towards the frame's edges
  float reach = (uRing.y * near * 0.46 + shorter * far * 0.058);
  vec3 colour = vec3(0.0), cover = vec3(0.0), wsum = vec3(0.0);
  if (reach < 0.75 * uPixel) { vec4 s = tap(p); colour = s.rgb; cover = vec3(s.a); wsum = vec3(1.0); }
  else {
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float taps = clamp(ceil(reach / (3.0 * uPixel)), 4.0, 16.0);
    for (int i = 0; i < 16; i++) { if (float(i) >= taps) break;
      float t = (float(i) + grain) / taps; vec4 s = tap(p + dir * reach * (t - 0.5));
      colour += s.rgb; cover += s.a; wsum += 1.0; }
  }
  colour /= wsum; cover /= wsum;
  for (int i = 0; i < 2; i++) { vec2 o = max(max(uQuiet[i].xy - gl_FragCoord.xy, gl_FragCoord.xy - uQuiet[i].zw), 0.0); float keep = smoothstep(0.0, uSoft, length(o)); colour *= keep; cover *= keep; }   // cards fade where the small text stands
  float veil = 0.0; for (int i = 0; i < 2; i++) { vec2 o = max(max(uHead[i].xy - gl_FragCoord.xy, gl_FragCoord.xy - uHead[i].zw), 0.0); veil = max(veil, 1.0 - smoothstep(0.0, uVeil.y, length(o))); } veil = 1.0 - veil * uVeil.x; colour *= veil; cover *= veil;   // and turn pale behind the headline
  float glow = uLight * exp(-pow(dist / max(0.8 * (uRing.x - uRing.y), 1.0), 2.0));   // cards come out of white light in the middle
  vec3 paper = uPaper * clamp(length(gl_FragCoord.xy - uHole.xy) - uHole.z + 0.5, 0.0, 1.0);
  vec3 outc = paper * (1.0 - cover) + mix(colour, cover * paper, glow);
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 17.0, vec2(0.06711056, 0.00583715))));
  col_ = vec4(outc + (noise - 0.5) / 255.0, 1.0);
}`;

const POST_VERT = `#version 300 es
in vec2 aAt; out vec2 vUv; void main() { vUv = aAt * 0.5 + 0.5; gl_Position = vec4(aAt, 0.0, 1.0); }`;
const FLOATS = 31, PARTS = [3, 4, 2, 4, 4, 4, 4, 3, 3], CUTS = 28;      // numbers per card, in the order of the inputs above

export function createEngine(canvas, { width, height, layers, ground, lift = 0, count = 40, cap = 2 }) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" }); if (!gl) return null;
  const data = new Float32Array(count * FLOATS), kept = new Map(); let W = 1, H = 1, V = 1, dpr = 1, quiet = [], soft = 60, head = [], veil = 0, hole = [0, 0, -9], g;
  function program(vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, "aAt"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || "shader"); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n.replace("[0]", "")] = gl.getUniformLocation(p, n); } return { p, u }; }
  function make() {
    const half = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"); g = { half, card: program(CARD_VERT, CARD_FRAG), post: program(POST_VERT, POST_FRAG) };
    const at = [], idx = [], n = CUTS + 1; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) at.push(x / CUTS - 0.5, 0.5 - y / CUTS); for (let y = 0; y < CUTS; y++) for (let x = 0; x < CUTS; x++) { const a = y * n + x, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const buffer = (kind, d, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, d, use); return b; };
    g.cards = gl.createVertexArray(); gl.bindVertexArray(g.cards); buffer(gl.ARRAY_BUFFER, new Float32Array(at)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx)); g.n = idx.length;
    g.live = buffer(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); let off = 0; PARTS.forEach((s, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, s, gl.FLOAT, false, FLOATS * 4, off * 4); gl.vertexAttribDivisor(i + 1, 1); off += s; });
    g.full = gl.createVertexArray(); gl.bindVertexArray(g.full); buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    art();
    g.scene = gl.createTexture(); g.depth = gl.createRenderbuffer(); g.fbo = gl.createFramebuffer(); for (const [i, im] of kept) put(i, im); g.fresh = true; room();
  }
  function art() {
    gl.activeTexture(gl.TEXTURE0);
    g.pics = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, g.pics); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.floor(Math.log2(Math.max(width, height))), gl.R8, width, height, layers); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic"); if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  function put(i, im) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, g.pics); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, width, height, 1, gl.RED, gl.UNSIGNED_BYTE, im); g.fresh = true; }
  function room() {
    const w = canvas.width, h = canvas.height; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g.scene); gl.texImage2D(gl.TEXTURE_2D, 0, g.half ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, g.half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindRenderbuffer(gl.RENDERBUFFER, g.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g.scene, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, g.depth); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault()); canvas.addEventListener("webglcontextrestored", make); make();
  return {
    picture(i, im) { kept.set(i, im); if (!gl.isContextLost()) put(i, im); }, get lost() { return gl.isContextLost(); }, gl,
    resize(w, v, h = v) { W = w; H = h; V = v; dpr = Math.min(devicePixelRatio || 1, cap); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); if (!gl.isContextLost()) room(); },     // v: height of the scene, h: of the canvas
    get tall() { return H; },
    navy(x, y, r, l) { hole = [x, y, r]; lift = l; },                      // a dark circle in the page, and how far dark cards are lifted off it
    pictures(w, h, list) { width = w; height = h; kept.clear(); list.forEach((im, i) => kept.set(i, im)); if (gl.isContextLost()) return; gl.deleteTexture(g.pics); art(); for (const [i, im] of kept) put(i, im); },   // the same pictures, larger
    head(rects, k) { head = rects; veil = k; },                            // the same, but cards only turn pale: k 0…1
    quiet(rects, s) { quiet = rects; soft = s; },                         // [left, top, right, bottom] in page px: cards fade out there
    // cards: rows of 31 numbers; view: { fov, centre, ring, tube, light, frames }
    draw(rows, view) {
      if (gl.isContextLost()) return; const n = Math.min(count, rows.length); for (let i = 0; i < n; i++) data.set(rows[i], i * FLOATS); const w = canvas.width, h = canvas.height, { card, post } = g;
      if (g.fresh && n) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, g.pics); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); g.fresh = false; }
      gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, g.live); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * FLOATS); gl.useProgram(card.p); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        const F = view.fov, a = 10, b = 40000; gl.uniformMatrix4fv(card.u.projectionMatrix, false, [F / (W / V), 0, 0, 0, 0, F, 0, 0, 0, 0, (b + a) / (a - b), -1, 0, 0, (2 * b * a) / (a - b), 0]); gl.uniform1f(card.u.uSlots, n); gl.uniform1f(card.u.uFit, V / H); gl.uniform4fv(card.u.uFade, (view.fades || [[1, 1, 1, 1], [1, 1, 1, 1]]).flatMap((s) => s.map((x) => Math.max(1, x * dpr)))); gl.uniform3fv(card.u.uTube, view.tube); gl.uniform1f(card.u.uLift, lift); gl.uniform1i(card.u.uPics, 0); gl.uniform4fv(card.u.uFrame, view.frames.flatMap((b) => [b[0] * dpr, (H - b[3]) * dpr, b[2] * dpr, (H - b[1]) * dpr]));
        gl.bindVertexArray(g.cards); gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0, n); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(post.p); gl.uniform1i(post.u.uScene, 1); gl.uniform2f(post.u.uSize, W * dpr, H * dpr); gl.uniform2f(post.u.uCentre, view.centre[0] * dpr, (H - view.centre[1]) * dpr); gl.uniform2f(post.u.uRing, view.ring[0] * dpr, view.ring[1] * dpr);
      gl.uniform1f(post.u.uLight, view.light); gl.uniform1f(post.u.uPixel, dpr); gl.uniform3fv(post.u.uPaper, ground); gl.uniform3f(post.u.uHole, hole[0] * dpr, (H - hole[1]) * dpr, hole[2] * dpr); gl.uniform1f(post.u.uSoft, soft * dpr); gl.uniform2f(post.u.uVeil, veil, 40 * dpr); gl.uniform4fv(post.u.uHead, [0, 1].flatMap((i) => { const r = head[i]; return r ? [r[0] * dpr, (H - r[3]) * dpr, r[2] * dpr, (H - r[1]) * dpr] : [-9e4, -9e4, -9e4, -9e4]; })); gl.uniform4fv(post.u.uQuiet, [0, 1].flatMap((i) => { const r = quiet[i]; return r ? [r[0] * dpr, (H - r[3]) * dpr, r[2] * dpr, (H - r[1]) * dpr] : [-9e4, -9e4, -9e4, -9e4]; }));
      gl.bindVertexArray(g.full); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    },
  };
}
