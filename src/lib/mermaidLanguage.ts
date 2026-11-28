import { StreamLanguage, type StringStream } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

const DIAGRAM_KEYWORDS =
  /^(flowchart|graph|sequenceDiagram|classDiagram(-v2)?|stateDiagram(-v2)?|erDiagram|gantt|pie|gitGraph|journey|mindmap|timeline|quadrantChart|requirementDiagram|C4(Context|Container|Component|Dynamic|Deployment)|sankey-beta|xychart-beta|block-beta|architecture-beta|kanban)\b/

const STATEMENT_KEYWORDS =
  /^(subgraph|end|direction|classDef|class|style|linkStyle|click|callback|participant|actor|activate|deactivate|note|Note|loop|alt|else|opt|par|and|critical|break|rect|autonumber|sequenceNumbers|as|over|left of|right of|state|section|title|dateFormat|axisFormat|tickInterval|weekday|excludes|includes|todayMarker|accTitle|accDescr|commit|branch|checkout|merge|cherry-pick|tag|order|showData|TB|TD|BT|LR|RL)\b/

const ARROW =
  /^(<\|--|--\|>|\*--|--\*|o--|--o|<-->|===|-->|---|--x|--\)|->>|-->>|-->|==>|-\.->|-\.-|\.\.>|\.\.\|>|~~~|--|->|<->)/

const PUNCTUATION = /^[[\]{}()|:;,.+#&<>=]/

interface MermaidState {
  inDirective: boolean
}

export const mermaidLanguage = StreamLanguage.define<MermaidState>({
  name: 'mermaid',
  startState: () => ({ inDirective: false }),

  token(stream: StringStream, state: MermaidState): string | null {
    // Mermaid comments and init directives run to end of line.
    if (stream.sol() && stream.match(/^\s*%%\{/)) {
      state.inDirective = true
      stream.skipToEnd()
      return 'meta'
    }
    if (state.inDirective) {
      if (stream.skipTo('}%%')) stream.match(/^\}%%/)
      state.inDirective = false
      return 'meta'
    }
    if (stream.match(/^%%/)) {
      stream.skipToEnd()
      return 'comment'
    }
    if (stream.eatSpace()) return null

    if (stream.match(/^"(?:[^"\\]|\\.)*"?/)) return 'string'
    if (stream.match(/^'[^']*'?/)) return 'string'
    if (stream.match(DIAGRAM_KEYWORDS)) return 'keyword'
    if (stream.match(STATEMENT_KEYWORDS)) return 'keyword'
    if (stream.match(ARROW)) return 'operator'
    if (stream.match(/^-?\d+(\.\d+)?/)) return 'number'

    if (stream.match(/^[A-Za-z_][\w.-]*/)) {
      const next = stream.peek()
      if (next === '[' || next === '{' || next === '(') return 'typeName'
      return 'variableName'
    }

    if (stream.match(PUNCTUATION)) return 'punctuation'

    stream.next()
    return null
  },

  languageData: {
    commentTokens: { line: '%%' },
  },

  tokenTable: {
    keyword: t.keyword,
    operator: t.operator,
    string: t.string,
    comment: t.comment,
    number: t.number,
    variableName: t.variableName,
    typeName: t.typeName,
    punctuation: t.punctuation,
    meta: t.meta,
  },
})
