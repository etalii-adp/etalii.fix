// Split layouts: several documents side by side as panels on the canvas.
// A template is a list of slots (fractions of the workspace); options depend on what is already open.

export type TplId = 'one' | 'cols2' | 'rows2' | 'cols3' | 'l1r2' | 'l2r1' | 't1b2' | 't2b1' | 'quad'
type F = [number, number, number, number]

export const TPL: Record<TplId, { slots: F[]; names: string[] }> = {
  one: { slots: [[0, 0, 1, 1]], names: ['panel'] },
  cols2: { slots: [[0, 0, .5, 1], [.5, 0, .5, 1]], names: ['left', 'right'] },
  rows2: { slots: [[0, 0, 1, .5], [0, .5, 1, .5]], names: ['top', 'bottom'] },
  cols3: { slots: [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]], names: ['left', 'middle', 'right'] },
  l1r2: { slots: [[0, 0, .5, 1], [.5, 0, .5, .5], [.5, .5, .5, .5]], names: ['left', 'top right', 'bottom right'] },
  l2r1: { slots: [[0, 0, .5, .5], [0, .5, .5, .5], [.5, 0, .5, 1]], names: ['top left', 'bottom left', 'right'] },
  t1b2: { slots: [[0, 0, 1, .5], [0, .5, .5, .5], [.5, .5, .5, .5]], names: ['top', 'bottom left', 'bottom right'] },
  t2b1: { slots: [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, 1, .5]], names: ['top left', 'top right', 'bottom'] },
  quad: { slots: [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]], names: ['top left', 'top right', 'bottom left', 'bottom right'] },
}

export const NEW = '§new'
export interface TileOption { label: string; tpl: TplId; slots: string[] }

/** Layout choices for adding one more document, given the panels already on screen (in slot order). */
export function tileOptions(tpl: TplId, ids: string[]): TileOption[] {
  const [A, B, C] = ids
  const o = (label: string, t: TplId, slots: string[]): TileOption => ({ label, tpl: t, slots })
  const replace = () => ids.map((_, i) => o(`Replace ${TPL[tpl].names[i]}`, tpl, ids.map((x, j) => (j === i ? NEW : x))))
  switch (tpl) {
    case 'one': return [o('Split right', 'cols2', [A, NEW]), o('Split below', 'rows2', [A, NEW]), o('Split left', 'cols2', [NEW, A]), o('Split above', 'rows2', [NEW, A]), o('Replace', 'one', [NEW])]
    case 'cols2': return [o('Three columns', 'cols3', [A, B, NEW]), o('Under the right one', 'l1r2', [A, B, NEW]), o('Under the left one', 'l2r1', [A, NEW, B]), ...replace()]
    case 'rows2': return [o('Beside the bottom one', 't1b2', [A, B, NEW]), o('Beside the top one', 't2b1', [A, NEW, B]), ...replace()]
    case 'cols3': return [o('Four quadrants', 'quad', [A, B, C, NEW]), ...replace()]
    case 'l1r2': return [o('Four quadrants', 'quad', [A, B, NEW, C]), ...replace()]
    case 'l2r1': return [o('Four quadrants', 'quad', [A, C, B, NEW]), ...replace()]
    case 't1b2': return [o('Four quadrants', 'quad', [A, NEW, B, C]), ...replace()]
    case 't2b1': return [o('Four quadrants', 'quad', [A, B, C, NEW]), ...replace()]
    case 'quad': return replace()
  }
}

/** The plain template for n panels, used when panels are closed or loose windows are gathered. */
export function defaultTpl(n: number, wide = true): TplId {
  return n <= 1 ? 'one' : n === 2 ? (wide ? 'cols2' : 'rows2') : n === 3 ? 'cols3' : 'quad'
}

export interface WS { x: number; y: number; w: number; h: number }
export const GAP = 30

export function slotRect(ws: WS, tpl: TplId, i: number): WS {
  const [fx, fy, fw, fh] = TPL[tpl].slots[i]
  const x0 = ws.x + fx * ws.w, y0 = ws.y + fy * ws.h
  const x1 = ws.x + (fx + fw) * ws.w, y1 = ws.y + (fy + fh) * ws.h
  const gl = fx > 0 ? GAP / 2 : 0, gr = fx + fw < 0.999 ? GAP / 2 : 0
  const gt = fy > 0 ? GAP / 2 : 0, gb = fy + fh < 0.999 ? GAP / 2 : 0
  return { x: x0 + gl, y: y0 + gt, w: x1 - x0 - gl - gr, h: y1 - y0 - gt - gb }
}
