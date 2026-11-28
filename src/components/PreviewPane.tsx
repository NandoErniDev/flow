import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { svgSize } from '../lib/export'
import type { DiagramError } from '../lib/mermaid'

const MIN_SCALE = 0.1
const MAX_SCALE = 5

interface PreviewPaneProps {
  svg: string
  error: DiagramError | null
  pending: boolean
  fullscreen?: boolean
  onExitFullscreen?: () => void
}

interface View {
  scale: number
  x: number
  y: number
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

export function PreviewPane({
  svg,
  error,
  pending,
  fullscreen = false,
  onExitFullscreen,
}: PreviewPaneProps) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const panRef = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null)
  const userAdjusted = useRef(false)
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 })

  const size = useMemo(() => svgSize(svg), [svg])

  const fit = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !size) return
    const pad = 48
    const availableWidth = Math.max(canvas.clientWidth - pad * 2, 80)
    const availableHeight = Math.max(canvas.clientHeight - pad * 2, 80)
    const scale = clamp(
      Math.min(availableWidth / size.width, availableHeight / size.height, 1.6),
      MIN_SCALE,
      MAX_SCALE,
    )
    setView({
      scale,
      x: (canvas.clientWidth - size.width * scale) / 2,
      y: (canvas.clientHeight - size.height * scale) / 2,
    })
    userAdjusted.current = false
  }, [size])

  // Fit whenever a new diagram arrives.
  useEffect(() => {
    if (!svg) return
    const frame = requestAnimationFrame(fit)
    return () => cancelAnimationFrame(frame)
  }, [svg, fit])

  // Keep the diagram framed while the panel is resized, unless the user has zoomed.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (!userAdjusted.current) fit()
    })
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [fit])

  // Give the injected SVG its intrinsic size so pan/zoom maths stay predictable.
  useEffect(() => {
    const element = stageRef.current?.querySelector('svg')
    if (!element || !size) return
    element.setAttribute('width', String(size.width))
    element.setAttribute('height', String(size.height))
    element.style.maxWidth = 'none'
  }, [svg, size])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (event: WheelEvent) => {
      if (!svg) return
      event.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const pointerX = event.clientX - rect.left
      const pointerY = event.clientY - rect.top
      const factor = Math.exp(-event.deltaY * 0.0015)
      setView((current) => {
        const scale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE)
        const ratio = scale / current.scale
        return {
          scale,
          x: pointerX - (pointerX - current.x) * ratio,
          y: pointerY - (pointerY - current.y) * ratio,
        }
      })
      userAdjusted.current = true
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [svg])

  const zoomBy = (factor: number) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const centerX = canvas.clientWidth / 2
    const centerY = canvas.clientHeight / 2
    setView((current) => {
      const scale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE)
      const ratio = scale / current.scale
      return {
        scale,
        x: centerX - (centerX - current.x) * ratio,
        y: centerY - (centerY - current.y) * ratio,
      }
    })
    userAdjusted.current = true
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !svg) return
    event.currentTarget.setPointerCapture(event.pointerId)
    panRef.current = { x: event.clientX, y: event.clientY, vx: view.x, vy: view.y }
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const pan = panRef.current
    if (!pan) return
    const dx = event.clientX - pan.x
    const dy = event.clientY - pan.y
    setView((current) => ({ ...current, x: pan.vx + dx, y: pan.vy + dy }))
    userAdjusted.current = true
  }

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    panRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return (
    <>
      <header className="pane-head">
        <div className="pane-head-left">
          <span className="eyebrow">Preview</span>
          <span className="status" aria-live="polite">
            <span
              className={`status-dot${pending ? ' is-pending' : error ? ' is-error' : ''}`}
              aria-hidden="true"
            />
            {pending ? 'Rendering' : error ? 'Has error' : 'Up to date'}
          </span>
        </div>
        <div className="zoom-controls">
          <button
            type="button"
            className="zoom-btn"
            onClick={() => zoomBy(1 / 1.25)}
            aria-label="Zoom out"
            title="Zoom out"
          >
            −
          </button>
          <span className="zoom-value">{Math.round(view.scale * 100)}%</span>
          <button
            type="button"
            className="zoom-btn"
            onClick={() => zoomBy(1.25)}
            aria-label="Zoom in"
            title="Zoom in"
          >
            +
          </button>
          <button type="button" className="zoom-fit" onClick={fit} title="Fit diagram">
            Fit
          </button>
          {fullscreen && (
            <button type="button" className="btn btn-small" onClick={onExitFullscreen}>
              Close
            </button>
          )}
        </div>
      </header>

      <div className="preview-body">
        <div
          ref={canvasRef}
          className={`canvas${error ? ' is-stale' : ''}${svg ? '' : ' is-empty'}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={fit}
        >
          {svg ? (
            <div
              ref={stageRef}
              className="stage"
              style={{
                transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
              }}
              // Mermaid renders with securityLevel "strict"; no user JavaScript is executed.
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : (
            <div className="canvas-placeholder">
              <strong>{error ? 'Diagram could not be drawn' : 'Nothing to preview yet'}</strong>
              <span>
                {error
                  ? 'Fix the highlighted line in the editor and the preview returns.'
                  : 'Write Mermaid on the left — your diagram appears here instantly.'}
              </span>
            </div>
          )}
          {svg && <p className="canvas-hint">Scroll to zoom · Drag to pan · Double-click to fit</p>}
        </div>
      </div>
    </>
  )
}
