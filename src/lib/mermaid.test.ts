import { describe, expect, it } from 'vitest'
import { EXAMPLES } from './examples'
import {
  DIAGRAM_LABELS,
  detectDiagramType,
  firstStatement,
  normalizeError,
  validateDiagram,
} from './mermaid'

const REQUIRED_TYPES = [
  'flowchart',
  'sequence',
  'class',
  'state',
  'er',
  'gantt',
  'pie',
  'git',
] as const

describe('example gallery', () => {
  it('covers every supported diagram type', () => {
    const present = new Set(EXAMPLES.map((example) => example.type))
    for (const type of REQUIRED_TYPES) expect(present.has(type), type).toBe(true)
  })

  it('detects the type each example declares', () => {
    for (const example of EXAMPLES) {
      expect(detectDiagramType(example.code), example.id).toBe(example.type)
    }
  })

  it('labels every example type', () => {
    for (const example of EXAMPLES) {
      expect(DIAGRAM_LABELS[example.type]).toBeTruthy()
    }
  })

  it.each(EXAMPLES.map((example) => [example.id, example] as const))(
    'renders %s through the Mermaid pipeline',
    async (_id, example) => {
      const result = await validateDiagram(example.code)
      expect(result.error).toBeUndefined()
      expect(result.ok).toBe(true)
      expect(result.diagramType).toBeTruthy()
    },
  )
})

describe('diagram type detection', () => {
  it('ignores comments and init directives', () => {
    const code = '%% a comment\n%%{init: {"theme": "base"}}%%\nflowchart LR\n A --> B'
    expect(firstStatement(code)).toBe('flowchart LR')
    expect(detectDiagramType(code)).toBe('flowchart')
  })

  it('handles every documented header', () => {
    expect(detectDiagramType('graph TD\n A-->B')).toBe('flowchart')
    expect(detectDiagramType('sequenceDiagram\n A->>B: hi')).toBe('sequence')
    expect(detectDiagramType('classDiagram-v2\n A <|-- B')).toBe('class')
    expect(detectDiagramType('stateDiagram\n [*] --> A')).toBe('state')
    expect(detectDiagramType('erDiagram\n A ||--o{ B : has')).toBe('er')
    expect(detectDiagramType('gantt\n title X')).toBe('gantt')
    expect(detectDiagramType('pie\n "a" : 1')).toBe('pie')
    expect(detectDiagramType('gitGraph\n commit')).toBe('git')
  })

  it('falls back to unknown for plain text', () => {
    expect(detectDiagramType('hello world')).toBe('unknown')
    expect(detectDiagramType('')).toBe('unknown')
  })
})

describe('error handling', () => {
  it('rejects input that is not a diagram', async () => {
    const result = await validateDiagram('this is not a diagram\nA --> B')
    expect(result.ok).toBe(false)
    expect(result.error).toBeDefined()
    expect(result.error?.line).toBeGreaterThanOrEqual(1)
    expect(result.error?.title.length).toBeGreaterThan(0)
    expect(result.error?.detail.length).toBeGreaterThan(0)
  })

  it('rejects unterminated flowchart nodes and points at the offending line', async () => {
    const result = await validateDiagram('flowchart TD\n  A --> B\n  B --> C[Unclosed\n')
    expect(result.ok).toBe(false)
    expect(result.error?.line).toBe(3)
    expect(result.error?.title).toBe('Parse error on line 3')
  })

  it('keeps the message line and the badge line consistent', () => {
    const error = normalizeError(
      {
        message: 'Parse error on line 5:\n...  B --> C[Unclosed\n---^\ngot 1',
        hash: { line: 4, loc: { first_line: 3 } },
      },
      'flowchart TD\n  A --> B\n  B --> C[Unclosed\n',
    )
    expect(error.line).toBe(3)
    expect(error.title).toContain('on line 3')
    expect(error.title).not.toContain('line 5')
  })

  it('uses Mermaid loc data for a 1-based line number', () => {
    const error = normalizeError({
      message: 'Parse error on line 7:\nunexpected token END',
      hash: { loc: { first_line: 6 } },
    })
    expect(error.line).toBe(7)
    expect(error.title).toBe('Parse error on line 7')
    expect(error.detail).toContain('unexpected token END')
  })

  it('falls back to the line mentioned in the message', () => {
    const error = normalizeError(new Error('Parse error on line 12: something went wrong'))
    expect(error.line).toBe(12)
    expect(error.title).toBe('Parse error on line 12')
    expect(error.detail).toBe('something went wrong')
  })

  it('never throws on an unknown error shape', () => {
    const error = normalizeError(undefined)
    expect(error.line).toBe(1)
    expect(error.title.length).toBeGreaterThan(0)
    expect(error.detail.length).toBeGreaterThan(0)
  })
})
