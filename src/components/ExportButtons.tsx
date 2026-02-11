interface ExportButtonsProps {
  onExportSVG: () => void
  onExportPNG: (scale: number) => void
}

const exportBtnClass =
  'whitespace-nowrap rounded-lg bg-neutral-700 px-3 py-2 text-sm font-medium text-neutral-200 transition-colors hover:bg-neutral-600 focus:outline-none focus:ring-2 focus:ring-neutral-500 focus:ring-offset-2 focus:ring-offset-neutral-950'

export function ExportButtons({ onExportSVG, onExportPNG }: ExportButtonsProps) {
  return (
    <div className="export-buttons-section">
      <div className="export-buttons flex flex-row flex-nowrap gap-2">
        <button type="button" onClick={onExportSVG} aria-label="Export as SVG" className={exportBtnClass}>
          SVG
        </button>
        <button type="button" onClick={() => onExportPNG(2)} aria-label="Export as PNG at 2x resolution" className={exportBtnClass}>
          PNG ×2
        </button>
        <button type="button" onClick={() => onExportPNG(4)} aria-label="Export as PNG at 4x resolution" className={exportBtnClass}>
          PNG ×4
        </button>
      </div>
    </div>
  )
}
