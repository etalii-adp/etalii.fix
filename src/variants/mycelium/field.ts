// Metaball field renderer for cluster "goo".
// Every blob (circle) or open window (rounded rect) adds a smooth, finite-support
// kernel to a scalar field; the iso-contour at 0.5 is the membrane. Colours are
// blended by kernel weight, so neighbouring clusters melt into each other.

export interface FieldShape { x: number; y: number; r: number; w?: number; h?: number; rgb: [number, number, number] }

const SC = 3 // render at 1/3 resolution, CSS scales it up smoothly

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  s /= 100; l /= 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0) * 255, f(8) * 255, f(4) * 255]
}

let buf: { w: number; h: number; F: Float32Array; R: Float32Array; G: Float32Array; B: Float32Array; img: ImageData | null } | null = null

/** shapes are in screen pixels; spread = how far (px) the kernel reaches past a shape's edge. */
export function drawField(cv: HTMLCanvasElement, W: number, H: number, shapes: FieldShape[], spread: number) {
  const w = Math.ceil(W / SC), h = Math.ceil(H / SC)
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
  const ctx = cv.getContext('2d')!
  if (!buf || buf.w !== w || buf.h !== h) buf = { w, h, F: new Float32Array(w * h), R: new Float32Array(w * h), G: new Float32Array(w * h), B: new Float32Array(w * h), img: ctx.createImageData(w, h) }
  const { F, R, G, B } = buf
  F.fill(0); R.fill(0); G.fill(0); B.fill(0)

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
