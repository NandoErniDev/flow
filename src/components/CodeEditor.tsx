import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react'
import { Compartment, EditorState, StateEffect, StateField } from '@codemirror/state'
import {
  Decoration,
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  type DecorationSet,
} from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search'
import {
  HighlightStyle,
  bracketMatching,
  syntaxHighlighting,
} from '@codemirror/language'
import { tags as t } from '@lezer/highlight'
import { mermaidLanguage } from '../lib/mermaidLanguage'
import type { Theme } from '../lib/mermaid'

export interface CodeEditorHandle {
  focusLine(line: number): void
  focus(): void
}

interface CodeEditorProps {
  value: string
  onChange: (value: string) => void
  errorLine: number | null
  theme: Theme
}

const setErrorLine = StateEffect.define<number | null>()

const errorLineDecoration = Decoration.line({ class: 'cm-error-line' })

const errorLineField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    let next = decorations.map(transaction.changes)
    for (const effect of transaction.effects) {
      if (!effect.is(setErrorLine)) continue
      if (effect.value === null) return Decoration.none
      const lineCount = transaction.state.doc.lines
      const lineNumber = Math.min(Math.max(1, effect.value), lineCount)
      next = Decoration.set([errorLineDecoration.range(transaction.state.doc.line(lineNumber).from)])
    }
    return next
  },
  provide: (field) => EditorView.decorations.from(field),
})

const mermaidHighlight = HighlightStyle.define([
  { tag: t.keyword, color: 'var(--cm-keyword)', fontWeight: '600' },
  { tag: t.typeName, color: 'var(--cm-type)' },
  { tag: t.string, color: 'var(--cm-string)' },
  { tag: t.number, color: 'var(--cm-number)' },
  { tag: t.comment, color: 'var(--cm-comment)', fontStyle: 'italic' },
  { tag: t.operator, color: 'var(--cm-operator)' },
  { tag: t.punctuation, color: 'var(--cm-punctuation)' },
  { tag: t.meta, color: 'var(--cm-comment)' },
  { tag: t.variableName, color: 'var(--fg)' },
])

function editorTheme(dark: boolean) {
  return EditorView.theme(
    {
      '&': {
        height: '100%',
        fontSize: '13px',
        backgroundColor: 'var(--bg)',
        color: 'var(--fg)',
      },
      '&.cm-focused': { outline: 'none' },
      '.cm-scroller': {
        fontFamily: 'var(--mono)',
        lineHeight: '1.7',
        padding: '10px 0 45vh',
        overflowX: 'auto',
      },
      '.cm-content': { padding: '0 0 0 2px', caretColor: 'var(--fg)' },
      '.cm-gutters': {
        backgroundColor: 'var(--bg)',
        color: 'var(--muted-2)',
        border: 'none',
        paddingLeft: '8px',
      },
      '.cm-lineNumbers .cm-gutterElement': {
        padding: '0 10px 0 6px',
        minWidth: '38px',
      },
      '.cm-activeLine': { backgroundColor: 'var(--hover)' },
      '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--fg)' },
      '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--fg)' },
      '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
        backgroundColor: 'var(--selection)',
      },
      '.cm-error-line': {
        backgroundColor: 'var(--danger-bg)',
        boxShadow: 'inset 2px 0 0 var(--danger)',
      },
      '.cm-panels': {
        backgroundColor: 'var(--surface)',
        color: 'var(--fg)',
        border: 'none',
        borderBottom: '1px solid var(--line)',
      },
      '.cm-panels input, .cm-panels button': { fontFamily: 'var(--sans)' },
      '.cm-searchMatch': { backgroundColor: 'var(--match)', outline: 'none' },
      '.cm-selectionMatch': { backgroundColor: 'var(--match)' },
      '.cm-matchingBracket, .cm-nonmatchingBracket': {
        backgroundColor: 'var(--match)',
        outline: 'none',
      },
    },
    { dark },
  )
}

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  { value, onChange, errorLine, theme },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  const themeCompartment = useRef(new Compartment())

  onChangeRef.current = onChange

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          drawSelection(),
          bracketMatching(),
          highlightSelectionMatches(),
          EditorState.allowMultipleSelections.of(true),
          EditorView.lineWrapping,
          mermaidLanguage,
          syntaxHighlighting(mermaidHighlight),
          errorLineField,
          keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
          themeCompartment.current.of(editorTheme(false)),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString())
          }),
        ],
      }),
    })

    viewRef.current = view
    return () => {
      view.destroy()
      viewRef.current = null
    }
    // The editor is created once; external value/theme changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current === value) return
    view.dispatch({ changes: { from: 0, to: current.length, insert: value } })
  }, [value])

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: themeCompartment.current.reconfigure(editorTheme(theme === 'dark')),
    })
  }, [theme])

  useEffect(() => {
    viewRef.current?.dispatch({ effects: setErrorLine.of(errorLine) })
  }, [errorLine])

  useImperativeHandle(
    ref,
    () => ({
      focusLine(line: number) {
        const view = viewRef.current
        if (!view) return
        const target = Math.min(Math.max(1, line), view.state.doc.lines)
        const position = view.state.doc.line(target).from
        view.dispatch({ selection: { anchor: position }, scrollIntoView: true })
        view.focus()
      },
      focus() {
        viewRef.current?.focus()
      },
    }),
    [],
  )

  return <div className="editor-host" ref={hostRef} />
})
