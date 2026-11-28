import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CodeEditor, type CodeEditorHandle } from './components/CodeEditor'
import { PreviewPane } from './components/PreviewPane'
import { ExampleGallery } from './components/ExampleGallery'
import { EXAMPLES, type Example } from './lib/examples'
import {
  DIAGRAM_LABELS,
  detectDiagramType,
  renderDiagram,
  type DiagramError,
  type Theme,
} from './lib/mermaid'
import { buildFileName, downloadBlob, prepareSvgForExport, svgToPngBlob } from './lib/export'

const CODE_KEY = 'flow.code'
const THEME_KEY = 'flow.theme'
const SPLIT_KEY = 'flow.split'

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* storage can be unavailable in private mode — the editor keeps working */
  }
}

function initialTheme(): Theme {
  const stored = readStored(THEME_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function initialSplit(): number {
  const stored = Number(readStored(SPLIT_KEY))
  return Number.isFinite(stored) && stored >= 26 && stored <= 74 ? stored : 46
}

function IconCopy() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="5.6" y="5.6" width="7.6" height="7.6" rx="1.6" />
      <path d="M10.4 5.6V3.7A1.7 1.7 0 0 0 8.7 2H3.7A1.7 1.7 0 0 0 2 3.7v5a1.7 1.7 0 0 0 1.7 1.7h1.9" />
    </svg>
  )
}

function IconDownload() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <path d="M8 2.5v7.2M5.2 7l2.8 2.8L10.8 7M2.8 12.4v.6a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1v-.6" />
    </svg>
  )
}

function IconGrid() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="2.2" y="2.2" width="4.8" height="4.8" rx="1.1" />
      <rect x="9" y="2.2" width="4.8" height="4.8" rx="1.1" />
      <rect x="2.2" y="9" width="4.8" height="4.8" rx="1.1" />
      <rect x="9" y="9" width="4.8" height="4.8" rx="1.1" />
    </svg>
  )
}

function IconExpand() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <path d="M6 2.5H2.5V6M10 2.5h3.5V6M6 13.5H2.5V10M10 13.5h3.5V10" />
    </svg>
  )
}

function IconSun() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <circle cx="8" cy="8" r="3.1" />
      <path d="M8 1.4v1.7M8 12.9v1.7M1.4 8h1.7M12.9 8h1.7M3.3 3.3l1.2 1.2M11.5 11.5l1.2 1.2M12.7 3.3l-1.2 1.2M4.5 11.5l-1.2 1.2" />
    </svg>
  )
}

function IconMoon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <path d="M13.4 9.6A5.8 5.8 0 0 1 6.4 2.6a5.7 5.7 0 1 0 7 7Z" />
    </svg>
  )
}

export default function App() {
  const [code, setCode] = useState<string>(() => readStored(CODE_KEY) ?? EXAMPLES[0].code)
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const [svg, setSvg] = useState('')
  const [error, setError] = useState<DiagramError | null>(null)
  const [pending, setPending] = useState(true)
  const [split, setSplit] = useState<number>(initialSplit)
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [toast, setToast] = useState('')
  const [renderNonce, setRenderNonce] = useState(0)

  const editorRef = useRef<CodeEditorHandle>(null)
  const workbenchRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const renderSeq = useRef(0)
  const toastTimer = useRef<number>()

  const type = useMemo(() => detectDiagramType(code), [code])
  const isEmpty = code.trim().length === 0

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    writeStored(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    const timer = window.setTimeout(() => writeStored(CODE_KEY, code), 400)
    return () => window.clearTimeout(timer)
  }, [code])

  useEffect(() => {
    writeStored(SPLIT_KEY, String(Math.round(split)))
  }, [split])

  // Debounced rendering; stale results are discarded so typing never flashes.
  useEffect(() => {
    if (isEmpty) {
      renderSeq.current += 1
      setSvg('')
      setError(null)
      setPending(false)
      return
    }

    const seq = ++renderSeq.current
    setPending(true)
    const timer = window.setTimeout(() => {
      void renderDiagram(code, theme).then((result) => {
        if (seq !== renderSeq.current) return
        if (result.ok) {
          setSvg(result.svg)
          setError(null)
        } else {
          setError(result.error)
        }
        setPending(false)
      })
    }, 240)

    return () => window.clearTimeout(timer)
  }, [code, theme, renderNonce, isEmpty])

  const notify = useCallback((message: string) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2200)
  }, [])

  const copySource = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code)
      notify('Mermaid source copied')
    } catch {
      const area = document.createElement('textarea')
      area.value = code
      area.setAttribute('readonly', '')
      area.style.cssText = 'position:fixed;left:-9999px;opacity:0'
      document.body.appendChild(area)
      area.select()
      const copied = document.execCommand('copy')
      area.remove()
      notify(copied ? 'Mermaid source copied' : 'Copy failed — select the code instead')
    }
  }, [code, notify])

  const download = useCallback(
    async (format: 'svg' | 'png') => {
      if (!svg) {
        notify('Nothing to export yet')
        return
      }
      try {
        const prepared = prepareSvgForExport(svg, theme)
        const name = buildFileName(type, format)
        if (format === 'svg') {
          downloadBlob(new Blob([prepared], { type: 'image/svg+xml;charset=utf-8' }), name)
        } else {
          const blob = await svgToPngBlob(prepared, 2)
          downloadBlob(blob, name)
        }
        notify(`${format.toUpperCase()} downloaded`)
      } catch (downloadError) {
        notify(
          `Export failed: ${downloadError instanceof Error ? downloadError.message : 'unknown error'}`,
        )
      }
    },
    [svg, theme, type, notify],
  )

  const forceRender = useCallback(() => setRenderNonce((value) => value + 1), [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey
      if (event.key === 'Escape') {
        if (galleryOpen) {
          event.preventDefault()
          setGalleryOpen(false)
        } else if (fullscreen) {
          event.preventDefault()
          setFullscreen(false)
        }
        return
      }
      if (!mod) return
      const key = event.key.toLowerCase()
      if (event.key === 'Enter') {
        event.preventDefault()
        forceRender()
      } else if (key === 'c' && event.shiftKey) {
        event.preventDefault()
        void copySource()
      } else if (key === 's') {
        event.preventDefault()
        void download(event.shiftKey ? 'png' : 'svg')
      } else if (key === 'f' && event.shiftKey) {
        event.preventDefault()
        setFullscreen((value) => !value)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [galleryOpen, fullscreen, copySource, download, forceRender])

  const selectExample = (example: Example) => {
    setCode(example.code)
    setGalleryOpen(false)
    window.setTimeout(() => editorRef.current?.focus(), 0)
  }

  const handleSplitterDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    dragging.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    document.body.classList.add('is-resizing')
  }

  const handleSplitterMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current || !workbenchRef.current) return
    const rect = workbenchRef.current.getBoundingClientRect()
    const percent = ((event.clientX - rect.left) / rect.width) * 100
    setSplit(Math.min(74, Math.max(26, percent)))
  }

  const handleSplitterUp = (event: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    document.body.classList.remove('is-resizing')
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M5 7h14M5 12h9M5 17h6" />
            </svg>
          </span>
          <span className="brand-name">FLOW</span>
          <span className="brand-host">flow.naerdev.ch</span>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn"
            onClick={() => setGalleryOpen(true)}
            title="Browse examples"
          >
            <IconGrid />
            <span className="btn-label">Examples</span>
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <IconSun /> : <IconMoon />}
          </button>
          <span className="divider" aria-hidden="true" />
          <button
            type="button"
            className="btn"
            onClick={() => void copySource()}
            title="Copy Mermaid source (Ctrl/Cmd + Shift + C)"
          >
            <IconCopy />
            <span className="btn-label">Copy</span>
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => void download('svg')}
            title="Download SVG (Ctrl/Cmd + S)"
          >
            <IconDownload />
            <span className="btn-label">SVG</span>
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => void download('png')}
            title="Download PNG (Ctrl/Cmd + Shift + S)"
          >
            <IconDownload />
            <span className="btn-label">PNG</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setFullscreen(true)}
            title="Fullscreen preview (Ctrl/Cmd + Shift + F)"
          >
            <IconExpand />
            <span className="btn-label">Fullscreen</span>
          </button>
        </div>
      </header>

      <main className="workbench" ref={workbenchRef}>
        <section
          className="pane editor-pane"
          style={{ flex: `0 0 ${split}%` }}
          aria-label="Mermaid editor"
        >
          <header className="pane-head">
            <div className="pane-head-left">
              <span className="eyebrow">Mermaid</span>
              <span className="chip">{DIAGRAM_LABELS[type]}</span>
            </div>
            <span className="kbd-hint" aria-hidden="true">
              <kbd>Ctrl</kbd>
              <kbd>↵</kbd>
              render
            </span>
          </header>

          <CodeEditor
            ref={editorRef}
            value={code}
            onChange={setCode}
            errorLine={error?.line ?? null}
            theme={theme}
          />

          {error && (
            <div className="error-panel" role="alert">
              <div className="error-head">
                <button
                  type="button"
                  className="error-line-btn"
                  onClick={() => editorRef.current?.focusLine(error.line)}
                  title="Jump to this line"
                >
                  Line {error.line}
                </button>
                <span className="error-title">{error.title}</span>
              </div>
              <p className="error-detail">{error.detail}</p>
            </div>
          )}
        </section>

        <div
          className="splitter"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize editor and preview"
          aria-valuenow={Math.round(split)}
          aria-valuemin={26}
          aria-valuemax={74}
          tabIndex={0}
          onPointerDown={handleSplitterDown}
          onPointerMove={handleSplitterMove}
          onPointerUp={handleSplitterUp}
          onPointerCancel={handleSplitterUp}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') {
              event.preventDefault()
              setSplit((value) => Math.max(26, value - 2))
            } else if (event.key === 'ArrowRight') {
              event.preventDefault()
              setSplit((value) => Math.min(74, value + 2))
            }
          }}
        />

        <section className="pane preview-pane" aria-label="Diagram preview">
          <PreviewPane svg={svg} error={error} pending={pending} />
        </section>
      </main>

      {fullscreen && (
        <div className="fullscreen" role="dialog" aria-modal="true" aria-label="Fullscreen preview">
          <PreviewPane
            svg={svg}
            error={error}
            pending={pending}
            fullscreen
            onExitFullscreen={() => setFullscreen(false)}
          />
        </div>
      )}

      <ExampleGallery
        open={galleryOpen}
        currentCode={code}
        onSelect={selectExample}
        onClose={() => setGalleryOpen(false)}
      />

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
