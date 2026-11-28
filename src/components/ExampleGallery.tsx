import { useEffect } from 'react'
import { DIAGRAM_LABELS } from '../lib/mermaid'
import { EXAMPLE_CATEGORIES, EXAMPLES, type Example } from '../lib/examples'

interface ExampleGalleryProps {
  open: boolean
  currentCode: string
  onSelect: (example: Example) => void
  onClose: () => void
}

export function ExampleGallery({ open, currentCode, onSelect, onClose }: ExampleGalleryProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="gallery" role="dialog" aria-modal="true" aria-label="Example gallery">
        <header className="gallery-head">
          <div>
            <p className="eyebrow">Examples</p>
            <h2>Start from a working diagram</h2>
          </div>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="gallery-body">
          {EXAMPLE_CATEGORIES.map((category) => {
            const examples = EXAMPLES.filter((example) => example.category === category)
            if (examples.length === 0) return null
            return (
              <section key={category}>
                <h3 className="gallery-group">{category}</h3>
                <div className="gallery-grid">
                  {examples.map((example) => (
                    <button
                      type="button"
                      key={example.id}
                      className={`card${example.code === currentCode ? ' is-current' : ''}`}
                      onClick={() => onSelect(example)}
                    >
                      <span className="card-type">{DIAGRAM_LABELS[example.type]}</span>
                      <span className="card-title">{example.title}</span>
                      <span className="card-desc">{example.description}</span>
                    </button>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
