import type { PatternState } from '../hooks/usePatternState'
import { getGridPoints, getNeighbors, getCharacterForIndex, getFilledDotIndices, isConnectionShown, getCharacterTreatment, getStep } from './grid'
import { getHexagons, getHexVertices, hexVertices } from './hex'
import { applyPalette } from './palette'

const PATTERN_FONT = 'IBM Plex Mono, monospace'

function getRadius(scale: number): number {
  return 2.8 + scale * 1.9
}

function getFontSize(scale: number): number {
  return 7 + scale * 7
}

function getDimensions(state: PatternState): { w: number; h: number } {
  const w = state.aspectRatio === '9:16' ? 450 : 800
  const h = state.aspectRatio === '16:9' ? 450 : state.aspectRatio === '9:16' ? 800 : 800
  return { w, h }
}

/** Iridescence slider: smooth ramp 0→1 (no dead zone). Matches render.ts. */
function easeIridescence(slider: number): number {
  const t = Math.max(0, Math.min(1, slider))
  return t * t * (2 - t)
}

/** Iridescence: white center, full spectrum at edges (ref iridescence_01). Hue from angle; color only away from center. dim 0–1 darkens for 2.5D. */
function getIridescenceColor(
  pt: { x: number; y: number },
  _index: number,
  _n: number,
  width: number,
  height: number,
  iridescence: number,
  dim = 1
): string {
  if (iridescence <= 0) return 'rgb(255,255,255)'
  const cx = width / 2
  const cy = height / 2
  const rx = Math.max(1, width * 0.48)
  const ry = Math.max(1, height * 0.48)
  const dx = (pt.x - cx) / rx
  const dy = (pt.y - cy) / ry
  const distSq = dx * dx + dy * dy
  const normalizedDist = Math.min(1, Math.sqrt(distSq))
  const whiteZone = 0.35
  const edgeBlend = normalizedDist <= whiteZone ? 0 : Math.min(1, (normalizedDist - whiteZone) / (1 - whiteZone))
  const blend = edgeBlend * iridescence
  const angle = Math.atan2(pt.y - cy, pt.x - cx)
  const hue = ((angle / (2 * Math.PI) + 1) * 360) % 360
  const saturation = Math.round(78 * blend)
  const lightness = Math.round(100 - (100 - 82 * dim) * blend)
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`
}

export function exportSVG(state: PatternState): void {
  const { w, h } = getDimensions(state)
  const defs: string[] = []

  if (state.glow > 0) {
    defs.push(
      `<filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="${state.glow * 2}" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>`
    )
  }

  let body = ''

  if (state.style === 'hex') {
    if (state.glow > 0) {
      defs.push(
        `<filter id="glow-hex" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="${state.glow * 10}" result="blur"/>
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>`
      )
    }
    const hexagons = getHexagons(state, w, h)
    const easedIridescence = easeIridescence(state.iridescence)
    const strokeWidth = 0.9
    const glowFilter = state.glow > 0 ? ' filter="url(#glow-hex)"' : ''
    const globalRotationTurns = state.hexRotation ?? 0
    for (let i = 0; i < hexagons.length; i++) {
      const hex = hexagons[i]
      const baseColor = getIridescenceColor(
        { x: hex.cx, y: hex.cy },
        i,
        hexagons.length,
        w,
        h,
        easedIridescence,
        1
      )
      const color = applyPalette(baseColor, i + 1000, state.color ?? 0)
      const verts =
        hex.type !== undefined && hex.rotationDeg !== undefined
          ? getHexVertices(hex.cx, hex.cy, hex.r, hex.type, hex.rotationDeg, globalRotationTurns)
          : hexVertices(
              hex.cx,
              hex.cy,
              hex.r,
              ((globalRotationTurns * 360 + (hex.rotationOffsetDeg ?? 0)) * Math.PI) / 180
            )
      const pathD =
        'M' + verts.map((p) => `${p.x},${p.y}`).join(' L') + ' Z'
      body += `<path d="${pathD}" fill="none" stroke="${color}" stroke-width="${strokeWidth}"${glowFilter}/>`
    }
    if (state.blur > 0) {
      defs.push(
        `<filter id="blur"><feGaussianBlur stdDeviation="${state.blur * 2}" in="SourceGraphic"/></filter>`
      )
    }
    const contentGroup = state.blur > 0 ? `<g filter="url(#blur)">${body}</g>` : body
    const defsSection =
      defs.length > 0 ? `  <defs>\n    ${defs.join('\n    ')}\n  </defs>\n  ` : ''
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
${defsSection}  <rect width="100%" height="100%" fill="#0a0a0a"/>
  ${contentGroup}
</svg>`
    const blob = new Blob([svg], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'stratum-pattern.svg'
    a.click()
    URL.revokeObjectURL(url)
    return
  }

  const points = getGridPoints(state, w, h)
  const radius = getRadius(state.scale)
  const fontSize = getFontSize(state.scale)
  const step = getStep(state.density, w, h, state.scale)
  const n = points.length
  const filledDots = getFilledDotIndices(state.state, points.length)
  const dotFilled = (i: number) => filledDots.has(i)

  const strokeWidth = 0.3 + state.scale * 0.4
  const CHAR_SHAPE_PADDING = 4
  const minHalf = fontSize / 2 + CHAR_SHAPE_PADDING
  const charCircleR = Math.max(minHalf, Math.max(radius * 0.55, fontSize * 0.5) + 0.5)
  const charSquareHalf = Math.max(minHalf, charCircleR * 0.7)
  const charFontSize = fontSize
  const charSquareS = charSquareHalf * 2
  const charSquareStroked = charSquareHalf * 2

  const easedIridescence = easeIridescence(state.iridescence)
  const connectionStrokeWidth = 0.5 + state.scale * 0.5
  if (state.connections > 0 && state.style !== 'bars' && state.style !== 'characters') {
    for (let i = 0; i < points.length; i++) {
      const neighbors = getNeighbors(i, points, w, h, state.density, state.scale)
      const pt = points[i]
      for (const j of neighbors) {
        if (j <= i) continue
        if (!isConnectionShown(i, j, state.connections)) continue
        const other = points[j]
        const mid = { x: (pt.x + other.x) / 2, y: (pt.y + other.y) / 2 }
        const lineColor = getIridescenceColor(mid, i, points.length, w, h, easedIridescence, 1)
        body += `<line x1="${pt.x}" y1="${pt.y}" x2="${other.x}" y2="${other.y}" stroke="${applyPalette(lineColor, i * 31 + j, state.color ?? 0)}" stroke-width="${connectionStrokeWidth}"/>`
      }
    }
  }

  const glowFilter = state.glow > 0 ? ' filter="url(#glow)"' : ''
  const hasDepth = points.some((p) => p.depth !== undefined)
  const depthRange = hasDepth
    ? (() => {
        const depths = points.map((p) => p.depth ?? 0)
        return { min: Math.min(...depths), max: Math.max(...depths) }
      })()
    : null
  const depthDim = (depth: number) => {
    if (!depthRange || depthRange.max === depthRange.min) return 1
    const t = (depth - depthRange.min) / (depthRange.max - depthRange.min)
    return 0.55 + 0.45 * (1 - t)
  }
  const drawOrder = hasDepth
    ? [...points].sort((a, b) => (b.depth ?? 0) - (a.depth ?? 0))
    : points
  for (const pt of drawOrder) {
    const i = pt.index
    const dim = pt.depth !== undefined ? depthDim(pt.depth) : 1
    const baseColor = getIridescenceColor(pt, i, n, w, h, easedIridescence, dim)
    const color = applyPalette(baseColor, i, state.color ?? 0)

    if (state.style === 'dots') {
      if (dotFilled(i)) {
        body += `<circle cx="${pt.x}" cy="${pt.y}" r="${radius}" fill="${color}"${glowFilter}/>`
      } else {
        body += `<circle cx="${pt.x}" cy="${pt.y}" r="${radius}" fill="#0a0a0a"${glowFilter}/>`
        body += `<circle cx="${pt.x}" cy="${pt.y}" r="${radius}" fill="none" stroke="${color}" stroke-width="${strokeWidth}"${glowFilter}/>`
      }
    } else if (state.style === 'characters') {
      const char = getCharacterForIndex(pt.index)
      const escaped = char === '&' ? '&amp;' : char === '<' ? '&lt;' : char === '>' ? '&gt;' : char
      const treatment = getCharacterTreatment(pt.index, state.state)
      const textEl = (fill: string) => `<text x="${pt.x}" y="${pt.y}" font-family="${PATTERN_FONT}" font-size="${charFontSize}" font-weight="300" fill="${fill}" text-anchor="middle" dominant-baseline="central">${escaped}</text>`
      if (treatment === 'plain') {
        body += `<g ${glowFilter}>${textEl(color)}</g>`
      } else if (treatment === 'filledSquare') {
        defs.push(
          `<mask id="char-mask-${i}"><rect x="${pt.x - charSquareS/2}" y="${pt.y - charSquareS/2}" width="${charSquareS}" height="${charSquareS}" fill="white"/>${textEl('black')}</mask>`
        )
        body += `<rect x="${pt.x - charSquareS/2}" y="${pt.y - charSquareS/2}" width="${charSquareS}" height="${charSquareS}" fill="${color}" mask="url(#char-mask-${i})"${glowFilter}/>`
      } else if (treatment === 'strokedSquare') {
        body += `<rect x="${pt.x - charSquareStroked / 2}" y="${pt.y - charSquareStroked / 2}" width="${charSquareStroked}" height="${charSquareStroked}" fill="none" stroke="${color}" stroke-width="${strokeWidth}"${glowFilter}/>`
        body += `<g ${glowFilter}>${textEl(color)}</g>`
      } else if (treatment === 'strokedCircleOutline') {
        body += `<circle cx="${pt.x}" cy="${pt.y}" r="${charCircleR}" fill="none" stroke="${color}" stroke-width="${strokeWidth}"${glowFilter}/>`
        body += `<g ${glowFilter}>${textEl(color)}</g>`
      } else {
        defs.push(
          `<mask id="char-mask-${i}"><circle cx="${pt.x}" cy="${pt.y}" r="${charCircleR}" fill="white"/>${textEl('black')}</mask>`
        )
        body += `<circle cx="${pt.x}" cy="${pt.y}" r="${charCircleR}" fill="#0a0a0a"${glowFilter}/>`
        body += `<circle cx="${pt.x}" cy="${pt.y}" r="${charCircleR}" fill="none" stroke="${color}" stroke-width="${strokeWidth}"${glowFilter}/>`
        body += `<circle cx="${pt.x}" cy="${pt.y}" r="${charCircleR}" fill="${color}" mask="url(#char-mask-${i})"${glowFilter}/>`
      }
    } else {
      const barLen = step * (0.5 + 0.85 * state.state)
      const barThick = radius * (0.52 + 3.1 * state.state)
      const pillRadius = state.state <= 0 ? 0 : (barThick / 2) * state.state
      const half = barLen / 2
      const rot = state.rotation ?? 0
      const waveFront = 0.05 + rot * 1.15
      const waveWidth = 0.2
      const barPhase = pt.x / w
      const waveAmount = Math.max(0, Math.min(1, (waveFront - barPhase) / waveWidth))
      const angleDeg = waveAmount * rot * 360
      const x = -half
      const y = -barThick / 2
      const rectEl =
        pillRadius <= 0
          ? `<rect x="${x}" y="${y}" width="${barLen}" height="${barThick}" fill="${color}" rx="0" ry="0"${glowFilter}/>`
          : `<rect x="${x}" y="${y}" width="${barLen}" height="${barThick}" fill="${color}" rx="${pillRadius}" ry="${pillRadius}"${glowFilter}/>`
      body += `<g transform="translate(${pt.x},${pt.y}) rotate(${angleDeg})">${rectEl}</g>`
    }
  }

  if (state.blur > 0) {
    defs.push(
      `<filter id="blur"><feGaussianBlur stdDeviation="${state.blur * 2}" in="SourceGraphic"/></filter>`
    )
  }
  const contentGroup = state.blur > 0 ? `<g filter="url(#blur)">${body}</g>` : body
  const defsSection =
    defs.length > 0 ? `  <defs>\n    ${defs.join('\n    ')}\n  </defs>\n  ` : ''

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
${defsSection}  <rect width="100%" height="100%" fill="#0a0a0a"/>
  ${contentGroup}
</svg>`

  const blob = new Blob([svg], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'stratum-pattern.svg'
  a.click()
  URL.revokeObjectURL(url)
}
