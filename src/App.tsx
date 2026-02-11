import { usePatternState } from './hooks/usePatternState'
import { Controls } from './components/Controls'
import { Preview } from './components/Preview'
import { useCallback, useEffect } from 'react'
import { exportSVG } from './lib/exportSVG'
import { exportPNG } from './lib/exportPNG'

function App() {
  const { state, update, randomizeAll, randomizeWithinStyle } = usePatternState()

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const isInput = /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable
      if (isInput) return
      if (e.key === 'r' || e.key === 'R') {
        if (e.shiftKey) {
          e.preventDefault()
          randomizeWithinStyle()
        } else {
          e.preventDefault()
          randomizeAll()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [randomizeAll, randomizeWithinStyle])

  const handleExportSVG = useCallback(() => {
    exportSVG(state)
  }, [state])

  const handleExportPNG = useCallback((scale: number) => {
    exportPNG(state, scale)
  }, [state])

  return (
    <div className="app-layout min-h-screen flex flex-row bg-neutral-950 text-neutral-200">
      <Controls
        state={state}
        onUpdate={update}
        onExportSVG={handleExportSVG}
        onExportPNG={handleExportPNG}
      />
      <main className="preview-main flex min-h-0 flex-1 items-center justify-center p-4 min-w-0">
        <Preview state={state} />
      </main>
    </div>
  )
}

export default App
