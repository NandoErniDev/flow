import { FONT_FAMILY, type Theme } from './mermaid'

export interface SvgSize {
  width: number
  height: number
}

const BACKGROUND: Record<Theme, string> = {
  light: '#fbfbfa',
  dark: '#0d0d0e',
}

/** Read the intrinsic size from an SVG string (viewBox first, then width/height). */
export function svgSize(svg: string): SvgSize | null {
  if (!svg) return null

  const viewBox = svg.match(/viewBox\s*=\s*"([^"]+)"/)
  if (viewBox) {
    const parts = viewBox[1]
      .trim()
      .split(/[\s,]+/)
      .map(Number)
    if (
      parts.length === 4 &&
      parts.every((value) => Number.isFinite(value)) &&
      parts[2] > 0 &&
      parts[3] > 0
    ) {
      return { width: parts[2], height: parts[3] }
    }
  }

  const width = svg.match(/\swidth\s*=\s*"([\d.]+)/)
  const height = svg.match(/\sheight\s*=\s*"([\d.]+)/)
  if (width && height) {
    const w = Number(width[1])
    const h = Number(height[1])
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { width: w, height: h }
    }
  }

  return null
}

/**
 * Make a rendered Mermaid SVG standalone and correct for export:
 * explicit dimensions, namespaces, an opaque background and a font fallback.
 */
export function prepareSvgForExport(raw: string, theme: Theme): string {
  const doc = new DOMParser().parseFromString(raw.trim(), 'image/svg+xml')
  if (doc.querySelector('parsererror')) throw new Error('Could not read the rendered SVG')

  const svg = doc.documentElement
  if (svg.nodeName.toLowerCase() !== 'svg') throw new Error('Rendered output is not an SVG')

  const size = svgSize(raw) ?? { width: 800, height: 600 }
  const width = Math.ceil(size.width)
  const height = Math.ceil(size.height)

  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  svg.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink')
  svg.setAttribute('width', String(width))
  svg.setAttribute('height', String(height))
  svg.setAttribute('font-family', FONT_FAMILY)
  svg.setAttribute('style', `background:${BACKGROUND[theme]};font-family:${FONT_FAMILY}`)

  const rect = doc.createElementNS('http://www.w3.org/2000/svg', 'rect')
  rect.setAttribute('x', '0')
  rect.setAttribute('y', '0')
  rect.setAttribute('width', '100%')
  rect.setAttribute('height', '100%')
  rect.setAttribute('fill', BACKGROUND[theme])
  svg.insertBefore(rect, svg.firstChild)

  const xml = new XMLSerializer().serializeToString(svg)
  return `<?xml version="1.0" encoding="UTF-8"?>\n${xml}\n`
}

/** Rasterise the prepared SVG with the browser's own canvas, so PNG matches the preview. */
export async function svgToPngBlob(svg: string, scale = 2): Promise<Blob> {
  const size = svgSize(svg)
  if (!size) throw new Error('SVG has no dimensions')

  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  const image = new Image()
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('The browser could not rasterise this SVG'))
    image.src = url
  })

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(size.width * scale))
  canvas.height = Math.max(1, Math.round(size.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable in this browser')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))),
      'image/png',
    )
  })
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function buildFileName(type: string, ext: 'svg' | 'png', date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(
    date.getHours(),
  )}${pad(date.getMinutes())}`
  const slug =
    type
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'diagram'
  return `flow-${slug}-${stamp}.${ext}`
}
