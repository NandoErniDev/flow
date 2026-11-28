import { describe, expect, it } from 'vitest'
import { buildFileName, prepareSvgForExport, svgSize } from './export'

const SAMPLE =
  '<svg id="flow" width="100%" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320.5 140.25" style="max-width: 320px;"><g><rect width="320" height="140" fill="#eee"/><text x="10" y="20">Hello</text></g></svg>'

describe('svgSize', () => {
  it('reads the viewBox', () => {
    expect(svgSize(SAMPLE)).toEqual({ width: 320.5, height: 140.25 })
  })

  it('falls back to width and height attributes', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"></svg>'
    expect(svgSize(svg)).toEqual({ width: 640, height: 480 })
  })

  it('returns null without usable dimensions', () => {
    expect(svgSize('')).toBeNull()
    expect(svgSize('<svg xmlns="http://www.w3.org/2000/svg"></svg>')).toBeNull()
  })
})

describe('prepareSvgForExport', () => {
  it('adds an XML declaration and explicit dimensions', () => {
    const output = prepareSvgForExport(SAMPLE, 'light')
    expect(output.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(output).toContain('width="321"')
    expect(output).toContain('height="141"')
    expect(output).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(output).not.toContain('max-width: 320px')
  })

  it('inlines the theme background so transparent PNGs stay readable', () => {
    const light = prepareSvgForExport(SAMPLE, 'light')
    const dark = prepareSvgForExport(SAMPLE, 'dark')
    expect(light).toContain('fill="#fbfbfa"')
    expect(dark).toContain('fill="#0d0d0e"')
    expect(light).toContain('font-family')
  })

  it('rejects malformed input instead of exporting a broken file', () => {
    expect(() => prepareSvgForExport('<svg', 'light')).toThrow()
    expect(() => prepareSvgForExport('<html><body>nope</body></html>', 'light')).toThrow()
  })
})

describe('buildFileName', () => {
  it('builds a readable, timestamped file name', () => {
    const date = new Date(2026, 10, 28, 9, 5)
    expect(buildFileName('flowchart', 'svg', date)).toBe('flow-flowchart-20261128-0905.svg')
    expect(buildFileName('er', 'png', date)).toBe('flow-er-20261128-0905.png')
  })

  it('sanitises unusual type names', () => {
    expect(buildFileName('Entity relationship!', 'svg', new Date(2026, 0, 2, 3, 4))).toBe(
      'flow-entity-relationship-20260102-0304.svg',
    )
    expect(buildFileName('***', 'png', new Date(2026, 0, 2, 3, 4))).toBe(
      'flow-diagram-20260102-0304.png',
    )
  })
})
