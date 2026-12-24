// The card renderer (WebGL2, no library). Cards are drawn from far to near; before a card, its soft shadow falls on the cards behind it, never on the page.
// Each card is blurred along its own movement (turning included) and by its distance from the point of focus. A last pass draws the picture out
// into rays with parting colours, and lays it on the paper. One set of colour pictures serves both looks: "duo" turns them into navy and cream.
const TEXELS = 11;
const HEAD = /* glsl */ `#version 300 es
precision highp float; precision highp int;`;
const CARD_VERT = HEAD + /* glsl */ `
layout(location=0) in vec2 aAt;
uniform mat4 projectionMatrix; uniform highp sampler2D uCards; uniform int uFirst; uniform float uSlots, uFit, uShade, uPixel; uniform vec2 uHalf; uniform vec3 uTube; const float EYE = 1000.0;
out vec2 vUv; out vec3 vN; out vec2 vMove; out vec2 vLit; flat out vec4 vCut; flat out vec4 vLook; flat out float vAo;
vec3 rot(vec4 q, vec3 v) { vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
void main() {
  int row = uFirst + gl_InstanceID;
  #define T(k) texelFetch(uCards, ivec2(k, row), 0)
  vec4 at = T(0), q = T(1), shape = T(2), more = T(3), lens = T(4), tube = T(5), way = T(6), far4 = T(7), m0 = T(8), m1 = T(9), sh = T(10);
  float size = at.w, soft = far4.w, bend = shape.z, axis = shape.w, flutter = more.x, slot = float(row);
  // the sheet drawn is a little larger than the card: room for its blur or its shadow
  vec2 px = shape.xy * size * EYE * more.z / max(1.0, EYE - at.z) / uPixel;      // its size on the screen, in the picture's own pixels
  float stretch = max(max(length(m0.xy), length(m0.zw)), max(length(m1.xy), length(m1.zw)));
  vec2 room = 1.0 + 2.0 * (uShade > 0.5 ? vec2(sh.y) : vec2(soft + 0.5 * stretch + 1.5)) / max(px, vec2(8.0)); room = min(room, vec2(3.0));
  vec2 a = aAt * room; vUv = a + 0.5;
  vMove = mix(mix(m0.xy, m0.zw, vUv.x), mix(m1.zw, m1.xy, vUv.x), clamp(vUv.y, -0.5, 1.5));
  vCut = vec4(shape.x / shape.y, far4.z, more.w, lens.z); vLook = vec4(lens.w, soft, sh.x, sh.y); vAo = more.y;
  vec2 d = a * shape.xy; float ca = cos(axis), sa = sin(axis), u = d.x * ca + d.y * sa, w = -d.x * sa + d.y * ca, z = 0.0, tilt = 0.0, bu = u;
  if (abs(bend) > 1e-4) { float r = shape.x / bend; tilt = u / r; bu = r * sin(tilt); z = r * (1.0 - cos(tilt)); }
  float k = 3.14159265 / max(shape.x, shape.y), ph = w * k + sh.w;
  z += flutter * sin(ph); vec3 nrm = normalize(vec3(-sin(tilt), -flutter * k * cos(ph), cos(tilt)));
  vec3 p = vec3(bu * ca - w * sa, bu * sa + w * ca, z), world = at.xyz + rot(q, p * size), n = normalize(rot(q, vec3(nrm.x * ca - nrm.y * sa, nrm.x * sa + nrm.y * ca, nrm.z)));
  float shown = 1.0;
  if (tube.w > 0.0) {                                // the opening: a card slides up the inside of a flared tube and over its lip
    float R = uTube.x, lip = uTube.y; vec2 dir = way.xy, side = vec2(-dir.y, dir.x); float cr = cos(tube.z), sr = sin(tube.z);
    vec2 e = mat2(cr, sr, -sr, cr) * d * tube.w; float s = tube.y + dot(e, dir); vec2 prof = vec2(R - lip, s), dirp = vec2(0.0, 1.0);
    if (s > 0.0) { float most = 2.268928, b = min(s / lip, most), rest = max(0.0, s - lip * most); dirp = vec2(sin(b), cos(b)); prof = vec2(R - lip * cos(b), lip * sin(b)) + rest * dirp; }
    vec3 onTube = vec3(dir * prof.x + side * dot(e, side) + way.zw, uTube.z - lip + prof.y); world = mix(onTube, world, tube.x); n = normalize(mix(vec3(-dir * dirp.y, dirp.x), n, tube.x)); shown = mix(smoothstep(0.0, 0.42 * 1.5707963 * lip, s), 1.0, tube.x);
  }
  vN = n; gl_Position = projectionMatrix * vec4(world.xy, world.z - EYE, 1.0);
  float far = clamp((gl_Position.w - far4.x) / max(far4.y - far4.x, 1e-3), 0.0, 1.0); vLit = vec2(shown, (uSlots - 1.0 - slot + 0.999 * far) / uSlots);
  gl_Position.xy = gl_Position.xy * more.z + lens.xy * gl_Position.w; if (uShade > 0.5) gl_Position.xy += vec2(0.3, -0.7) * sh.z / uHalf * gl_Position.w; gl_Position.y = gl_Position.y * uFit + (1.0 - uFit) * gl_Position.w;
}`;
const CARD_FRAG = HEAD + /* glsl */ ` precision highp sampler2DArray;
uniform sampler2DArray uPics; uniform float uLift, uDuo, uShade, uTaps, uAo; uniform vec3 uDark, uLight, uGround, uHoleGround, uHole; uniform vec4 uFrame, uFade;
const float SHADE = 0.3, EDGE = 0.12, ROUND = 0.03; const vec3 SUN = vec3(-0.34783, 0.49690, 0.79505);
in vec2 vUv; in vec3 vN; in vec2 vMove; in vec2 vLit; flat in vec4 vCut; flat in vec4 vLook; flat in float vAo; out vec4 col_;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec2 dx = dFdx(vUv), dy = dFdy(vUv), px = max(abs(dx) + abs(dy), vec2(1e-6)); vec2 hs = 0.5 / px; float r = 0.5 * ROUND * (1.0 / px.x + vCut.x / px.y), keep = vLit.x * vCut.w;
  if (vCut.z > 0.5) { vec2 f = gl_FragCoord.xy; keep *= smoothstep(0.0, uFade.x, f.x - uFrame.x) * smoothstep(0.0, uFade.z, uFrame.z - f.x) * smoothstep(0.0, uFade.y, f.y - uFrame.y) * smoothstep(0.0, uFade.w, uFrame.w - f.y); }
  if (keep < 0.004) discard;
  #define INSIDE(uv) (r - length(max(abs((uv) - 0.5) / px - (hs - r), 0.0)) - min(max((abs((uv) - 0.5) / px - (hs - r)).x, (abs((uv) - 0.5) / px - (hs - r)).y), 0.0))
  gl_FragDepth = vLit.y;
  if (uShade > 0.5) { float s = vLook.z * keep * smoothstep(-vLook.w, vLook.w, INSIDE(vUv)); if (s < 0.004) discard; col_ = vec4(uDark * s, s); return; }
  // the way this point of the card went while the shutter was open, along its own picture
  float soft = vLook.y, len = length(vMove), taps = clamp(ceil(len / 2.2), 1.0, uTaps), g = grain(gl_FragCoord.xy) - 0.5, lod = log2(1.0 + soft * 0.75 + len / taps * 0.5); vec2 go = dx * vMove.x + dy * vMove.y; vec3 sum = vec3(0.0); float cover = 0.0;
  for (int i = 0; i < 12; i++) { if (float(i) >= taps) break; vec2 uv = vUv + go * (taps > 1.0 ? (float(i) + 0.5 + g * 0.9) / taps - 0.5 : 0.0); float inside = INSIDE(uv), a = soft > 0.6 ? smoothstep(-soft, soft, inside) : clamp(inside, 0.0, 1.0); if (a <= 0.0) continue; vec2 at = clamp(uv, 0.0, 1.0); if (!gl_FrontFacing) at.x = 1.0 - at.x;
    vec3 c = texture(uPics, vec3(at.x, 1.0 - at.y, vCut.y), lod > 0.15 ? lod : 0.0).rgb; c *= 1.0 - EDGE * (1.0 - smoothstep(0.0, 1.4 + soft, inside)); sum += c * a; cover += a; }
  if (cover <= 0.0) discard; vec3 c = sum / cover; cover /= taps;
  // two colours: how light it is picks a tone between navy and cream
  float t = clamp((dot(c, vec3(0.2627, 0.678, 0.0593)) - 0.118) / 0.84, 0.0, 1.0); t = mix(t, t * t * (3.0 - 2.0 * t), 0.35); c = mix(c, mix(uDark, uLight, uLift + t * (1.0 - uLift)), uDuo);
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float lit = dot(n, SUN), dim = 1.0 - SHADE * (1.0 - smoothstep(-0.1, 0.8, lit));
  // deep between the sheets of the drum less light arrives
  float in_ = vAo > 0.0 ? vUv.x : 1.0 - vUv.x; dim *= 1.0 - uAo * abs(vAo) * (1.0 - smoothstep(-0.05, 0.8, in_));
  float sheen = 0.07 * pow(max(0.0, dot(reflect(-SUN, n), vec3(0.0, 0.0, 1.0))), 18.0);
  c = mix(uDark, c, dim) + sheen * (uLight - c); vec3 ground = mix(uGround, uHoleGround, clamp(uHole.z - length(gl_FragCoord.xy - uHole.xy), 0.0, 1.0)); c = mix(c, ground, vLook.x);
  float a = cover * keep; if (a < 0.004) discard; col_ = vec4(c * a, a);
}`;
const POST_FRAG = HEAD + /* glsl */ `
uniform sampler2D uScene; uniform vec2 uSize, uCentre, uRing; uniform float uLight, uRays, uEdges, uPixel, uSoft, uPrism, uGlow; uniform vec3 uPaper, uHolePaper; uniform vec4 uQuiet[2], uHead[2]; uniform vec3 uHole; uniform vec2 uVeil;
in vec2 vUv; out vec4 col_;
vec4 tap(vec2 p) { vec2 uv = p / uSize; if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec4(0.0); return texture(uScene, uv); }
float sm(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec3 bow(float t) { return mix(vec3(1.0), clamp(vec3(1.5) - abs(4.0 * t - vec3(0.7, 2.0, 3.3)), 0.0, 1.0) * 1.25, uPrism); }        // red first, blue last
float away(vec4 b, float s) { return smoothstep(0.0, s, length(max(max(b.xy - gl_FragCoord.xy, gl_FragCoord.xy - b.zw), 0.0))); }
void main() {
  vec2 p = vUv * uSize, c = p - uCentre; float dist = length(c), shorter = min(uSize.x, uSize.y), q0 = dist / shorter; c *= 1.0 - 0.2 * uLight * exp(-q0 * q0 / 0.3528); p = uCentre + c; dist = length(c); vec2 dir = dist > 0.0 ? c / dist : vec2(0.0);
  float x = (dist - uRing.x) / max(uRing.y, 1.0), near = uRays * exp(-pow((x + 1.0) / 0.6, 2.0)); vec2 e = abs(2.0 * vUv - 1.0); float far = uEdges * sm((max(e.x, e.y) - 0.8) / 0.2), reach = uRing.y * near * 0.46 + shorter * far * 0.058;
  vec3 colour = vec3(0.0), cover = vec3(0.0), sum = vec3(0.0);
  if (reach < 0.75 * uPixel) { vec4 s = tap(p); colour = s.rgb; cover = vec3(s.a); sum = vec3(1.0); }
  else { float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), taps = clamp(ceil(reach / (1.6 * uPixel)), 5.0, 22.0);
    for (int i = 0; i < 22; i++) { if (float(i) >= taps) break; float t = (float(i) + grain) / taps; vec4 s = tap(p + dir * reach * (t - 0.5)); vec3 k = bow(t); colour += s.rgb * k; cover += s.a * k; sum += k; } }
  colour /= sum; cover /= sum;
  float keep = away(uQuiet[0], uSoft) * away(uQuiet[1], uSoft), veil = 1.0 - uVeil.x * (1.0 - min(away(uHead[0], uVeil.y), away(uHead[1], uVeil.y))); colour *= keep * veil; cover *= keep * veil;
  float glow = uLight * exp(-pow(dist / max(0.8 * (uRing.x - uRing.y), 1.0), 2.0));
  vec3 paper = mix(uPaper, uHolePaper, clamp(uHole.z - length(gl_FragCoord.xy - uHole.xy) + 0.5, 0.0, 1.0)); float mid = length((gl_FragCoord.xy / uSize - 0.5) * vec2(1.0, 0.8)); paper *= 1.0 + uGlow * (0.35 - mid);
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 17.0, vec2(0.06711056, 0.00583715))));
  col_ = vec4(paper * (1.0 - cover) + mix(colour, cover * paper, glow) + (noise - 0.5) / 255.0, 1.0);
}`;
const POST_VERT = `#version 300 es
in vec2 aAt; out vec2 vUv; void main() { vUv = aAt * 0.5 + 0.5; gl_Position = vec4(aAt, 0.0, 1.0); }`;
const CUTS = 20, NONE = [-9e4, -9e4, -9e4, -9e4];

export function createEngine(canvas, { width, height, layers, count = 64, cap = 2, taps = 10 }) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" }); if (!gl) return null;
  const data = new Float32Array(count * TEXELS * 4), kept = new Map(); let W = 1, H = 1, V = 1, dpr = 1, scale = 1, quiet = [], soft = 60, head = [], veil = 0, hole = [0, 0, -9], g, fx = { blur: 1, focus: 1, shadow: 1, ao: 1, prism: 1 };
  let look = { duo: 1, dark: [0, 0, 0], light: [1, 1, 1], ground: [1, 1, 1], night: [0, 0, 0], lift: 0, prism: 0.6, glow: 0.03 };
  function program(vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, "aAt"); gl.linkProgram(p); return p; }
  // asked for the names only when first used, so the graphics driver can build both programs side by side
  function names(p) { if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join()); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n.replace("[0]", "")] = gl.getUniformLocation(p, n); } return u; }
  const texture = (unit, kind, min, mag = min) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(kind, k, v); return t; };
  function make() {
    g = { half: gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"), card: program(CARD_VERT, CARD_FRAG), post: program(POST_VERT, POST_FRAG) };
    const at = [], idx = [], n = CUTS + 1; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) at.push(x / CUTS - 0.5, 0.5 - y / CUTS); for (let y = 0; y < CUTS; y++) for (let x = 0; x < CUTS; x++) { const a = y * n + x, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const buffer = (kind, d) => { gl.bindBuffer(kind, gl.createBuffer()); gl.bufferData(kind, d, gl.STATIC_DRAW); }, two = () => { gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
    g.cards = gl.createVertexArray(); gl.bindVertexArray(g.cards); buffer(gl.ARRAY_BUFFER, new Float32Array(at)); two(); buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx)); g.n = idx.length;
    g.full = gl.createVertexArray(); gl.bindVertexArray(g.full); buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3])); two(); gl.bindVertexArray(null);
    g.list = texture(2, gl.TEXTURE_2D, gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, TEXELS, count); art(); g.scene = texture(1, gl.TEXTURE_2D, gl.LINEAR); g.depth = gl.createRenderbuffer(); g.fbo = gl.createFramebuffer(); for (const [i, im] of kept) put(i, im); g.fresh = true; room();
  }
  function art() {
    g.pics = texture(0, gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.floor(Math.log2(Math.max(width, height))), gl.RGBA8, width, height, layers);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic"); if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  function put(i, im) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, g.pics); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, width, height, 1, gl.RGBA, gl.UNSIGNED_BYTE, im); g.fresh = true; }
  function room() {
    const w = canvas.width, h = canvas.height; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g.scene); gl.texImage2D(gl.TEXTURE_2D, 0, g.half ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, g.half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, g.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g.scene, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, g.depth); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  const size = () => { dpr = Math.min(devicePixelRatio || 1, cap) * scale; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (w === canvas.width && h === canvas.height) return; canvas.width = w; canvas.height = h; if (!gl.isContextLost()) room(); };
  const flip = (r) => (r ? [r[0] * dpr, (H - r[3]) * dpr, r[2] * dpr, (H - r[1]) * dpr] : NONE);
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault()); canvas.addEventListener("webglcontextrestored", make); make();
  return {
    picture(i, im) { kept.set(i, im); if (!gl.isContextLost()) put(i, im); }, get lost() { return gl.isContextLost(); }, gl, fx, get look() { return look; },
    set look(l) { look = l; }, get sharpness() { return dpr; }, get scale() { return scale; }, set scale(s) { scale = s; size(); },
    resize(w, v, h = v) { W = w; H = h; V = v; size(); }, get tall() { return H; },     // v: height of the scene, h: of the canvas
    night(x, y, r) { hole = [x, y, r]; },                                     // a circle in the second colour of the ground
    // the same pictures, larger: they are put into a second store one by one, then the stores change places. Nothing on the screen waits for them
    larger(w, h) { const old = [g.pics, width, height], list = new Map(); let mine = null; const back = () => { g.pics = old[0]; [, width, height] = old; }; if (!gl.isContextLost()) { width = w; height = h; art(); mine = g.pics; back(); }
      return { add(i, im) { list.set(i, im); if (!mine || gl.isContextLost()) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, mine); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, im); },
        done() { width = w; height = h; for (const [i, im] of list) kept.set(i, im); if (!mine || gl.isContextLost()) return; gl.deleteTexture(old[0]); g.pics = mine; g.fresh = true; } }; },
    head(rects, k) { head = rects; veil = k; }, quiet(rects, s) { quiet = rects; soft = s; },
    // cards, far to near: { at, size, q, w, h, bend, axis, flutter, phase, lens, clip, alpha, haze, tube, near, far, picture, soft, move, shadow, ao }
    draw(cards, view) {
      if (gl.isContextLost()) return; if (!g.cu) { g.cu = names(g.card); g.pu = names(g.post); } const n = Math.min(count, cards.length), w = canvas.width, h = canvas.height, c = g.cu, p = g.pu; let o = 0;
      for (let i = 0; i < n; i++) { const k = cards[i], m = k.move, t = k.tube; o = i * TEXELS * 4; data.set(k.at, o); data[o + 3] = k.size; data.set(k.q, o + 4); data[o + 8] = k.w; data[o + 9] = k.h; data[o + 10] = k.bend; data[o + 11] = k.axis; data[o + 12] = k.flutter; data[o + 13] = k.ao; data[o + 14] = k.lens[0]; data[o + 15] = k.clip; data[o + 16] = k.lens[1]; data[o + 17] = k.lens[2]; data[o + 18] = k.alpha; data[o + 19] = k.haze;
        if (t) for (let j = 0; j < 8; j++) data[o + 20 + j] = t[j]; else { data[o + 20] = 1; for (let j = 1; j < 8; j++) data[o + 20 + j] = 0; } data[o + 28] = k.near; data[o + 29] = k.far; data[o + 30] = k.picture; data[o + 31] = k.soft * dpr * fx.focus; for (let j = 0; j < 8; j++) data[o + 32 + j] = m && fx.blur ? m[j] * dpr * fx.blur : 0; data[o + 40] = k.shadow * fx.shadow; data[o + 41] = k.shadowSoft * dpr; data[o + 42] = k.shadowSoft; data[o + 43] = k.phase; }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, g.pics);   // every time: the store that is still filling may be the one bound
      if (g.fresh && n) { gl.generateMipmap(gl.TEXTURE_2D_ARRAY); g.fresh = false; }
      gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const G = [hole[0] * dpr, (H - hole[1]) * dpr, hole[2] * dpr];
      if (n) {
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, g.list); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TEXELS, n, gl.RGBA, gl.FLOAT, data); gl.useProgram(g.card); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND);
        const F = 1000 / (V / 2), a = 10, b = 40000; gl.uniformMatrix4fv(c.projectionMatrix, false, [F / (W / V), 0, 0, 0, 0, F, 0, 0, 0, 0, (b + a) / (a - b), -1, 0, 0, (2 * b * a) / (a - b), 0]);
        gl.uniform1f(c.uSlots, n); gl.uniform1f(c.uFit, V / H); gl.uniform1f(c.uPixel, 1 / dpr); gl.uniform2f(c.uHalf, W / 2, V / 2); gl.uniform1f(c.uTaps, taps); gl.uniform1f(c.uAo, fx.ao); gl.uniform4fv(c.uFade, (view.fade || [1, 1, 1, 1]).map((s) => Math.max(1, s * dpr))); gl.uniform3fv(c.uTube, view.tube); gl.uniform1f(c.uLift, look.lift * (view.night || 0)); gl.uniform1f(c.uDuo, look.duo); gl.uniform3fv(c.uDark, look.dark); gl.uniform3fv(c.uLight, look.light); gl.uniform3fv(c.uGround, look.ground); gl.uniform3fv(c.uHoleGround, look.night); gl.uniform3fv(c.uHole, G); gl.uniform1i(c.uPics, 0); gl.uniform1i(c.uCards, 2); gl.uniform4fv(c.uFrame, view.frame ? flip(view.frame) : [-1e5, -1e5, 1e5, 1e5]);
        gl.bindVertexArray(g.cards); const over = () => { gl.uniform1f(c.uShade, 0); gl.depthMask(true); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }, run = (from, to) => { if (to > from) { gl.uniform1i(c.uFirst, from); gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0, to - from); } };
        // cards without a shadow are drawn together, in one go
        over(); let from = 0; for (let i = 1; i < n; i++) if (cards[i].shadow * fx.shadow > 0.01) { run(from, i); from = i; gl.uniform1f(c.uShade, 1); gl.depthMask(false); gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); run(i, i + 1); over(); } run(from, n);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(g.post); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g.scene); gl.uniform1i(p.uScene, 1); gl.uniform2f(p.uSize, W * dpr, H * dpr); gl.uniform2f(p.uCentre, view.centre[0] * dpr, (H - view.centre[1]) * dpr); gl.uniform2f(p.uRing, view.ring[0] * dpr, view.ring[1] * dpr);
      gl.uniform1f(p.uLight, view.light); gl.uniform1f(p.uRays, view.rays); gl.uniform1f(p.uEdges, view.edges); gl.uniform1f(p.uPixel, dpr); gl.uniform1f(p.uPrism, look.prism * fx.prism); gl.uniform1f(p.uGlow, look.glow); gl.uniform3fv(p.uPaper, look.ground); gl.uniform3fv(p.uHolePaper, look.night); gl.uniform3fv(p.uHole, G); gl.uniform1f(p.uSoft, Math.max(1, soft * dpr)); gl.uniform2f(p.uVeil, veil, 40 * dpr); gl.uniform4fv(p.uHead, [0, 1].flatMap((i) => flip(head[i]))); gl.uniform4fv(p.uQuiet, [0, 1].flatMap((i) => flip(quiet[i])));
      gl.bindVertexArray(g.full); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    },
  };
}
