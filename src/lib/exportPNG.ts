import type { PatternState } from '../hooks/usePatternState'
import { getGridPoints } from './grid'
import { renderPattern } from './render'

function getDimensions(state: PatternState): { w: number; h: number } {
  const w = state.aspectRatio === '9:16' ? 450 : 800
  const h = state.aspectRatio === '16:9' ? 450 : state.aspectRatio === '9:16' ? 800 : 800
  return { w, h }
}

export function exportPNG(state: PatternState, scale: number = 2): void {
  const { w, h } = getDimensions(state)
  const outW = w * scale
  const outH = h * scale
  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const points = getGridPoints(state, outW, outH)
  renderPattern(ctx, state, points, outW, outH)

  canvas.toBlob(
    (blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'stratum-pattern.png'
      a.click()
      URL.revokeObjectURL(url)
    },
    'image/png',
    1
  )
}
