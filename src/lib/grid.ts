import type { PatternState } from '../hooks/usePatternState'

export interface Point {
  x: number
  y: number
  index: number
  /** Face id for 2.5D prism (0 = top, 1..N = sides). Used for connections and draw order. */
  faceId?: number
  /** 3D depth (e.g. z) for back-to-front draw order; higher = further back. */
  depth?: number
}

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

/** Grid step in pixels: density = spacing, scale = proportional size of entire structure */
export function getStep(density: number, _width: number, _height: number, scale: number): number {
  const minStep = 14
  const maxStep = 48
  const baseStep = minStep + (1 - density) * (maxStep - minStep)
  const scaleFactor = 0.65 + 0.5 * scale
  return Math.max(8, baseStep * scaleFactor)
}

/** Inset so dots/characters never get clipped; scales with structure size */
function getGridPadding(scale: number): number {
  return 20 + 16 * scale
}

/** Flat grid of points; perspective is applied as a whole-pattern transform in render. */
export function getGridPoints(state: PatternState, width: number, height: number): Point[] {
  const step = getStep(state.density, width, height, state.scale)
  const padding = getGridPadding(state.scale)
  const cx = width / 2
  const cy = height / 2

  const shouldSkip = (x: number, y: number, seed: number): boolean => {
    if (state.structure <= 0) return false
    const dx = (x - cx) / (width * 0.5)
    const dy = (y - cy) / (height * 0.5)
    const distSq = dx * dx + dy * dy
    const edgeFactor = Math.min(1, distSq)
    const skipChance = state.structure * edgeFactor
    return pseudoRandom(seed) < skipChance
  }

  const points: Point[] = []
  let index = 0
  let seed = 0
  for (let y = padding + step / 2; y < height - padding; y += step) {
    for (let x = padding + step / 2; x < width - padding; x += step) {
      if (shouldSkip(x, y, seed++)) continue
      points.push({ x, y, index: index++ })
    }
  }
  return points
}

/** Neighbor indices for connections. Flat grid: 4-neighbor. Wedge 2.5D: same face, within step*1.6. */
export function getNeighbors(
  index: number,
  points: Point[],
  width: number,
  height: number,
  density: number,
  scale: number
): number[] {
  const step = getStep(density, width, height, scale)
  const pt = points[index]
  if (!pt) return []
  const out: number[] = []
  const sameFace = (i: number) =>
    pt.faceId === undefined || points[i].faceId === pt.faceId
  const maxDist = step * 1.6
  if (pt.faceId !== undefined) {
    for (let i = 0; i < points.length; i++) {
      if (i === index || !sameFace(i)) continue
      const dx = points[i].x - pt.x
      const dy = points[i].y - pt.y
      if (dx * dx + dy * dy <= maxDist * maxDist) out.push(i)
    }
    return out
  }
  const tol = step * 0.35
  const along = step * 0.7
  for (let i = 0; i < points.length; i++) {
    if (i === index || !sameFace(i)) continue
    const dx = points[i].x - pt.x
    const dy = points[i].y - pt.y
    const ax = Math.abs(dx)
    const ay = Math.abs(dy)
    if (ax >= along && ax <= step * 1.3 && ay < tol) out.push(i)
    else if (ay >= along && ay <= step * 1.3 && ax < tol) out.push(i)
  }
  return out
}

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

/** Deterministic random character per index (for reproducible export) */
export function getCharacterForIndex(index: number): string {
  return CHARS[Math.floor(pseudoRandom(index) * CHARS.length)]
}

/** Per-dot threshold (deterministic). Used to pick which dots are filled. */
function getDotThreshold(index: number): number {
  return pseudoRandom(index * 7.3)
}

/** Dot is filled when stateValue (0–1) exceeds this dot's random threshold */
export function isDotFilled(index: number, stateValue: number): boolean {
  return stateValue > getDotThreshold(index)
}

/**
 * Returns the set of dot indices that should be filled so the pattern is spatially scattered
 * (no checkerboard). Fills the fraction `stateValue` of dots, chosen by lowest threshold first.
 */
export function getFilledDotIndices(stateValue: number, count: number): Set<number> {
  const clamped = Math.max(0, Math.min(1, stateValue))
  if (clamped <= 0) return new Set()
  if (clamped >= 1) return new Set(Array.from({ length: count }, (_, i) => i))
  const withThreshold = Array.from({ length: count }, (_, i) => ({ i, t: getDotThreshold(i) }))
  withThreshold.sort((a, b) => a.t - b.t)
  const n = Math.floor(clamped * count)
  return new Set(withThreshold.slice(0, n).map(({ i }) => i))
}

/** Connection is shown when connectionsValue (0–1) exceeds this edge's random threshold */
export function isConnectionShown(i: number, j: number, connectionsValue: number): boolean {
  const seed = (i * 31 + j) * 7.1
  return connectionsValue > pseudoRandom(seed)
}

/** Characters style: treatment per point. state 0 = all plain; state 1 = random mix of shapes. */
const CHARACTER_SHAPES = ['filledSquare', 'strokedCircle', 'strokedSquare', 'strokedCircleOutline'] as const
export type CharacterTreatment = 'plain' | (typeof CHARACTER_SHAPES)[number]
export function getCharacterTreatment(index: number, stateValue: number): CharacterTreatment {
  if (stateValue <= 0) return 'plain'
  const r = pseudoRandom(index * 11.3)
  if (r >= stateValue) return 'plain'
  const idx = Math.floor(pseudoRandom(index * 13.7) * CHARACTER_SHAPES.length) % CHARACTER_SHAPES.length
  return CHARACTER_SHAPES[idx]
}
