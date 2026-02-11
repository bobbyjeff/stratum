import type { PatternState } from '../hooks/usePatternState'
import type { Point } from './grid'
import { getNeighbors, getCharacterForIndex, getFilledDotIndices, isConnectionShown, getCharacterTreatment, getStep } from './grid'
import { getHexagons, getHexVertices, hexVertices } from './hex'
import { applyPalette } from './palette'

const PATTERN_FONT = '"IBM Plex Mono", monospace'
const CHAR_SHAPE_PADDING = 4

/** Dots stay smaller than characters so they don't look like O */
function getRadius(scale: number): number {
  return 2.8 + scale * 1.9
}

function getFontSize(scale: number): number {
  return 7 + scale * 7
}

/** Iridescence slider: smooth ramp 0→1, no dead zone, then gradual ramp so initial move isn’t drastic. */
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

export function renderPattern(
  ctx: CanvasRenderingContext2D,
  state: PatternState,
  points: Point[],
  width: number,
  height: number
): void {
  ctx.fillStyle = '#0a0a0a'
  ctx.fillRect(0, 0, width, height)

  if (state.style === 'hex') {
    renderHexStyle(ctx, state, width, height)
    if (state.blur > 0) applyBlur(ctx, state, width, height)
    return
  }

  const radius = getRadius(state.scale)
  const fontSize = getFontSize(state.scale)
  const step = getStep(state.density, width, height, state.scale)
  const n = points.length
  const filledDots = getFilledDotIndices(state.state, n)
  const dotFilled = (i: number) => filledDots.has(i)

  ctx.font = `${fontSize}px ${PATTERN_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const glowAmount = state.glow * 12
  const strokeWidth = 0.35 + state.scale * 0.35

  const easedIridescence = easeIridescence(state.iridescence)
  const hasDepth = points.some((p) => p.depth !== undefined)
  const depthRange =
    hasDepth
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

  if (state.connections > 0 && state.style !== 'bars' && state.style !== 'characters') {
    ctx.lineWidth = 0.5 + state.scale * 0.5
    for (let i = 0; i < points.length; i++) {
      const neighbors = getNeighbors(i, points, width, height, state.density, state.scale)
      const pt = points[i]
      for (const j of neighbors) {
        if (j <= i) continue
        if (!isConnectionShown(i, j, state.connections)) continue
        const other = points[j]
        const mid = { x: (pt.x + other.x) / 2, y: (pt.y + other.y) / 2 }
        const lineColor = getIridescenceColor(mid, i, points.length, width, height, easedIridescence, 1)
        ctx.strokeStyle = applyPalette(lineColor, i * 31 + j, state.color ?? 0)
        ctx.beginPath()
        ctx.moveTo(pt.x, pt.y)
        ctx.lineTo(other.x, other.y)
        ctx.stroke()
      }
    }
  }

  const drawOrder = hasDepth
    ? [...points].sort((a, b) => (b.depth ?? 0) - (a.depth ?? 0))
    : points

  for (const pt of drawOrder) {
    const i = pt.index
    const dim = pt.depth !== undefined ? depthDim(pt.depth) : 1
    const baseColor = getIridescenceColor(
      pt,
      i,
      n,
      width,
      height,
      easedIridescence,
      dim
    )
    const color = applyPalette(baseColor, i, state.color ?? 0)

    if (glowAmount > 0) {
      ctx.shadowBlur = glowAmount
      ctx.shadowColor = color
    }

    if (state.style === 'dots') {
      if (dotFilled(pt.index)) {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.fillStyle = '#0a0a0a'
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = color
        ctx.lineWidth = strokeWidth
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2)
        ctx.stroke()
      }
    } else if (state.style === 'characters') {
      const char = getCharacterForIndex(pt.index)
      const treatment = getCharacterTreatment(pt.index, state.state)
      const minHalf = fontSize / 2 + CHAR_SHAPE_PADDING
      const charCircleR = Math.max(minHalf, Math.max(radius * 0.55, fontSize * 0.5) + 0.5)
      const charSquareHalf = Math.max(minHalf, charCircleR * 0.7)
      ctx.font = `300 ${fontSize}px ${PATTERN_FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      if (treatment === 'plain') {
        ctx.fillStyle = color
        ctx.fillText(char, pt.x, pt.y)
      } else if (treatment === 'filledSquare') {
        const s = charSquareHalf * 2
        ctx.fillStyle = color
        ctx.fillRect(pt.x - s / 2, pt.y - s / 2, s, s)
        ctx.globalCompositeOperation = 'destination-out'
        ctx.fillStyle = '#000'
        ctx.fillText(char, pt.x, pt.y)
        ctx.globalCompositeOperation = 'source-over'
      } else if (treatment === 'strokedSquare') {
        const s = charSquareHalf * 2
        ctx.strokeStyle = color
        ctx.lineWidth = strokeWidth
        ctx.strokeRect(pt.x - s / 2, pt.y - s / 2, s, s)
        ctx.fillStyle = color
        ctx.fillText(char, pt.x, pt.y)
      } else if (treatment === 'strokedCircleOutline') {
        ctx.strokeStyle = color
        ctx.lineWidth = strokeWidth
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, charCircleR, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = color
        ctx.fillText(char, pt.x, pt.y)
      } else {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, charCircleR, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalCompositeOperation = 'destination-out'
        ctx.fillStyle = '#000'
        ctx.fillText(char, pt.x, pt.y)
        ctx.globalCompositeOperation = 'source-over'
        ctx.strokeStyle = color
        ctx.lineWidth = strokeWidth
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, charCircleR, 0, Math.PI * 2)
        ctx.stroke()
      }
    } else {
      const barLen = step * (0.5 + 0.85 * state.state)
      const barThick = radius * (0.52 + 3.1 * state.state)
      const pillRadius = state.state <= 0 ? 0 : (barThick / 2) * state.state
      const half = barLen / 2
      const rot = state.rotation ?? 0
      const waveFront = 0.05 + rot * 1.15
      const waveWidth = 0.2
      const barPhase = pt.x / width
      const waveAmount = Math.max(0, Math.min(1, (waveFront - barPhase) / waveWidth))
      const angle = waveAmount * rot * Math.PI * 2
      ctx.save()
      ctx.translate(pt.x, pt.y)
      ctx.rotate(angle)
      ctx.translate(-half, -barThick / 2)
      ctx.fillStyle = color
      ctx.beginPath()
      if (pillRadius <= 0) {
        ctx.rect(0, 0, barLen, barThick)
      } else {
        ctx.roundRect(0, 0, barLen, barThick, pillRadius)
      }
      ctx.fill()
      ctx.restore()
    }

    ctx.shadowBlur = 0
    ctx.shadowColor = 'transparent'
  }

  if (state.blur > 0) applyBlur(ctx, state, width, height)
}

function renderHexStyle(
  ctx: CanvasRenderingContext2D,
  state: PatternState,
  width: number,
  height: number
): void {
  const hexagons = getHexagons(state, width, height)
  const easedIridescence = easeIridescence(state.iridescence)
  const strokeWidth = 0.9
  const glowAmount = state.glow * 48
  const n = hexagons.length

  const globalRotationTurns = state.hexRotation ?? 0
  for (let i = 0; i < hexagons.length; i++) {
    const h = hexagons[i]
    const baseColor = getIridescenceColor(
      { x: h.cx, y: h.cy },
      i,
      n,
      width,
      height,
      easedIridescence,
      1
    )
    const color = applyPalette(baseColor, i + 1000, state.color ?? 0)
    if (glowAmount > 0) {
      ctx.shadowBlur = glowAmount
      ctx.shadowColor = color
    }
    ctx.strokeStyle = color
    ctx.lineWidth = strokeWidth
    ctx.beginPath()
    const verts =
      h.type !== undefined && h.rotationDeg !== undefined
        ? getHexVertices(h.cx, h.cy, h.r, h.type, h.rotationDeg, globalRotationTurns)
        : hexVertices(
            h.cx,
            h.cy,
            h.r,
            ((globalRotationTurns * 360 + (h.rotationOffsetDeg ?? 0)) * Math.PI) / 180
          )
    ctx.moveTo(verts[0].x, verts[0].y)
    for (let v = 1; v < verts.length; v++) ctx.lineTo(verts[v].x, verts[v].y)
    ctx.closePath()
    ctx.stroke()
    ctx.shadowBlur = 0
    ctx.shadowColor = 'transparent'
  }
}

function applyBlur(
  ctx: CanvasRenderingContext2D,
  state: PatternState,
  width: number,
  height: number
): void {
  const pixelW = ctx.canvas.width
  const pixelH = ctx.canvas.height
  const t = Math.max(0, Math.min(1, state.blur))
  const maxBlur = Math.pow(t, 1.5) * 24
  const sharp = document.createElement('canvas')
  sharp.width = pixelW
  sharp.height = pixelH
  const sctx = sharp.getContext('2d')
  if (!sctx) return
  sctx.drawImage(ctx.canvas, 0, 0)
  const blurred = document.createElement('canvas')
  blurred.width = pixelW
  blurred.height = pixelH
  const bctx = blurred.getContext('2d')
  if (!bctx) return
  bctx.filter = `blur(${maxBlur}px)`
  bctx.drawImage(sharp, 0, 0)
  bctx.filter = 'none'
  ctx.clearRect(0, 0, width, height)
  ctx.drawImage(blurred, 0, 0, width, height)
  const sharpStart = 0.35 * (1 - t)
  const overlay = document.createElement('canvas')
  overlay.width = pixelW
  overlay.height = pixelH
  const octx = overlay.getContext('2d')
  if (!octx) return
  octx.drawImage(sharp, 0, 0)
  octx.globalCompositeOperation = 'destination-in'
  const grad = octx.createLinearGradient(0, 0, pixelW, 0)
  grad.addColorStop(0, 'rgba(0,0,0,0)')
  grad.addColorStop(sharpStart, 'rgba(0,0,0,0)')
  grad.addColorStop(1, 'rgba(0,0,0,1)')
  octx.fillStyle = grad
  octx.fillRect(0, 0, pixelW, pixelH)
  ctx.drawImage(overlay, 0, 0, width, height)
}
