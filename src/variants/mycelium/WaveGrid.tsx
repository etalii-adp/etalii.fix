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
      if (real.length >= 3) {
        // Voronoi: every item owns the patch of canvas closest to it. Empty areas get extra cells
        // from a jittered grid pinned to the world, so they travel with the canvas. The grid's
        // density follows the zoom; between two densities the two diagrams cross-fade gently,
        // so cells never jump. Lines shared by both (around the items) stay put.
        const near = Delaunay.from(real, p => p.x, p => p.y)
        const c0 = cam.current
        const lv = Math.log2(300 / c0.k), L0 = Math.floor(lv), fr = lv - L0
        const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
        const wB = sm(0.2, 0.8, fr)
        const build = (ws: number) => {
          const ss: (Site & { fill?: boolean })[] = [...real]
          const st = ws * c0.k
          const i0 = Math.floor((-60 - c0.x) / c0.k / ws) - 1, i1 = Math.ceil((W + 60 - c0.x) / c0.k / ws) + 1
          const j0 = Math.floor((-60 - c0.y) / c0.k / ws) - 1, j1 = Math.ceil((H + 60 - c0.y) / c0.k / ws) + 1
          let hint = 0
          if ((i1 - i0) * (j1 - j0) < 4000) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
            const x = ((i + 0.15 + 0.7 * hash(i, j, ws)) * ws) * c0.k + c0.x, y = ((j + 0.15 + 0.7 * hash(j + 17, i - 31, ws)) * ws) * c0.k + c0.y
            hint = near.find(x, y, hint)
            const n = real[hint]
            if (Math.hypot(n.x - x, n.y - y) < st * 0.8) continue
            ss.push({ x, y, hue: n.hue, fill: true })
          }
          return ss
        }
        const drawVor = (ss: (Site & { fill?: boolean })[], alpha: number) => {
          const vor = Delaunay.from(ss, p => p.x, p => p.y).voronoi([-60, -60, W + 60, H + 60])
          const NB = 6
          const edges: Path2D[] = Array.from({ length: NB }, () => new Path2D())
          ctx.globalAlpha = alpha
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
          ctx.globalAlpha = 1
        }
        if (wB < 0.999) drawVor(build(2 ** L0), 1 - wB)
        if (wB > 0.001) drawVor(build(2 ** (L0 + 1)), wB)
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
