import { useState, useRef, useEffect } from 'react'
import type { PatternState, PatternStyle, AspectRatio } from '../hooks/usePatternState'
import { ExportButtons } from './ExportButtons'

interface ControlsProps {
  state: PatternState
  onUpdate: <K extends keyof PatternState>(key: K, value: PatternState[K]) => void
  onExportSVG: () => void
  onExportPNG: () => void
}

const STYLES: { value: PatternStyle; label: string }[] = [
  { value: 'dots', label: 'Dots' },
  { value: 'characters', label: 'Characters' },
  { value: 'bars', label: 'Bars' },
  { value: 'hex', label: 'Hex' },
]

const ASPECT_RATIOS: { value: AspectRatio; label: string }[] = [
  { value: '16:9', label: '16:9' },
  { value: '1:1', label: '1:1' },
  { value: '9:16', label: '9:16' },
]

const SLIDERS: { key: keyof PatternState; label: string }[] = [
  { key: 'state', label: 'State' },
  { key: 'structure', label: 'Structure' },
  { key: 'scale', label: 'Scale' },
  { key: 'connections', label: 'Connections' },
  { key: 'density', label: 'Density' },
  { key: 'perspective', label: 'Perspective' },
  { key: 'iridescence', label: 'Iridescence' },
  { key: 'color', label: 'Color' },
  { key: 'glow', label: 'Glow' },
  { key: 'blur', label: 'Blur' },
]

export function Controls({ state, onUpdate, onExportSVG, onExportPNG }: ControlsProps) {
  const [styleOpen, setStyleOpen] = useState(false)
  const [ratioOpen, setRatioOpen] = useState(false)
  const styleRef = useRef<HTMLDivElement>(null)
  const ratioRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (styleRef.current && !styleRef.current.contains(target)) setStyleOpen(false)
      if (ratioRef.current && !ratioRef.current.contains(target)) setRatioOpen(false)
    }
    if (styleOpen || ratioOpen) {
      document.addEventListener('mousedown', onOutside)
      return () => document.removeEventListener('mousedown', onOutside)
    }
  }, [styleOpen, ratioOpen])

  return (
    <aside className="controls-panel flex w-72 shrink-0 flex-col gap-4 overflow-y-auto bg-neutral-950 p-4">
      <div className="top-dropdowns">
        <div ref={styleRef} className="style-dropdown">
          <label id="style-label" className="section-label">Style</label>
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={styleOpen}
            aria-labelledby="style-label"
            aria-label="Style"
            onClick={() => setStyleOpen((o) => !o)}
            className="style-trigger"
          >
            <span className="style-trigger-value">{STYLES.find((s) => s.value === state.style)?.label ?? state.style}</span>
            <span className="style-trigger-icon" aria-hidden>
              <svg width="12" height="8" viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {styleOpen ? <path d="M2 6 L6 2 L10 6" /> : <path d="M2 2 L6 6 L10 2" />}
              </svg>
            </span>
          </button>
          {styleOpen && (
            <ul role="listbox" aria-labelledby="style-label" className="style-listbox">
              {STYLES.map(({ value, label }) => (
                <li key={value} role="option" aria-selected={state.style === value}>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdate('style', value)
                      if (value === 'hex') {
                        onUpdate('recursion', 0)
                        onUpdate('hexRotation', 0)
                      }
                      setStyleOpen(false)
                    }}
                    className={state.style === value ? 'style-option style-option-selected' : 'style-option'}
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div ref={ratioRef} className="style-dropdown">
          <label id="ratio-label" className="section-label">Aspect ratio</label>
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={ratioOpen}
            aria-labelledby="ratio-label"
            aria-label="Aspect ratio"
            onClick={() => setRatioOpen((o) => !o)}
            className="style-trigger"
          >
            <span className="style-trigger-value">{state.aspectRatio}</span>
            <span className="style-trigger-icon" aria-hidden>
              <svg width="12" height="8" viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {ratioOpen ? <path d="M2 6 L6 2 L10 6" /> : <path d="M2 2 L6 6 L10 2" />}
              </svg>
            </span>
          </button>
          {ratioOpen && (
            <ul role="listbox" aria-labelledby="ratio-label" className="style-listbox">
              {ASPECT_RATIOS.map(({ value, label }) => (
                <li key={value} role="option" aria-selected={state.aspectRatio === value}>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdate('aspectRatio', value)
                      setRatioOpen(false)
                    }}
                    className={state.aspectRatio === value ? 'style-option style-option-selected' : 'style-option'}
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="sliders-block">
        {SLIDERS.filter((s) => s.key !== 'aspectRatio').map(({ key, label }) => {
          if (state.style === 'hex' && key === 'perspective') return null
          if (state.style === 'characters' && key === 'connections') return null
          const isBarsAndConnections = state.style === 'bars' && key === 'connections'
          const isHexAndConnections = state.style === 'hex' && key === 'connections'
          const isHexAndState = state.style === 'hex' && key === 'state'
          const sliderKey = isBarsAndConnections ? 'rotation' : isHexAndConnections ? 'hexRotation' : isHexAndState ? 'recursion' : key
          const sliderLabel = isBarsAndConnections || isHexAndConnections ? 'Rotation' : isHexAndState ? 'Recursion' : label
          const value = state[sliderKey] as number
          return (
            <div key={key} className="slider-row">
              <label htmlFor={sliderKey} className="slider-label" id={`${sliderKey}-label`}>
                {sliderLabel}
              </label>
              <input
                id={sliderKey}
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={value}
                onChange={(e) => onUpdate(sliderKey as keyof PatternState, parseFloat(e.target.value))}
                aria-valuemin={0}
                aria-valuemax={1}
                aria-valuenow={value}
                aria-label={sliderLabel}
                className="w-full h-1.5 rounded-full appearance-none bg-neutral-800 accent-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-500 focus:ring-offset-2 focus:ring-offset-neutral-950 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-neutral-400 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:shadow [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-neutral-400 [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:shadow"
              />
            </div>
          )
        })}
      </div>

      <ExportButtons onExportSVG={onExportSVG} onExportPNG={onExportPNG} />
    </aside>
  )
}
