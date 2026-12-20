import { useEffect, useRef } from 'react'

/**
 * Slowly drifting topographic contours of an organic field.
 * Marching squares over a coarse grid, redrawn every frame.
 */
export function ContourField({ hue }: { hue: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const hueRef = useRef(hue)
  hueRef.current = hue

  useEffect(() => {
    const cv = ref.current!
    const ctx = cv.getContext('2d')!
    let raf = 0
    let curHue = hueRef.current
    const blobs = Array.from({ length: 7 }, (_, i) => ({
      ax: 0.15 + ((i * 0.37) % 0.75), ay: 0.2 + ((i * 0.53) % 0.65),
      rx: 0.12 + (i % 3) * 0.05, ry: 0.1 + ((i + 1) % 3) * 0.05,
      sx: 0.05 + i * 0.013, sy: 0.04 + i * 0.011, ph: i * 1.7, s: 0.9 + (i % 4) * 0.25,
    }))
    const resize = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d }
    resize()
    addEventListener('resize', resize)

    const draw = (now: number) => {
      const t = now / 1000
      const W = cv.width, H = cv.height
      const cell = Math.max(10, Math.round(W / 150))
      const nx = Math.ceil(W / cell) + 1, ny = Math.ceil(H / cell) + 1
      const asp = W / H
      const pts = blobs.map(b => ({ x: (b.ax + Math.sin(t * b.sx + b.ph) * 0.18) * asp, y: b.ay + Math.cos(t * b.sy * 1.3 + b.ph) * 0.16, r2: (b.rx * b.rx + b.ry * b.ry) * 2.2, s: b.s }))
      const F = new Float32Array(nx * ny)
      for (let j = 0; j < ny; j++) {
        const y = (j * cell) / H
        for (let i = 0; i < nx; i++) {
          const x = ((i * cell) / W) * asp
          let f = 0
          for (const p of pts) { const dx = x - p.x, dy = y - p.y; f += p.s * Math.exp(-(dx * dx + dy * dy) / p.r2) }
          F[j * nx + i] = f
        }
      }
      ctx.clearRect(0, 0, W, H)
      curHue += (hueRef.current - curHue) * 0.03
      const levels = 14
      for (let l = 1; l <= levels; l++) {
        const iso = l * 0.11
        const a = 0.08 + (l / levels) * 0.4
        ctx.strokeStyle = `hsla(${curHue + l * 4}, 70%, ${55 + l * 2}%, ${a})`
        ctx.lineWidth = (l % 4 === 0 ? 1.6 : 0.8) * (W / innerWidth)
        ctx.beginPath()
        for (let j = 0; j < ny - 1; j++) {
          for (let i = 0; i < nx - 1; i++) {
            const a0 = F[j * nx + i], a1 = F[j * nx + i + 1], a2 = F[(j + 1) * nx + i + 1], a3 = F[(j + 1) * nx + i]
            const c = (a0 > iso ? 1 : 0) | (a1 > iso ? 2 : 0) | (a2 > iso ? 4 : 0) | (a3 > iso ? 8 : 0)
            if (c === 0 || c === 15) continue
            const x = i * cell, y = j * cell
            const top = () => [x + cell * ((iso - a0) / (a1 - a0)), y] as const
            const right = () => [x + cell, y + cell * ((iso - a1) / (a2 - a1))] as const
            const bottom = () => [x + cell * ((iso - a3) / (a2 - a3)), y + cell] as const
            const left = () => [x, y + cell * ((iso - a0) / (a3 - a0))] as const
            const seg = (p: readonly [number, number], q: readonly [number, number]) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]) }
            switch (c) {
              case 1: case 14: seg(left(), top()); break
              case 2: case 13: seg(top(), right()); break
              case 3: case 12: seg(left(), right()); break
              case 4: case 11: seg(right(), bottom()); break
              case 5: seg(left(), top()); seg(right(), bottom()); break
              case 6: case 9: seg(top(), bottom()); break
              case 7: case 8: seg(left(), bottom()); break
              case 10: seg(top(), right()); seg(left(), bottom()); break
            }
          }
        }
        ctx.stroke()
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize) }
  }, [])

  return <canvas ref={ref} className="contours" />
}
