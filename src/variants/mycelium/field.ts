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

type Buf = { w: number; h: number; F: Float32Array; R: Float32Array; G: Float32Array; B: Float32Array; L: Float32Array; LC: Uint32Array; img: ImageData | null }
const bufs = new WeakMap<HTMLCanvasElement, Buf>()

/** shapes are in screen pixels; spread = how far (px) the kernel reaches past a shape's edge. */
export function drawField(cv: HTMLCanvasElement, W: number, H: number, shapes: FieldShape[], spread: number, segs: FieldSeg[] = [], SC = 3) {
  const w = Math.ceil(W / SC), h = Math.ceil(H / SC)
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
  const ctx = cv.getContext('2d')!
  let buf = bufs.get(cv)
  if (!buf || buf.w !== w || buf.h !== h) { buf = { w, h, F: new Float32Array(w * h), R: new Float32Array(w * h), G: new Float32Array(w * h), B: new Float32Array(w * h), L: new Float32Array(w * h), LC: new Uint32Array(w * h), img: ctx.createImageData(w, h) }; bufs.set(cv, buf) }
  const { F, R, G, B, L: LF, LC } = buf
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
        if (v > LF[i]) { LF[i] = v; LC[i] = si }
      }
    }
  }
  if (segs.length) {
    for (let i = 0, n = w * h; i < n; i++) {
      const v = LF[i]
      if (v <= 0) continue
      const [cr, cg, cb] = segs[LC[i]].rgb
      F[i] += v; R[i] += v * cr; G[i] += v * cg; B[i] += v * cb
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
    const rim = f < 1.1 ? 1 - (f - 0.4) / 0.7 : 0
    const inv = 1 / f
    const lift = rim * 70
    D[o] = Math.min(255, R[i] * inv + lift)
    D[o + 1] = Math.min(255, G[i] * inv + lift)
    D[o + 2] = Math.min(255, B[i] * inv + lift)
    D[o + 3] = aa * (150 + rim * 105)
  }
  ctx.putImageData(img, 0, 0)
}
