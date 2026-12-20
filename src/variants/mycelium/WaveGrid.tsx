// A barely visible grid that drifts on slow, long waves. The cursor gently pushes it
// aside, and opening, closing or zooming sends a ripple through it like a pebble in water.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import type { Cam } from './anim'
import { Delaunay } from 'd3-delaunay'

// a stable pseudo-random number in [0,1) for a grid cell
const hash = (i: number, j: number, s: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + Math.log2(s) * 74.7) * 43758.5453; return v - Math.floor(v) }

export type BgMode = 'grid' | 'voronoi'
export interface Site { x: number; y: number; hue: number }

export interface WaveGridHandle { ripple: (x: number, y: number, strength?: number) => void }

interface Ripple { x: number; y: number; t0: number; s: number }

export const WaveGrid = forwardRef<WaveGridHandle, { cam: { current: Cam }; mode?: BgMode; sites?: { current: () => Site[] } }>(function WaveGrid({ cam, mode = 'grid', sites }, ref) {
  const modeRef = useRef(mode)
  modeRef.current = mode
  const cv = useRef<HTMLCanvasElement>(null)
  const ripples = useRef<Ripple[]>([])
  const mouse = useRef({ x: -9999, y: -9999, a: 0 })
  const fillers = useRef(new Map<string, { x: number; y: number; tx: number; ty: number; dying: boolean; t0: number }>())
  const lastT = useRef(0)

  useImperativeHandle(ref, () => ({
    ripple: (x, y, s = 1) => {
      const r = ripples.current
      r.push({ x, y, t0: performance.now(), s })
      if (r.length > 8) r.shift()
    },
  }), [])

  useEffect(() => {
    const c = cv.current!
    const ctx = c.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let W = 0, H = 0
    const resize = () => { W = window.innerWidth; H = window.innerHeight; c.width = W * dpr; c.height = H * dpr }
    resize()
    window.addEventListener('resize', resize)
    const move = (e: PointerEvent) => { mouse.current.x = e.clientX; mouse.current.y = e.clientY }
    window.addEventListener('pointermove', move)

    const V = 520 // ripple speed, px/s
    const LIFE = 3.2 // s
    let raf = 0
    const draw = (now: number) => {
      const t = now / 1000
      const m = mouse.current
      m.a += ((m.x > -999 ? 1 : 0) - m.a) * 0.05
      const live = ripples.current.filter(r => (now - r.t0) / 1000 < LIFE)
      ripples.current = live

      // displacement and brightness at a screen point
      const disp = (x: number, y: number): [number, number, number] => {
        // slow long waves (periods of tens of seconds, wavelengths of a screen or more)
        let dx = Math.sin(y / 610 + t * 0.21) * 7 + Math.sin((x + y) / 930 - t * 0.13) * 5
        let dy = Math.cos(x / 700 - t * 0.17) * 7 + Math.sin((x - y) / 820 + t * 0.11) * 5
        let glow = 0
        // the cursor pushes the grid away a little
        const mx = x - m.x, my = y - m.y, md2 = mx * mx + my * my
        if (md2 < 260 * 260) {
          const md = Math.sqrt(md2) || 1
          const f = Math.exp(-md2 / (2 * 110 * 110)) * 14 * m.a
          dx += (mx / md) * f; dy += (my / md) * f
          glow += f / 14 * 0.5
        }
        // ripples: a damped ring travelling outward
        for (const r of live) {
          const age = (now - r.t0) / 1000
          const rx = x - r.x, ry = y - r.y
          const d = Math.sqrt(rx * rx + ry * ry) || 1
          const front = d - age * V
          if (front > 90 || front < -520) continue
          const env = Math.exp(-(front * front) / (2 * 130 * 130)) * (1 - age / LIFE) ** 2 * r.s
          const wave = Math.sin(front / 38) * env
          dx += (rx / d) * wave * 16; dy += (ry / d) * wave * 16
          glow += Math.abs(wave) * 0.9
        }
        return [x + dx, y + dy, glow]
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      const real = modeRef.current === 'voronoi' ? sites?.current() ?? [] : []
      const ss: (Site & { fill?: boolean })[] = [...real]
      const fl = fillers.current
      const dt = Math.min(0.05, (now - (lastT.current || now)) / 1000)
      lastT.current = now
      if (real.length >= 3) {
        // extra cells where the canvas is empty: points on a jittered grid pinned to the world (so they
        // travel with the canvas), kept only far enough from any item. New cells grow out of their
        // nearest neighbour and retiring cells shrink back into it, so nothing pops.
        const near = Delaunay.from(real, p => p.x, p => p.y)
        const c0 = cam.current
        const toW = (x: number, y: number) => ({ x: (x - c0.x) / c0.k, y: (y - c0.y) / c0.k })
        const ws = 2 ** Math.round(Math.log2(240 / c0.k)), st = ws * c0.k
        const i0 = Math.floor((-60 - c0.x) / c0.k / ws) - 1, i1 = Math.ceil((W + 60 - c0.x) / c0.k / ws) + 1
        const j0 = Math.floor((-60 - c0.y) / c0.k / ws) - 1, j1 = Math.ceil((H + 60 - c0.y) / c0.k / ws) + 1
        const want = new Set<string>()
        let hint = 0
        if ((i1 - i0) * (j1 - j0) < 4000) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
          const h1 = hash(i, j, ws), h2 = hash(j + 17, i - 31, ws)
          const wx = (i + 0.15 + 0.7 * h1) * ws, wy = (j + 0.15 + 0.7 * h2) * ws
          const x = wx * c0.k + c0.x, y = wy * c0.k + c0.y
          hint = near.find(x, y, hint)
          const n = real[hint]
          if (Math.hypot(n.x - x, n.y - y) < st * 0.8) continue
          const key = `${ws}:${i}:${j}`
          want.add(key)
          const f = fl.get(key)
          if (f) { f.tx = wx; f.ty = wy; f.dying = false }
          else {
            // born at the nearest existing cell centre (item or filler), then glides out
            let bx = n.x, by = n.y, bd = Math.hypot(n.x - x, n.y - y)
            for (const o of fl.values()) { if (o.dying) continue; const ox = o.x * c0.k + c0.x, oy = o.y * c0.k + c0.y, d = Math.hypot(ox - x, oy - y); if (d < bd) { bd = d; bx = ox; by = oy } }
            const b = toW(bx + 0.5, by + 0.5)
            fl.set(key, { x: b.x, y: b.y, tx: wx, ty: wy, dying: false, t0: now })
          }
        }
        const a = 1 - Math.exp(-dt * 3.2)
        for (const [key, f] of fl) {
          const sx = f.x * c0.k + c0.x, sy = f.y * c0.k + c0.y
          if (!want.has(key)) {
            // retiring: shrink into the nearest item's cell
            const n = real[near.find(sx, sy)]
            const t = toW(n.x, n.y); f.tx = t.x; f.ty = t.y; if (!f.dying) { f.dying = true; f.t0 = now }
          }
          const r = f.dying ? 1 - Math.exp(-dt * 5) : a
          f.x += (f.tx - f.x) * r; f.y += (f.ty - f.y) * r
          const nx = f.x * c0.k + c0.x, ny = f.y * c0.k + c0.y
          if (f.dying && (Math.hypot((f.tx - f.x) * c0.k, (f.ty - f.y) * c0.k) < 3 || now - f.t0 > 1400)) { fl.delete(key); continue }
          if (nx < -W || nx > 2 * W || ny < -H || ny > 2 * H) { if (f.dying) fl.delete(key); continue }
          const n = real[near.find(nx, ny)]
          if (Math.hypot(n.x - nx, n.y - ny) < 0.75) continue // coincident sites break the diagram
          ss.push({ x: nx, y: ny, hue: n.hue, fill: true })
        }
      } else fl.clear()
      if (ss.length >= 3) {
        // Voronoi: every item owns the patch of canvas closest to it; the cells breathe on the
        // same slow waves, bend away from the cursor and ripple like the grid does
        const vor = Delaunay.from(ss, p => p.x, p => p.y).voronoi([-60, -60, W + 60, H + 60])
        const NB = 6
        const edges: Path2D[] = Array.from({ length: NB }, () => new Path2D())
        for (let i = 0; i < ss.length; i++) {
          const poly = vor.cellPolygon(i)
          if (!poly) continue
          const fill = new Path2D()
          for (let j = 0; j < poly.length - 1; j++) {
            const [x0, y0] = poly[j], [x1, y1] = poly[j + 1]
            const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 36))
            let prev: [number, number, number] | null = null
            for (let q = 0; q <= n; q++) {
              const u = q / n
              const cur = disp(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u)
              if (j === 0 && q === 0) fill.moveTo(cur[0], cur[1]); else fill.lineTo(cur[0], cur[1])
              if (prev) { const e = edges[Math.min(NB - 1, Math.floor(Math.min(1, (prev[2] + cur[2]) / 2) * NB))]; e.moveTo(prev[0], prev[1]); e.lineTo(cur[0], cur[1]) }
              prev = cur
            }
          }
          fill.closePath()
          // a faint tint of the cell's cluster colour, a little stronger near its centre
          const c = ss[i]
          const gr = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, Math.min(420, Math.max(W, H) / 3))
          gr.addColorStop(0, `hsla(${c.hue}, 70%, 55%, ${c.fill ? 0.03 : 0.075})`)
          gr.addColorStop(1, `hsla(${c.hue}, 70%, 50%, ${c.fill ? 0.012 : 0.018})`)
          ctx.fillStyle = gr
          ctx.fill(fill)
        }
        ctx.lineWidth = 1
        ctx.lineJoin = 'round'
        for (let i = 0; i < NB; i++) { ctx.strokeStyle = `rgba(170,190,255,${0.09 + (i / (NB - 1)) * 0.3})`; ctx.stroke(edges[i]) }
        raf = requestAnimationFrame(draw)
        return
      }
      // grid spacing follows the zoom, folded into a comfortable on-screen range
      const k = cam.current.k
      let s = 220 * k
      while (s < 56) s *= 2
      while (s >= 112) s /= 2
      const ox = ((cam.current.x % s) + s) % s, oy = ((cam.current.y % s) + s) % s
      const step = 22
      ctx.lineWidth = 1
      // segments are bucketed by brightness so each bucket is one stroke call
      const NB = 8
      const buckets: Path2D[] = Array.from({ length: NB }, () => new Path2D())
      const line = (pts: [number, number, number][]) => {
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i]
          const g = Math.min(1, (a[2] + b[2]) / 2)
          const bi = Math.min(NB - 1, Math.floor(g * NB))
          buckets[bi].moveTo(a[0], a[1]); buckets[bi].lineTo(b[0], b[1])
        }
      }
      for (let x = ox - s; x < W + s; x += s) {
        const pts: [number, number, number][] = []
        for (let y = -step; y < H + step; y += step) pts.push(disp(x, y))
        line(pts)
      }
      for (let y = oy - s; y < H + s; y += s) {
        const pts: [number, number, number][] = []
        for (let x = -step; x < W + step; x += step) pts.push(disp(x, y))
        line(pts)
      }
      for (let i = 0; i < NB; i++) {
        ctx.strokeStyle = `rgba(160,180,255,${0.05 + (i / (NB - 1)) * 0.26})`
        ctx.stroke(buckets[i])
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', move) }
  }, [cam])

  return <canvas ref={cv} className="wavegrid" />
})
