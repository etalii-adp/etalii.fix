// GPU (WebGL2) versions of drawField and drawLinkField from field.ts. They give the same picture,
// but every shape is a small quad drawn on the graphics card instead of a per-pixel loop in
// JavaScript. "Max" combining (lines never sum with each other) uses the depth test: a fragment
// writes depth = 1 − value, so the largest value wins together with its colour.
// If WebGL2 or float render targets are missing, the caller falls back to the CPU versions.

import type { FieldShape, FieldSeg, LinkSeg } from './field'

const VS_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uScreen; uniform float uS;
uniform sampler2D uNodes; uniform sampler2D uSegs;
const vec2 CORNERS[6] = vec2[6](vec2(0,0), vec2(1,0), vec2(0,1), vec2(0,1), vec2(1,0), vec2(1,1));
vec4 clipOf(vec2 p) { vec2 c = p / uScreen * 2.0 - 1.0; return vec4(c.x, -c.y, 0.0, 1.0); }
`
const FS_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uScreen; uniform float uS; uniform float uSC; uniform float uTH;
uniform sampler2D uNodes; uniform sampler2D uSegs; uniform sampler2D uInc;
vec2 px() { return vec2(gl_FragCoord.x, uTH - gl_FragCoord.y) * uSC; }
float kern(float d, float S) { if (d <= 0.0) return 1.0; if (d >= S) return 0.0; float q = 1.0 - d * d / (S * S); return q * q * q * 0.5; }
// tapered segment; end: 0 flare at both ends, 1 only at a, 2 only at b. thin: ignore the flare.
float segK(vec2 p, int si, int end, bool thin, out float u, out float neck) {
  vec4 ab = texelFetch(uSegs, ivec2(0, si), 0); vec4 rr = texelFetch(uSegs, ivec2(1, si), 0);
  vec2 a = ab.xy, d = ab.zw - ab.xy, q = p - a;
  float L2 = max(dot(d, d), 1e-4), L = sqrt(L2);
  float t = clamp(dot(q, d) / L2, 0.0, 1.0);
  float dist = length(q - d * t);
  u = (end == 1 ? t : end == 2 ? 1.0 - t : min(t, 1.0 - t)) * L;
  neck = rr.z;
  float re = thin ? rr.y : rr.x, rm = rr.y;
  float wv = u >= neck ? 1.0 : u / neck;
  return kern(dist - (rm + (re - rm) * (1.0 - wv) * (1.0 - wv)), uS);
}
`
// node quad: covers the shape plus the reach of its own links
const VS_NODE = VS_HEAD + `
flat out int vI;
void main() {
  vI = gl_InstanceID;
  vec4 s = texelFetch(uNodes, ivec2(0, vI), 0); vec4 m = texelFetch(uNodes, ivec2(1, vI), 0);
  // links of a window start on its border, so their flares can reach past it
  vec2 ext = s.zw + max(m.x, 0.0) + m.w + uS;
  if (m.x < -1000.0) ext = vec2(0.0);
  gl_Position = clipOf(s.xy - ext + CORNERS[gl_VertexID] * ext * 2.0);
}`
// segment quad: oriented along the line, padded by its radius and the spread
const VS_SEG = VS_HEAD + `
uniform int uThin;
flat out int vI;
void main() {
  vI = gl_InstanceID;
  vec4 ab = texelFetch(uSegs, ivec2(0, vI), 0); vec4 rr = texelFetch(uSegs, ivec2(1, vI), 0);
  vec2 d = ab.zw - ab.xy; float L = length(d);
  vec2 t = L > 0.001 ? d / L : vec2(1, 0), n = vec2(-t.y, t.x);
  float pad = (uThin == 1 ? rr.y : max(rr.x, rr.y)) + uS + 2.0;
  vec2 c = CORNERS[gl_VertexID];
  if (L < 0.5) c = vec2(0.0);
  gl_Position = clipOf(ab.xy + t * mix(-pad, L + pad, c.x) + n * mix(-pad, pad, c.y));
}`
const VS_FULL = `#version 300 es
const vec2 C[6] = vec2[6](vec2(-1,-1), vec2(1,-1), vec2(-1,1), vec2(-1,1), vec2(1,-1), vec2(1,1));
void main() { gl_Position = vec4(C[gl_VertexID], 0.0, 1.0); }`

// cluster field, pass 1: shapes summed (additive blend): (g·rgb, g)
const FS_SUM = FS_HEAD + `
flat in int vI; out vec4 o;
void main() {
  vec2 p = px();
  vec4 s = texelFetch(uNodes, ivec2(0, vI), 0); vec4 m = texelFetch(uNodes, ivec2(1, vI), 0); vec3 c = texelFetch(uNodes, ivec2(2, vI), 0).rgb;
  vec2 d0 = max(abs(p - s.xy) - s.zw, 0.0);
  float g = kern(length(d0) - m.x, uS);
  if (g <= 0.0) discard;
  o = vec4(c * g, g);
}`
// cluster field, pass 2: links by max (depth), with the neck weight in a second target
const FS_CSEG = FS_HEAD + `
flat in int vI; layout(location = 0) out vec4 o; layout(location = 1) out vec4 o2;
void main() {
  float u, neck;
  float v = segK(px(), vI, 0, false, u, neck);
  if (v <= 0.0) discard;
  float z = (u - neck * 0.7) / (neck * 1.1);
  o = vec4(texelFetch(uSegs, ivec2(2, vI), 0).rgb, v);
  o2 = vec4(z <= 0.0 ? 1.0 : z >= 1.0 ? 0.0 : 1.0 - z * z * (3.0 - 2.0 * z), 0, 0, 1);
  gl_FragDepth = 1.0 - clamp(v / 8.0, 0.0, 1.0);
}`
const FS_CCOMB = `#version 300 es
precision highp float;
uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uN; uniform int uFlat; uniform int uHasSegs;
out vec4 o;
void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy);
  vec4 A = texelFetch(uA, ip, 0);
  float f = A.a; vec3 col = f > 0.0 ? A.rgb / f : vec3(0);
  if (uHasSegs == 1) {
    vec4 B = texelFetch(uB, ip, 0); float v = B.a;
    if (v > 0.0) {
      float t = texelFetch(uN, ip, 0).r;
      float out_ = max(f, v) + t * min(f, v);
      float lw = f + v > 0.0 ? (v >= f ? 1.0 - t * f / (f + v) : t * v / (f + v)) : 1.0;
      vec3 fc = f > 0.0 ? col : B.rgb;
      col = fc + (B.rgb - fc) * lw; f = out_;
    }
  }
  if (f < 0.4) { o = vec4(0); return; }
  float a = f >= 0.56 ? 1.0 : (f - 0.4) / 0.16; float aa = a * a * (3.0 - 2.0 * a);
  float rim = uFlat == 1 ? 0.0 : (f < 1.1 ? 1.0 - (f - 0.4) / 0.7 : 0.0);
  vec3 c = min(col + rim * 70.0 / 255.0, 1.0);
  float al = aa * (uFlat == 1 ? 215.0 : 150.0 + rim * 105.0) / 255.0;
  o = vec4(c * al, al);
}`
// link field, pass 1: each node with only its own links (node + best own flare), nodes by max
const FS_NODE = FS_HEAD + `
flat in int vI; out vec4 o;
void main() {
  vec2 p = px();
  vec4 s = texelFetch(uNodes, ivec2(0, vI), 0); vec4 m = texelFetch(uNodes, ivec2(1, vI), 0); vec3 c = texelFetch(uNodes, ivec2(2, vI), 0).rgb;
  vec2 d0 = max(abs(p - s.xy) - s.zw, 0.0);
  float g = kern(length(d0) - m.x, uS);
  vec3 col = c * g;
  int off = int(m.y), cnt = int(m.z);
  float best = 0.0; int bi = -1;
  for (int k = 0; k < 256; k++) {
    if (k >= cnt) break;
    int j = off + k;
    float e = texelFetch(uInc, ivec2(j % 1024, j / 1024), 0).r;
    int si = int(abs(e)) - 1; float u, neck;
    float v = segK(p, si, e > 0.0 ? 1 : 2, false, u, neck);
    if (v > best) { best = v; bi = si; }
  }
  if (bi >= 0) { g += best; col += best * texelFetch(uSegs, ivec2(2, bi), 0).rgb; }
  if (g <= 0.0) discard;
  o = vec4(col / g, g);
  gl_FragDepth = 1.0 - clamp(g / 8.0, 0.0, 1.0);
}`
// link field, pass 2: every line thin on its own, lines by max
const FS_LINE = FS_HEAD + `
flat in int vI; out vec4 o;
void main() {
  float u, neck;
  float v = segK(px(), vI, 0, true, u, neck);
  if (v <= 0.0) discard;
  o = vec4(texelFetch(uSegs, ivec2(2, vI), 0).rgb, v);
  gl_FragDepth = 1.0 - clamp(v / 8.0, 0.0, 1.0);
}`
// link field, pass 3: the same lines composited over each other in a fixed order (by type),
// so lines of one type sit together in their own layer
const FS_LINE_OVER = FS_HEAD + `
flat in int vI; out vec4 o;
void main() {
  float u, neck;
  float v = segK(px(), vI, 0, true, u, neck);
  float al = smoothstep(0.16, 0.62, v) * 220.0 / 255.0;
  if (al <= 0.0) discard;
  o = vec4(texelFetch(uSegs, ivec2(2, vI), 0).rgb * al, al);
}`
const FS_LCOMB = `#version 300 es
precision highp float;
uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uN;
out vec4 o;
float sm(float a, float z, float x) { return smoothstep(a, z, x); }
void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy);
  vec4 A = texelFetch(uA, ip, 0), B = texelFetch(uB, ip, 0);
  vec4 layered = texelFetch(uN, ip, 0);
  float bf = A.a, lf = B.a, f = max(bf, lf);
  if (f < 0.16) { o = layered; return; }
  vec3 c = A.rgb;
  if (lf > 0.0) {
    float s = bf <= 0.0 ? 0.0 : max(sm(0.3, 0.75, bf), sm(-0.35, 0.35, bf - lf));
    c = B.rgb + (A.rgb - B.rgb) * s;
  }
  float al = sm(0.16, 0.62, f) * 220.0 / 255.0;
  // away from any node's goo, the lines show in their layer order
  o = mix(layered, vec4(c * al, al), sm(0.02, 0.25, bf));
}`

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
interface Target { fb: WebGLFramebuffer; tex: WebGLTexture[] }

class Goo {
  gl: WebGL2RenderingContext
  progs = new Map<string, Prog>()
  nodes: WebGLTexture; segs: WebGLTexture; inc: WebGLTexture
  depth: WebGLRenderbuffer
  targets = new Map<string, Target>()
  w = 0; h = 0
  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl
    this.nodes = this.dataTex(); this.segs = this.dataTex(); this.inc = this.dataTex()
    this.depth = gl.createRenderbuffer()!
    gl.bindVertexArray(gl.createVertexArray())
  }
  dataTex() {
    const gl = this.gl, t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    return t
  }
  upload(t: WebGLTexture, w: number, h: number, data: Float32Array) {
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, Math.max(1, h), 0, gl.RGBA, gl.FLOAT, data)
  }
  prog(key: string, vs: string, fs: string): Prog {
    let p = this.progs.get(key)
    if (p) return p
    const gl = this.gl
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); return s }
    const pr = gl.createProgram()!
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) ?? 'link')
    const u: Prog['u'] = {}
    for (const n of ['uScreen', 'uS', 'uSC', 'uTH', 'uNodes', 'uSegs', 'uInc', 'uThin', 'uA', 'uB', 'uN', 'uFlat', 'uHasSegs']) u[n] = gl.getUniformLocation(pr, n)
    p = { p: pr, u }
    this.progs.set(key, p)
    return p
  }
  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return
    const gl = this.gl
    this.w = w; this.h = h
    for (const t of this.targets.values()) { gl.deleteFramebuffer(t.fb); t.tex.forEach(x => gl.deleteTexture(x)) }
    this.targets.clear()
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h)
  }
  target(key: string, n = 1): Target {
    let t = this.targets.get(key)
    if (t) return t
    const gl = this.gl
    const fb = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    const tex: WebGLTexture[] = []
    for (let i = 0; i < n; i++) {
      const x = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, x)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, this.w, this.h, 0, gl.RGBA, gl.HALF_FLOAT, null)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)
      tex.push(x)
    }
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth)
    gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer')
    t = { fb, tex }
    this.targets.set(key, t)
    return t
  }
  common(p: Prog, W: number, H: number, S: number, SC: number) {
    const gl = this.gl
    gl.useProgram(p.p)
    gl.uniform2f(p.u.uScreen, W, H); gl.uniform1f(p.u.uS, S); gl.uniform1f(p.u.uSC, SC); gl.uniform1f(p.u.uTH, this.h)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.nodes); gl.uniform1i(p.u.uNodes, 0)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.segs); gl.uniform1i(p.u.uSegs, 1)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.inc); gl.uniform1i(p.u.uInc, 2)
  }
  begin(t: Target, depth: boolean) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb)
    gl.viewport(0, 0, this.w, this.h)
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    if (depth) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS) } else gl.disable(gl.DEPTH_TEST)
  }
  combine(p: Prog, texs: WebGLTexture[], names: string[]) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.w, this.h)
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND)
    gl.useProgram(p.p)
    texs.forEach((t, i) => { gl.activeTexture(gl.TEXTURE3 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[names[i]], 3 + i) })
  }
}

function nodeData(shapes: FieldShape[], reach?: number[], off?: number[], cnt?: number[]) {
  const d = new Float32Array(Math.max(1, shapes.length) * 12)
  shapes.forEach((s, i) => {
    const o = i * 12
    d[o] = s.x; d[o + 1] = s.y; d[o + 2] = (s.w ?? 0) / 2; d[o + 3] = (s.h ?? 0) / 2
    d[o + 4] = s.r; d[o + 5] = off?.[i] ?? 0; d[o + 6] = cnt?.[i] ?? 0; d[o + 7] = reach?.[i] ?? 0
    d[o + 8] = s.rgb[0] / 255; d[o + 9] = s.rgb[1] / 255; d[o + 10] = s.rgb[2] / 255
  })
  return d
}
function segData(segs: FieldSeg[], minRm: number) {
  const d = new Float32Array(Math.max(1, segs.length) * 12)
  segs.forEach((s, i) => {
    const o = i * 12
    d[o] = s.x; d[o + 1] = s.y; d[o + 2] = s.x2; d[o + 3] = s.y2
    d[o + 4] = s.re; d[o + 5] = Math.max(minRm, s.rm); d[o + 6] = Math.max(2, s.neck)
    d[o + 8] = s.rgb[0] / 255; d[o + 9] = s.rgb[1] / 255; d[o + 10] = s.rgb[2] / 255
  })
  return d
}

const goos = new WeakMap<HTMLCanvasElement, Goo | null>()
function gooFor(cv: HTMLCanvasElement): Goo | null {
  if (goos.has(cv)) return goos.get(cv)!
  let g: Goo | null = null
  try {
    const gl = cv.getContext('webgl2', { premultipliedAlpha: true, antialias: false, depth: false, alpha: true })
    if (gl && gl.getExtension('EXT_color_buffer_float')) g = new Goo(gl)
  } catch { g = null }
  goos.set(cv, g)
  return g
}
/** True if this canvas can draw on the GPU (call before using a 2D context on it). */
export function gpuReady(cv: HTMLCanvasElement) { return !!gooFor(cv) }

export function drawFieldGL(cv: HTMLCanvasElement, W: number, H: number, shapes: FieldShape[], spread: number, segs: FieldSeg[] = [], SC = 2, flat = false): boolean {
  const g = gooFor(cv)
  if (!g) return false
  const w = Math.ceil(W / SC), h = Math.ceil(H / SC)
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
  const gl = g.gl
  g.resize(w, h)
  const live = shapes.filter(s => s.r > -1000)
  g.upload(g.nodes, 3, live.length, nodeData(live))
  g.upload(g.segs, 3, segs.length, segData(segs, 0.6 * 3))
  // pass 1: shapes summed
  const A = g.target('cA')
  g.begin(A, false)
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
  const ps = g.prog('sum', VS_NODE, FS_SUM)
  g.common(ps, W, H, spread, SC)
  if (live.length) gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, live.length)
  gl.disable(gl.BLEND)
  // pass 2: links by max
  const B = g.target('cB', 2)
  g.begin(B, true)
  if (segs.length) {
    const pg = g.prog('cseg', VS_SEG, FS_CSEG)
    g.common(pg, W, H, spread, SC)
    gl.uniform1i(pg.u.uThin, 0)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, segs.length)
  }
  // combine on screen
  const pc = g.prog('ccomb', VS_FULL, FS_CCOMB)
  g.combine(pc, [A.tex[0], B.tex[0], B.tex[1]], ['uA', 'uB', 'uN'])
  gl.uniform1i(pc.u.uFlat, flat ? 1 : 0); gl.uniform1i(pc.u.uHasSegs, segs.length ? 1 : 0)
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
  gl.drawArrays(gl.TRIANGLES, 0, 6)
  return true
}

export function drawLinkFieldGL(cv: HTMLCanvasElement, W: number, H: number, nodes: FieldShape[], segs: LinkSeg[], spread: number, SC = 1): boolean {
  const g = gooFor(cv)
  if (!g) return false
  const w = Math.ceil(W / SC), h = Math.ceil(H / SC)
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
  const gl = g.gl
  g.resize(w, h)
  const sg = segs.filter(s => Math.hypot(s.x2 - s.x, s.y2 - s.y) >= 1)
  // incident links per node: +(i+1) when the node is the a end, −(i+1) when it is the b end
  const lists: number[][] = nodes.map(() => [])
  sg.forEach((s, i) => { lists[s.a]?.push(i + 1); lists[s.b]?.push(-(i + 1)) })
  const off: number[] = [], cnt: number[] = [], reach: number[] = [], flatInc: number[] = []
  lists.forEach((l, i) => {
    off[i] = flatInc.length; cnt[i] = Math.min(l.length, 256); flatInc.push(...l)
    let r = 0
    for (const e of l) { const s = sg[Math.abs(e) - 1]; r = Math.max(r, Math.max(2, s.neck) + s.re) }
    reach[i] = r
  })
  g.upload(g.nodes, 3, nodes.length, nodeData(nodes, reach, off, cnt))
  g.upload(g.segs, 3, sg.length, segData(sg, 1.2))
  const IW = 1024, IH = Math.max(1, Math.ceil(flatInc.length / IW))
  const inc = new Float32Array(IW * IH * 4)
  flatInc.forEach((v, i) => { inc[i * 4] = v })
  g.upload(g.inc, IW, IH, inc)
  // pass 1: nodes with their own links
  const A = g.target('lA')
  g.begin(A, true)
  const pn = g.prog('node', VS_NODE, FS_NODE)
  g.common(pn, W, H, spread, SC)
  if (nodes.length) gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, nodes.length)
  // pass 2: thin lines
  const B = g.target('lB')
  g.begin(B, true)
  if (sg.length) {
    const pl = g.prog('line', VS_SEG, FS_LINE)
    g.common(pl, W, H, spread, SC)
    gl.uniform1i(pl.u.uThin, 1)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, sg.length)
  }
  const C = g.target('lC')
  g.begin(C, false)
  if (sg.length) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const po = g.prog('lineOver', VS_SEG, FS_LINE_OVER)
    g.common(po, W, H, spread, SC)
    gl.uniform1i(po.u.uThin, 1)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, sg.length)
    gl.disable(gl.BLEND)
  }
  const pc = g.prog('lcomb', VS_FULL, FS_LCOMB)
  g.combine(pc, [A.tex[0], B.tex[0], C.tex[0]], ['uA', 'uB', 'uN'])
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
  gl.drawArrays(gl.TRIANGLES, 0, 6)
  return true
}
