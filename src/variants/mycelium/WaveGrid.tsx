// A barely visible grid that drifts on slow, long waves. The cursor gently pushes it
// aside, and opening, closing or zooming sends a ripple through it like a pebble in water.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import type { Cam } from './anim'

export interface WaveGridHandle { ripple: (x: number, y: number, strength?: number) => void }

interface Ripple { x: number; y: number; t0: number; s: number }

export const WaveGrid = forwardRef<WaveGridHandle, { cam: { current: Cam } }>(function WaveGrid({ cam }, ref) {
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
