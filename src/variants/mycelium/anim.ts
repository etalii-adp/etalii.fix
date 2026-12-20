export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t) }
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export interface Cam { x: number; y: number; k: number }
export interface Rect { x: number; y: number; w: number; h: number }

/** Camera that frames a world rect in a W×H viewport. */
export function camFor(r: Rect, W: number, H: number, fill = 0.88, kMin = 0.02, kMax = 2.4): Cam {
  const k = clamp(Math.min((W * fill) / r.w, (H * fill) / r.h), kMin, kMax)
  return { k, x: W / 2 - (r.x + r.w / 2) * k, y: H / 2 - (r.y + r.h / 2) * k }
}

/** Interpolate cameras in log-zoom space, with a gentle zoom-out "hop" for long flights. */
export function camLerp(a: Cam, b: Cam, t: number, W: number, H: number): Cam {
  const ca = { x: (W / 2 - a.x) / a.k, y: (H / 2 - a.y) / a.k }
  const cb = { x: (W / 2 - b.x) / b.k, y: (H / 2 - b.y) / b.k }
  const dist = Math.hypot(cb.x - ca.x, cb.y - ca.y)
  const hop = Math.min(0.6, (dist * Math.min(a.k, b.k)) / (W * 3))
  const lk = lerp(Math.log(a.k), Math.log(b.k), t) - hop * Math.sin(Math.PI * t)
  const k = Math.exp(lk)
  const cx = lerp(ca.x, cb.x, t), cy = lerp(ca.y, cb.y, t)
  return { k, x: W / 2 - cx * k, y: H / 2 - cy * k }
}
