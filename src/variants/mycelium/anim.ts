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

/**
 * A stretchy, membrane-like connection between two discs: wide where it leaves
 * each blob, pinched thin in the middle, with concave sides (like pulled goo).
 */
export function taper(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, mid: number): string {
  const dx = bx - ax, dy = by - ay
  const L = Math.hypot(dx, dy) || 1
  const ux = dx / L, uy = dy / L, nx = -uy, ny = ux
  const wa = ra * 0.66, wb = rb * 0.66
  // the neck: how far the flare reaches before the link is thin
  const ka = Math.min(ra * 1.75, L * 0.38), kb = Math.min(rb * 1.75, L * 0.38)
  const p = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`
  const side = (s: number) => {
    const A0 = p(ax + nx * wa * s, ay + ny * wa * s)
    const A1 = p(ax + ux * ka * 0.45 + nx * wa * 0.8 * s, ay + uy * ka * 0.45 + ny * wa * 0.8 * s)
    const A2 = p(ax + ux * ka * 0.62 + nx * mid * s, ay + uy * ka * 0.62 + ny * mid * s)
    const A3 = p(ax + ux * ka + nx * mid * s, ay + uy * ka + ny * mid * s)
    const B3 = p(bx - ux * kb + nx * mid * s, by - uy * kb + ny * mid * s)
    const B2 = p(bx - ux * kb * 0.62 + nx * mid * s, by - uy * kb * 0.62 + ny * mid * s)
    const B1 = p(bx - ux * kb * 0.45 + nx * wb * 0.8 * s, by - uy * kb * 0.45 + ny * wb * 0.8 * s)
    const B0 = p(bx + nx * wb * s, by + ny * wb * s)
    return { A0, A1, A2, A3, B0, B1, B2, B3 }
  }
  const t = side(1), b = side(-1)
  return `M${t.A0} C${t.A1} ${t.A2} ${t.A3} L${t.B3} C${t.B2} ${t.B1} ${t.B0} L${b.B0} C${b.B1} ${b.B2} ${b.B3} L${b.A3} C${b.A2} ${b.A1} ${b.A0} Z`
}
