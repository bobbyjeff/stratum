import { useRef, useEffect } from 'react'
import type { PatternState } from '../hooks/usePatternState'
import { getGridPoints } from '../lib/grid'
import { renderPattern } from '../lib/render'

interface PreviewProps {
  state: PatternState
}

export function Preview({ state }: PreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const w =
      state.aspectRatio === '9:16' ? 450 : 800
    const h =
      state.aspectRatio === '16:9' ? 450 : state.aspectRatio === '9:16' ? 800 : 800

    const dpr = Math.min(window.devicePixelRatio ?? 1, 2)
    const perspective = Math.max(0, Math.min(1, state.perspective ?? 0))
    const resolutionScale = perspective > 0 ? 2 : 1
    const effectiveDpr = dpr * resolutionScale

    canvas.width = w * effectiveDpr
    canvas.height = h * effectiveDpr

    const points = getGridPoints(state, w, h)
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.scale(effectiveDpr, effectiveDpr)
      renderPattern(ctx, state, points, w, h)
    }
  }, [state])

  const aspectClass =
    state.aspectRatio === '16:9'
      ? 'aspect-video'
      : state.aspectRatio === '9:16'
        ? 'aspect-[9/16]'
        : 'aspect-square'

  const perspective = Math.max(0, Math.min(1, state.perspective ?? 0))
  const tiltDeg = perspective * 62
  const perspectivePx = 1600 - perspective * 700
  const perspectiveStyle =
    perspective > 0
      ? {
          transform: `perspective(${perspectivePx}px) rotateX(${tiltDeg}deg)`,
          transformOrigin: '50% 0%',
          transformStyle: 'preserve-3d' as const,
        }
      : undefined

  return (
    <div
      className={`flex w-full max-w-full ${aspectClass} max-h-[calc(100vh-2rem)] min-h-0 items-center justify-center overflow-hidden`}
    >
      <div style={perspectiveStyle} className="flex h-full w-full items-center justify-center">
        <canvas
          ref={canvasRef}
          className="h-full max-h-full w-full max-w-full object-contain rounded-lg bg-neutral-950"
          style={{ imageRendering: 'auto' }}
        />
      </div>
    </div>
  )
}
