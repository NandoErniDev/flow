import mermaid, { type MermaidConfig } from 'mermaid'

export type Theme = 'light' | 'dark'

export type DiagramType =
  | 'flowchart'
  | 'sequence'
  | 'class'
  | 'state'
  | 'er'
  | 'gantt'
  | 'pie'
  | 'git'
  | 'journey'
  | 'mindmap'
  | 'timeline'
  | 'quadrant'
  | 'requirement'
  | 'c4'
  | 'sankey'
  | 'xychart'
  | 'block'
  | 'architecture'
  | 'kanban'
  | 'unknown'

export const DIAGRAM_LABELS: Record<DiagramType, string> = {
  flowchart: 'Flowchart',
  sequence: 'Sequence',
  class: 'Class',
  state: 'State',
  er: 'Entity relationship',
  gantt: 'Gantt',
  pie: 'Pie',
  git: 'Git graph',
  journey: 'Journey',
  mindmap: 'Mindmap',
  timeline: 'Timeline',
  quadrant: 'Quadrant',
  requirement: 'Requirement',
  c4: 'C4',
  sankey: 'Sankey',
  xychart: 'XY chart',
  block: 'Block',
  architecture: 'Architecture',
  kanban: 'Kanban',
  unknown: 'Mermaid',
}

export const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

const PATTERNS: Array<[DiagramType, RegExp]> = [
  ['flowchart', /^(flowchart|graph)\b/],
  ['sequence', /^sequenceDiagram\b/],
  ['class', /^classDiagram(-v2)?\b/],
  ['state', /^stateDiagram(-v2)?\b/],
  ['er', /^erDiagram\b/],
  ['gantt', /^gantt\b/],
  ['pie', /^pie\b/],
  ['git', /^gitGraph\b/],
  ['journey', /^journey\b/],
  ['mindmap', /^mindmap\b/],
  ['timeline', /^timeline\b/],
  ['quadrant', /^quadrantChart\b/],
  ['requirement', /^requirementDiagram\b/],
  ['c4', /^C4(Context|Container|Component|Dynamic|Deployment)\b/],
  ['sankey', /^sankey-beta\b/],
  ['xychart', /^xychart-beta\b/],
  ['block', /^block-beta\b/],
  ['architecture', /^architecture-beta\b/],
  ['kanban', /^kanban\b/],
]

/** The first meaningful statement, skipping blank lines, comments and init directives. */
export function firstStatement(code: string): string {
  for (const raw of code.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    return line
  }
  return ''
}

export function detectDiagramType(code: string): DiagramType {
  const statement = firstStatement(code)
  for (const [type, pattern] of PATTERNS) {
    if (pattern.test(statement)) return type
  }
  return 'unknown'
}

export interface DiagramError {
  line: number
  title: string
  detail: string
}

export type RenderResult =
  | { ok: true; svg: string; type: DiagramType }
  | { ok: false; error: DiagramError }

interface RawMermaidError {
  message?: string
  str?: string
  hash?: { loc?: { first_line?: number }; line?: number }
}

/**
 * Parsers stop at the token that broke the grammar, which is often the blank line after the
 * offending statement. Walk back to the closest line that actually has content.
 */
function snapToContent(code: string, line: number): number {
  const lines = code.split(/\r?\n/)
  if (lines.length === 0) return 1
  let index = Math.min(Math.max(1, line), lines.length)
  while (index > 1 && lines[index - 1].trim() === '') index -= 1
  return index
}

/** Turn whatever Mermaid threw into a stable, displayable error with a 1-based line. */
export function normalizeError(input: unknown, code = ''): DiagramError {
  const raw = (input ?? {}) as RawMermaidError
  const text = String(raw.message ?? raw.str ?? input ?? '').replace(/^Error:\s*/i, '')
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  let line = 1
  const zeroBased = raw.hash?.loc?.first_line
  if (typeof zeroBased === 'number' && Number.isFinite(zeroBased)) {
    line = Math.max(1, zeroBased + 1)
  } else if (typeof raw.hash?.line === 'number' && Number.isFinite(raw.hash.line)) {
    line = Math.max(1, raw.hash.line)
  } else {
    const match = text.match(/on line\s+(\d+)/i) ?? text.match(/line\s+(\d+)/i)
    if (match) line = Math.max(1, Number(match[1]) || 1)
  }

  if (code) line = snapToContent(code, line)

  // Mermaid puts a short summary first, sometimes followed by the detail on the same line.
  const headline = lines[0] ?? 'Could not render this diagram'
  const colon = headline.indexOf(':')
  const inlineDetail = colon > 0 ? headline.slice(colon + 1).trim() : ''
  const title = (inlineDetail ? headline.slice(0, colon) : headline)
    .replace(/:$/, '')
    // Keep the badge and the message in agreement, even when the parser reports a trailing line.
    .replace(/\bon line\s+\d+\b/i, `on line ${line}`)
    .trim()
  const detail =
    [inlineDetail, ...lines.slice(1)].filter(Boolean).join(' ').slice(0, 600) ||
    'Check the Mermaid syntax around this line.'

  return { line, title, detail }
}

function themeVariables(theme: Theme): Record<string, string | boolean> {
  const dark = theme === 'dark'
  const bg = dark ? '#0d0d0e' : '#fbfbfa'
  const fg = dark ? '#f2f2f2' : '#141414'
  const muted = dark ? '#97979b' : '#6b6b6b'
  const line = dark ? '#77777d' : '#8f8f8a'
  const surface = dark ? '#1a1a1c' : '#f1f1ef'
  const surfaceAlt = dark ? '#232326' : '#e8e8e4'
  const border = dark ? '#3d3d42' : '#cdcdc7'
  const cluster = dark ? '#141416' : '#f6f6f4'
  const note = dark ? '#26221a' : '#faf7ef'
  const noteBorder = dark ? '#4a4132' : '#e3dbc8'
  const ramp = dark
    ? ['#f2f2f2', '#c9c9cd', '#a6a6ac', '#8a8a90', '#6e6e74', '#56565c', '#3d3d42', '#26262a']
    : ['#141414', '#3a3a3d', '#5c5c60', '#7c7c82', '#9a9aa0', '#b6b6bb', '#d0d0d4', '#e4e4e6']

  return {
    darkMode: dark,
    background: bg,
    fontFamily: FONT_FAMILY,
    fontSize: '15px',
    primaryColor: surface,
    primaryTextColor: fg,
    primaryBorderColor: border,
    mainBkg: surface,
    nodeBorder: border,
    nodeTextColor: fg,
    secondaryColor: surfaceAlt,
    secondaryTextColor: fg,
    secondaryBorderColor: border,
    tertiaryColor: bg,
    tertiaryTextColor: fg,
    tertiaryBorderColor: border,
    lineColor: line,
    textColor: fg,
    titleColor: fg,
    edgeLabelBackground: bg,
    clusterBkg: cluster,
    clusterBorder: border,
    errorBkgColor: note,
    errorTextColor: fg,
    // Sequence diagrams
    actorBkg: surface,
    actorBorder: border,
    actorTextColor: fg,
    actorLineColor: line,
    signalColor: line,
    signalTextColor: fg,
    labelBoxBkgColor: surface,
    labelBoxBorderColor: border,
    labelTextColor: fg,
    loopTextColor: fg,
    noteBkgColor: note,
    noteBorderColor: noteBorder,
    noteTextColor: fg,
    activationBkgColor: surfaceAlt,
    activationBorderColor: border,
    sequenceNumberColor: bg,
    // State / class
    labelBackgroundColor: bg,
    transitionColor: line,
    // Entity relationship
    attributeBackgroundColorOdd: bg,
    attributeBackgroundColorEven: surface,
    // Git graph
    git0: ramp[0],
    git1: ramp[2],
    git2: ramp[4],
    git3: ramp[6],
    git4: ramp[1],
    git5: ramp[3],
    git6: ramp[5],
    git7: ramp[7],
    gitBranchLabel0: dark ? '#0d0d0e' : '#fbfbfa',
    gitBranchLabel1: dark ? '#0d0d0e' : '#fbfbfa',
    gitBranchLabel2: dark ? '#0d0d0e' : '#fbfbfa',
    gitBranchLabel3: dark ? '#0d0d0e' : '#fbfbfa',
    gitBranchLabel4: dark ? '#0d0d0e' : '#fbfbfa',
    gitBranchLabel5: dark ? '#0d0d0e' : '#fbfbfa',
    gitBranchLabel6: dark ? '#0d0d0e' : '#fbfbfa',
    gitBranchLabel7: dark ? '#0d0d0e' : '#fbfbfa',
    gitInv0: bg,
    commitLabelColor: fg,
    commitLabelBackground: bg,
    tagLabelColor: bg,
    tagLabelBackground: fg,
    tagLabelBorder: fg,
    // Gantt
    sectionBkgColor: surface,
    sectionBkgColor2: surfaceAlt,
    altSectionBkgColor: bg,
    taskBkgColor: dark ? '#4a4a50' : '#cfcfc9',
    taskBorderColor: border,
    taskTextColor: fg,
    taskTextDarkColor: fg,
    taskTextLightColor: fg,
    taskTextOutsideColor: fg,
    activeTaskBkgColor: fg,
    activeTaskBorderColor: fg,
    doneTaskBkgColor: dark ? '#33333a' : '#dcdcd7',
    critBkgColor: fg,
    critBorderColor: fg,
    gridColor: border,
    todayLineColor: fg,
    // Pie
    pie1: ramp[0],
    pie2: ramp[1],
    pie3: ramp[2],
    pie4: ramp[3],
    pie5: ramp[4],
    pie6: ramp[5],
    pie7: ramp[6],
    pie8: ramp[7],
    pieTitleTextColor: fg,
    pieSectionTextColor: dark ? '#0d0d0e' : '#fbfbfa',
    pieLegendTextColor: fg,
    pieStrokeColor: bg,
    pieOuterStrokeColor: border,
    pieOpacity: '1',
    muted,
  }
}

export function configureMermaid(theme: Theme): void {
  const config: MermaidConfig = {
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    // Native SVG <text> instead of <foreignObject> labels: Mermaid 11 ignores the
    // flowchart-scoped flag here, and HTML labels make exported files unreadable
    // in Illustrator, Inkscape and most SVG importers.
    htmlLabels: false,
    fontFamily: FONT_FAMILY,
    themeVariables: themeVariables(theme),
    flowchart: {
      htmlLabels: false,
      curve: 'basis',
      padding: 16,
      nodeSpacing: 44,
      rankSpacing: 56,
      useMaxWidth: true,
    },
    sequence: {
      useMaxWidth: true,
      mirrorActors: false,
      wrap: true,
      actorMargin: 64,
      messageMargin: 42,
    },
    class: { htmlLabels: false, useMaxWidth: true },
    er: { useMaxWidth: true, layoutDirection: 'TB' },
    gantt: { useMaxWidth: true, barHeight: 22, fontSize: 12 },
    pie: { useMaxWidth: true, textPosition: 0.6 },
  }
  mermaid.initialize(config)
}

let renderCount = 0

/**
 * Render Mermaid to an SVG string entirely in the browser.
 * Never evaluates user supplied JavaScript: Mermaid runs with securityLevel "strict".
 */
export async function renderDiagram(code: string, theme: Theme): Promise<RenderResult> {
  const type = detectDiagramType(code)
  configureMermaid(theme)

  const id = `flow-diagram-${++renderCount}`
  const container = document.createElement('div')
  container.style.cssText =
    'position:absolute;left:-10000px;top:0;width:1200px;height:800px;overflow:hidden;visibility:hidden;pointer-events:none'
  document.body.appendChild(container)

  try {
    const { svg } = await mermaid.render(id, code, container)
    return { ok: true, svg, type }
  } catch (error) {
    return { ok: false, error: normalizeError(error, code) }
  } finally {
    container.remove()
    document.getElementById(`d${id}`)?.remove()
    document.getElementById(id)?.remove()
  }
}

export interface ValidationResult {
  ok: boolean
  diagramType?: string
  error?: DiagramError
}

/** Parse-only validation — used by the test suite and safe to call without touching the DOM. */
export async function validateDiagram(
  code: string,
  theme: Theme = 'light',
): Promise<ValidationResult> {
  configureMermaid(theme)
  try {
    const result = await mermaid.parse(code)
    const diagramType =
      result && typeof result === 'object' && 'diagramType' in result
        ? String((result as { diagramType?: string }).diagramType)
        : undefined
    return { ok: true, diagramType }
  } catch (error) {
    return { ok: false, error: normalizeError(error, code) }
  }
}
