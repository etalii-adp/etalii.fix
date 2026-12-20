// Metaball field renderer for cluster "goo".
// Every blob (circle) or open window (rounded rect) adds a smooth, finite-support
// kernel to a scalar field; the iso-contour at 0.5 is the membrane. Colours are
// blended by kernel weight, so neighbouring clusters melt into each other.

export interface FieldShape { x: number; y: number; r: number; w?: number; h?: number; rgb: [number, number, number] }
/** A link: a capsule from (x,y) to (x2,y2) whose radius is `re` at both ends and narrows to `rm` in the middle. */
export interface FieldSeg { x: number; y: number; x2: number; y2: number; re: number; rm: number; neck: number; rgb: [number, number, number] }


export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  s /= 100; l /= 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0) * 255, f(8) * 255, f(4) * 255]
}

type Buf = { w: number; h: number; F: Float32Array; R: Float32Array; G: Float32Array; B: Float32Array; L: Float32Array; LC: Uint32Array; LN: Float32Array; img: ImageData | null }
const bufs = new WeakMap<HTMLCanvasElement, Buf>()

/** shapes are in screen pixels; spread = how far (px) the kernel reaches past a shape's edge. */
export function drawField(cv: HTMLCanvasElement, W: number, H: number, shapes: FieldShape[], spread: number, segs: FieldSeg[] = [], SC = 3, flat = false) {
  const w = Math.ceil(W / SC), h = Math.ceil(H / SC)
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
  const ctx = cv.getContext('2d')!
  let buf = bufs.get(cv)
  if (!buf || buf.w !== w || buf.h !== h) { buf = { w, h, F: new Float32Array(w * h), R: new Float32Array(w * h), G: new Float32Array(w * h), B: new Float32Array(w * h), L: new Float32Array(w * h), LC: new Uint32Array(w * h), LN: new Float32Array(w * h), img: ctx.createImageData(w, h) }; bufs.set(cv, buf) }
  const { F, R, G, B, L: LF, LC, LN } = buf
  F.fill(0); R.fill(0); G.fill(0); B.fill(0); LF.fill(0)

  for (const s of shapes) {
    const cx = s.x / SC, cy = s.y / SC
    const S = spread / SC
    const hw = (s.w ?? 0) / 2 / SC, hh = (s.h ?? 0) / 2 / SC
    const r = s.r / SC
    const ex = hw + r + S, ey = hh + r + S
    const x0 = Math.max(0, Math.floor(cx - ex)), x1 = Math.min(w - 1, Math.ceil(cx + ex))
    const y0 = Math.max(0, Math.floor(cy - ey)), y1 = Math.min(h - 1, Math.ceil(cy + ey))
    if (x0 > x1 || y0 > y1) continue
    const inv = 1 / (S * S)
    const [cr, cg, cb] = s.rgb
    for (let py = y0; py <= y1; py++) {
      const dy0 = Math.max(0, Math.abs(py - cy) - hh)
      for (let px = x0; px <= x1; px++) {
        const dx0 = Math.max(0, Math.abs(px - cx) - hw)
        const d = Math.sqrt(dx0 * dx0 + dy0 * dy0) - r
        let g: number
        if (d <= 0) g = 1
        else { if (d >= S) continue; const t = 1 - d * d * inv; g = t * t * t * 0.5 }
        const i = py * w + px
        F[i] += g; R[i] += g * cr; G[i] += g * cg; B[i] += g * cb
      }
    }
  }

  // links go into the same field, so they melt into the circles they connect. Links are combined
  // with each other by max, not by sum, so two crossing lines stay clean lines.
  const S = spread / SC, inv = 1 / (S * S)
  for (let si = 0; si < segs.length; si++) {
    const g = segs[si]
    const ax = g.x / SC, ay = g.y / SC, bx = g.x2 / SC, by = g.y2 / SC
    const re = g.re / SC, rm = Math.max(0.6, g.rm / SC), neck = Math.max(1, g.neck / SC)
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, L = Math.sqrt(L2)
    if (L < 1) continue
    const pad = Math.max(re, rm) + S
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - pad)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + pad))
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - pad)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + pad))
    if (x0 > x1 || y0 > y1) continue
    const nx = -dy / L, ny = dx / L
    for (let py = y0; py <= y1; py++) {
      const qy = py - ay
      let lo = x0, hi = x1
      if (Math.abs(nx) > 1e-3) {
        // only the pixels of this row that lie within `pad` of the line
        const c1 = ax + (-pad - qy * ny) / nx, c2 = ax + (pad - qy * ny) / nx
        lo = Math.max(x0, Math.floor(Math.min(c1, c2))); hi = Math.min(x1, Math.ceil(Math.max(c1, c2)))
      }
      for (let px = lo; px <= hi; px++) {
        const qx = px - ax
        const perp = Math.abs(qx * nx + qy * ny)
        if (perp > pad) continue
        let t = (qx * dx + qy * dy) / L2
        t = t < 0 ? 0 : t > 1 ? 1 : t
        const ex = qx - dx * t, ey = qy - dy * t
        const dist = Math.sqrt(ex * ex + ey * ey)
        const u = Math.min(t, 1 - t) * L
        const wv = u >= neck ? 1 : u / neck
        const rad = rm + (re - rm) * (1 - wv) * (1 - wv)
        const d = dist - rad
        let v: number
        if (d <= 0) v = 1
        else { if (d >= S) continue; const q = 1 - d * d * inv; v = q * q * q * 0.5 }
        const i = py * w + px
        if (v > LF[i]) { LF[i] = v; LC[i] = si; const z = (u - neck * 0.7) / (neck * 1.1); LN[i] = z <= 0 ? 1 : z >= 1 ? 0 : 1 - z * z * (3 - 2 * z) }
      }
    }
  }
  if (segs.length) {
    for (let i = 0, n = w * h; i < n; i++) {
      const v = LF[i]
      if (v <= 0) continue
      const [cr, cg, cb] = segs[LC[i]].rgb
      // near its own ends (weight t → 1) the line melts into the circle (sum); elsewhere it never
      // merges with circles it passes (max). The weight fades smoothly so no seams or spikes appear.
      const t = LN[i], f = F[i]
      const out = Math.max(f, v) + t * Math.min(f, v)
      const lw = f + v > 0 ? (v >= f ? 1 - t * f / (f + v) : t * v / (f + v)) : 1 // share of the line's colour
      const fr = f > 0 ? R[i] / f : cr, fg = f > 0 ? G[i] / f : cg, fb = f > 0 ? B[i] / f : cb
      F[i] = out
      R[i] = out * (fr + (cr - fr) * lw); G[i] = out * (fg + (cg - fg) * lw); B[i] = out * (fb + (cb - fb) * lw)
    }
  }

  const img = buf.img!
  const D = img.data
  for (let i = 0, n = w * h; i < n; i++) {
    const f = F[i]
    const o = i * 4
    if (f < 0.4) { D[o + 3] = 0; continue }
    const a = f >= 0.56 ? 1 : (f - 0.4) / 0.16
    const aa = a * a * (3 - 2 * a)
    // a lighter rim just inside the contour reads as a soft membrane
    // flat: one even colour and opacity everywhere inside the contour (no lighter rim)
    const rim = flat ? 0 : f < 1.1 ? 1 - (f - 0.4) / 0.7 : 0
    const inv = 1 / f
    const lift = rim * 70
    D[o] = Math.min(255, R[i] * inv + lift)
    D[o + 1] = Math.min(255, G[i] * inv + lift)
    D[o + 2] = Math.min(255, B[i] * inv + lift)
    D[o + 3] = aa * (flat ? 215 : 150 + rim * 105)
  }
  ctx.putImageData(img, 0, 0)
}

// ── Link layer ──────────────────────────────────────────────────────────────
// Rule: a node's goo is computed only from the node itself plus the links that start or end at it.
// Lines never add to the goo of a node they merely pass, nodes never merge with each other, and
// lines are combined with each other by max, so crossings stay clean.

export interface LinkSeg extends FieldSeg { a: number; b: number; z?: number }

type LBuf = { w: number; h: number; BF: Float32Array; BR: Float32Array; BG: Float32Array; BB: Float32Array; LF: Float32Array; LC: Int32Array; img: ImageData }
const lbufs = new WeakMap<HTMLCanvasElement, LBuf>()

/** Kernel of a tapered segment at field pixel (px,py); all lengths already in field pixels. */
/** end: 0 = flare at both ends, 1 = only at the a end, 2 = only at the b end. */
function segK(ax: number, ay: number, dx: number, dy: number, L2: number, L: number, re: number, rm: number, neck: number, px: number, py: number, inv: number, S: number, end = 0) {
  const qx = px - ax, qy = py - ay
  let t = (qx * dx + qy * dy) / L2
  t = t < 0 ? 0 : t > 1 ? 1 : t
  const ex = qx - dx * t, ey = qy - dy * t
  const dist = Math.sqrt(ex * ex + ey * ey)
  const u = (end === 1 ? t : end === 2 ? 1 - t : Math.min(t, 1 - t)) * L
  const wv = u >= neck ? 1 : u / neck
  const d = dist - (rm + (re - rm) * (1 - wv) * (1 - wv))
  if (d <= 0) return 1
  if (d >= S) return 0
  const q = 1 - d * d * inv
  return q * q * q * 0.5
}

export function drawLinkField(cv: HTMLCanvasElement, W: number, H: number, nodes: FieldShape[], segs: LinkSeg[], spread: number, SC = 2) {
  const w = Math.ceil(W / SC), h = Math.ceil(H / SC), n = w * h
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
  const ctx = cv.getContext('2d')!
  let b = lbufs.get(cv)
  if (!b || b.w !== w || b.h !== h) {
    b = { w, h, BF: new Float32Array(n), BR: new Float32Array(n), BG: new Float32Array(n), BB: new Float32Array(n), LF: new Float32Array(n), LC: new Int32Array(n), img: ctx.createImageData(w, h) }
    lbufs.set(cv, b)
  }
  const { BF, BR, BG, BB, LF, LC } = b
  BF.fill(0); LF.fill(0)
  const S = spread / SC, inv = 1 / (S * S)

  // segments in field pixels
  const sg = segs.map(g => {
    const ax = g.x / SC, ay = g.y / SC, dx = g.x2 / SC - ax, dy = g.y2 / SC - ay
    const L2 = dx * dx + dy * dy
    return { ax, ay, dx, dy, L2, L: Math.sqrt(L2), re: g.re / SC, rm: Math.max(0.6, g.rm / SC), neck: Math.max(1, g.neck / SC), rgb: g.rgb, a: g.a, b: g.b }
  }).filter(s => s.L >= 1)
  const incident: number[][] = nodes.map(() => [])
  sg.forEach((s, i) => { incident[s.a]?.push(i); incident[s.b]?.push(i) })

  // 1. each node with only its own links (sum), nodes combined with each other by max
  nodes.forEach((c, ci) => {
    const cx = c.x / SC, cy = c.y / SC, r = c.r / SC
    const hw = (c.w ?? 0) / 2 / SC, hh = (c.h ?? 0) / 2 / SC
    const inc = incident[ci]
    let reach = 0
    for (const si of inc) reach = Math.max(reach, sg[si].neck + sg[si].re + S)
    const ex = Math.max(hw + r, reach) + S, ey = Math.max(hh + r, reach) + S
    const x0 = Math.max(0, Math.floor(cx - ex)), x1 = Math.min(w - 1, Math.ceil(cx + ex))
    const y0 = Math.max(0, Math.floor(cy - ey)), y1 = Math.min(h - 1, Math.ceil(cy + ey))
    if (x0 > x1 || y0 > y1) return
    for (let py = y0; py <= y1; py++) {
      const dy0 = Math.max(0, Math.abs(py - cy) - hh)
      for (let px = x0; px <= x1; px++) {
        const dx0 = Math.max(0, Math.abs(px - cx) - hw)
        const d = Math.sqrt(dx0 * dx0 + dy0 * dy0) - r
        let g = d <= 0 ? 1 : d >= S ? 0 : (1 - d * d * inv) ** 3 * 0.5
        let rr = g * c.rgb[0], gg = g * c.rgb[1], bb = g * c.rgb[2]
        // the node melts with its own links (sum), but its links don't melt with each other (max),
        // so two links leaving in nearly the same direction stay two lines
        let best = 0, bi = -1
        for (const si of inc) {
          const s = sg[si]
          // only the flare at this node's own end belongs to this node's goo
          const v = segK(s.ax, s.ay, s.dx, s.dy, s.L2, s.L, s.re, s.rm, s.neck, px, py, inv, S, s.a === ci ? 1 : 2)
          if (v > best) { best = v; bi = si }
        }
        if (bi >= 0) { const c2 = sg[bi].rgb; g += best; rr += best * c2[0]; gg += best * c2[1]; bb += best * c2[2] }
        if (g <= 0) continue
        const i = py * w + px
        if (g > BF[i]) { BF[i] = g; BR[i] = rr / g; BG[i] = gg / g; BB[i] = bb / g }
      }
    }
  })

  // 2. every line on its own, lines combined by max
  for (let si = 0; si < sg.length; si++) {
    const s = sg[si]
    const pad = s.rm + S
    const bx = s.ax + s.dx, by = s.ay + s.dy
    const x0 = Math.max(0, Math.floor(Math.min(s.ax, bx) - pad)), x1 = Math.min(w - 1, Math.ceil(Math.max(s.ax, bx) + pad))
    const y0 = Math.max(0, Math.floor(Math.min(s.ay, by) - pad)), y1 = Math.min(h - 1, Math.ceil(Math.max(s.ay, by) + pad))
    if (x0 > x1 || y0 > y1) continue
    const nx = -s.dy / s.L, ny = s.dx / s.L
    for (let py = y0; py <= y1; py++) {
      const qy = py - s.ay
      let lo = x0, hi = x1
      if (Math.abs(nx) > 1e-3) {
        const c1 = s.ax + (-pad - qy * ny) / nx, c2 = s.ax + (pad - qy * ny) / nx
        lo = Math.max(x0, Math.floor(Math.min(c1, c2))); hi = Math.min(x1, Math.ceil(Math.max(c1, c2)))
      }
      for (let px = lo; px <= hi; px++) {
        // on its own a line is plain and thin; its flare only exists inside its own nodes' goo
        const v = segK(s.ax, s.ay, s.dx, s.dy, s.L2, s.L, s.rm, s.rm, s.neck, px, py, inv, S)
        const i = py * w + px
        if (v > LF[i]) { LF[i] = v; LC[i] = si }
      }
    }
  }

  // 3. combine. Colours blend smoothly between a node's goo and the line (no hard switch), and the
  // edge is a soft gradient falling off from the core instead of a hard, aliased contour.
  const D = b.img.data
  const sm = (a: number, z: number, x: number) => { const t = x <= a ? 0 : x >= z ? 1 : (x - a) / (z - a); return t * t * (3 - 2 * t) }
  for (let i = 0; i < n; i++) {
    const bf = BF[i], lf = LF[i]
    const f = bf > lf ? bf : lf
    const o = i * 4
    if (f < 0.16) { D[o + 3] = 0; continue }
    let r = BR[i], g = BG[i], bl = BB[i]
    if (lf > 0) {
      const c = sg[LC[i]].rgb
      const s = bf <= 0 ? 0 : Math.max(sm(0.3, 0.75, bf), sm(-0.35, 0.35, bf - lf)) // share of the node's colour
      r = c[0] + (r - c[0]) * s; g = c[1] + (g - c[1]) * s; bl = c[2] + (bl - c[2]) * s
    }
    D[o] = r; D[o + 1] = g; D[o + 2] = bl; D[o + 3] = sm(0.16, 0.62, f) * 220
  }
  ctx.putImageData(b.img, 0, 0)
}
