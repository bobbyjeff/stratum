/**
 * Hex style: stroke-only hexagons matching reference-images/graphite_hex.svg exactly.
 * Reference has 3 hexagons, same center, different sizes and rotations:
 * - Hex 1: pointy-top, r=447.76 (in 867), rotated +15° (clockwise)
 * - Hex 2: flat-top,  r=373.13 (in 867), rotation 0
 * - Hex 3: pointy-top, r=306.22 (in 867), rotated -15° (counter-clockwise)
 */

import type { PatternState } from '../hooks/usePatternState'

const REF_VIEWBOX = 867

/** Exact reference data from graphite_hex.svg: draw order outer first. */
const REF_HEXAGONS = [
  { type: 'pointy' as const, rNorm: 447.76 / REF_VIEWBOX, rotationDeg: 15 },
  { type: 'flat' as const, rNorm: 373.13 / REF_VIEWBOX, rotationDeg: 0 },
  { type: 'pointy' as const, rNorm: 306.22 / REF_VIEWBOX, rotationDeg: -15 },
]

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

/** Pointy-top hexagon: vertex at top when rotation 0. rotationRad = clockwise in radians. */
export function hexVerticesPointy(
  cx: number,
  cy: number,
  r: number,
  rotationRad = 0
): { x: number; y: number }[] {
  const verts: { x: number; y: number }[] = []
  for (let i = 0; i < 6; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 3 - rotationRad
    verts.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) })
  }
  return verts
}

/** Flat-top hexagon: flat edge at top when rotation 0. Vertices at 0°, 60°, ..., 300°. rotationRad = clockwise. */
export function hexVerticesFlat(
  cx: number,
  cy: number,
  r: number,
  rotationRad = 0
): { x: number; y: number }[] {
  const verts: { x: number; y: number }[] = []
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 - rotationRad
    verts.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) })
  }
  return verts
}

/** Single API for drawing: type + rotation in degrees. Adds global hexRotation when not in ref mode. */
export function getHexVertices(
  cx: number,
  cy: number,
  r: number,
  type: 'pointy' | 'flat',
  rotationDeg: number,
  globalRotationTurns: number
): { x: number; y: number }[] {
  const globalDeg = globalRotationTurns * 360
  const totalRad = ((rotationDeg + globalDeg) * Math.PI) / 180
  return type === 'flat'
    ? hexVerticesFlat(cx, cy, r, totalRad)
    : hexVerticesPointy(cx, cy, r, totalRad)
}

/** Legacy: pointy-top with optional rotation (used by non-ref hexagons). */
export function hexVertices(cx: number, cy: number, r: number, rotationRad = 0): { x: number; y: number }[] {
  return hexVerticesPointy(cx, cy, r, rotationRad)
}

export interface Hexagon {
  cx: number
  cy: number
  r: number
  type?: 'pointy' | 'flat'
  rotationDeg?: number
  /** Per-hex rotation offset in degrees (non-ref only); breaks alignment. */
  rotationOffsetDeg?: number
}

function hexOuterRadius(scale: number, width: number, height: number): number {
  const minDim = Math.min(width, height)
  return minDim * 0.5 * (0.2 + 1.6 * Math.max(0, Math.min(1, scale)))
}

/**
 * When recursion is in the "start" range: return exactly the 3 reference hexagons (same as graphite_hex.svg).
 * Otherwise: more hexagons with jitter. Keeps the starting point clean (just 3 hexes) until user pushes recursion up.
 */
const RECURSION_REFERENCE_THRESHOLD = 0.2

export function getHexagons(state: PatternState, width: number, height: number): Hexagon[] {
  const cx = width / 2
  const cy = height / 2
  const out: Hexagon[] = []

  const recursion = state.recursion ?? 0.3
  const structure = state.structure ?? 0
  const density = state.density ?? 0.5
  const scale = state.scale ?? 0.5

  const minDim = Math.min(width, height)

  const isReferenceStart = recursion <= RECURSION_REFERENCE_THRESHOLD
  if (isReferenceStart) {
    const scaleFactor = 0.2 + 1.6 * Math.max(0, Math.min(1, scale))
    for (const ref of REF_HEXAGONS) {
      out.push({
        cx,
        cy,
        r: ref.rNorm * minDim * scaleFactor,
        type: ref.type,
        rotationDeg: ref.rotationDeg,
      })
    }
    return out
  }

  const outerR = hexOuterRadius(scale, width, height)
  const minR = Math.max(4, outerR * 0.08)
  const spacing = outerR * (0.02 + 0.12 * (1 - density))
  const range = 1 - RECURSION_REFERENCE_THRESHOLD
  const extraHexagons = Math.floor(((recursion - RECURSION_REFERENCE_THRESHOLD) / range) * 22)
  const numHexagons = 3 + Math.max(0, extraHexagons)
  const organic = 1 + structure * 2.2
  const centerJitter = minDim * 0.022 * organic
  const radiusJitter = spacing * 0.45 * organic
  const rotationSpread = 48 * organic

  for (let i = 0; i < numHexagons; i++) {
    const id = i
    let r = outerR - i * spacing
    r += (pseudoRandom(id * 7) - 0.5) * 2 * radiusJitter
    r = Math.max(minR, r)
    if (r < minR) continue
    const jx = (pseudoRandom(id * 11) - 0.5) * 2 * centerJitter
    const jy = (pseudoRandom(id * 13) - 0.5) * 2 * centerJitter
    const rotationOffsetDeg = (pseudoRandom(id * 19) - 0.5) * rotationSpread
    out.push({
      cx: cx + jx,
      cy: cy + jy,
      r,
      rotationOffsetDeg,
    })
  }

  return out
}
