import { forwardRef, useImperativeHandle, useRef } from 'react'
import Editor, { type BeforeMount, type OnMount } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'
import type { ScratchpadLangId } from './scratchpadStore'
import { LANG_BY_ID } from './scratchpadStore'

export type ScratchpadEditorHandle = {
  openFind: () => void
  openReplace: () => void
  undo: () => void
  redo: () => void
  format: () => void
  focus: () => void
  insertText: (text: string) => void
}

type ScratchpadEditorProps = {
  fileId: string
  language: ScratchpadLangId
  value: string
  tabSize: number
  minimapEnabled: boolean
  wordWrap: boolean
  onChange: (value: string) => void
  onCursorChange: (pos: { line: number; col: number; selectionLen: number }) => void
  onSaveShortcut: () => void
  onRunShortcut?: () => void
}

const handleBeforeMount: BeforeMount = monaco => {
  monaco.editor.defineTheme('salticor-obsidian', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'ff6b7a', fontStyle: 'bold' },
      { token: 'string', foreground: '6ee7b7' },
      { token: 'number', foreground: 'fbbf24' },
      { token: 'type', foreground: '00d5ff' },
      { token: 'identifier', foreground: 'e2e8f0' },
      { token: 'delimiter', foreground: '94a3b8' },
      { token: 'function', foreground: '60a5fa' },
    ],
    colors: {
      'editor.background': '#060a12',
      'editor.foreground': '#f1f5f9',
      'editor.lineHighlightBackground': '#0f172a',
      'editor.selectionBackground': '#00d5ff33',
      'editor.inactiveSelectionBackground': '#22304788',
      'editorCursor.foreground': '#00d5ff',
      'editorLineNumber.foreground': '#475569',
      'editorLineNumber.activeForeground': '#00d5ff',
      'editorIndentGuide.background1': '#1e293b',
      'editorIndentGuide.activeBackground1': '#00d5ff66',
      'editorWidget.background': '#0b101d',
      'editorWidget.border': '#223047',
      'editorSuggestWidget.background': '#0b101d',
      'editorSuggestWidget.border': '#223047',
      'editorBracketMatch.background': '#00d5ff26',
      'editorBracketMatch.border': '#00d5ff',
      'scrollbarSlider.background': '#22304788',
      'scrollbarSlider.hoverBackground': '#00d5ff66',
      'minimap.background': '#05080f',
      'editorGutter.background': '#060a12',
    },
  })
}

export const ScratchpadEditor = forwardRef<ScratchpadEditorHandle, ScratchpadEditorProps>(
  function ScratchpadEditor(
    {
      fileId,
      language,
      value,
      tabSize,
      minimapEnabled,
      wordWrap,
      onChange,
      onCursorChange,
      onSaveShortcut,
      onRunShortcut,
    },
    ref,
  ) {
    const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null)
    const monacoRef = useRef<typeof Monaco | null>(null)
    const saveCbRef = useRef(onSaveShortcut)
    const runCbRef = useRef(onRunShortcut)
    saveCbRef.current = onSaveShortcut
    runCbRef.current = onRunShortcut

    useImperativeHandle(ref, () => ({
      openFind: () => {
        const ed = editorRef.current
        if (!ed) return
        ed.focus()
        void ed.getAction('actions.find')?.run()
      },
      openReplace: () => {
        const ed = editorRef.current
        if (!ed) return
        ed.focus()
        void ed.getAction('editor.action.startFindReplaceAction')?.run()
      },
      undo: () => {
        const ed = editorRef.current
        if (!ed) return
        ed.focus()
        ed.trigger('toolbar', 'undo', null)
      },
      redo: () => {
        const ed = editorRef.current
        if (!ed) return
        ed.focus()
        ed.trigger('toolbar', 'redo', null)
      },
      format: () => {
        const ed = editorRef.current
        if (!ed) return
        ed.focus()
        void ed.getAction('editor.action.formatDocument')?.run()
      },
      focus: () => {
        editorRef.current?.focus()
      },
      insertText: (text: string) => {
        const ed = editorRef.current
        if (!ed) return
        const sel = ed.getSelection()
        if (!sel) return
        ed.executeEdits('paste-button', [
          { range: sel, text, forceMoveMarkers: true },
        ])
        ed.focus()
      },
    }))

    const handleMount: OnMount = (editor, monaco) => {
      editorRef.current = editor
      monacoRef.current = monaco

      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
        saveCbRef.current()
      })

      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
        runCbRef.current?.()
      })

      editor.onDidChangeCursorSelection(() => {
        const pos = editor.getPosition()
        const sel = editor.getSelection()
        const model = editor.getModel()
        const selectionLen = sel && model ? model.getValueInRange(sel).length : 0
        onCursorChange({
          line: pos?.lineNumber ?? 1,
          col: pos?.column ?? 1,
          selectionLen,
        })
      })
    }

    return (
      <Editor
        path={fileId}
        language={LANG_BY_ID[language]?.monacoId ?? 'plaintext'}
        value={value}
        theme="salticor-obsidian"
        beforeMount={handleBeforeMount}
        onMount={handleMount}
        onChange={val => onChange(val ?? '')}
        loading={
          <div className="sp-editor-loading">
            Initializing Monaco Editor…
          </div>
        }
        options={{
          fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 13.5,
          lineHeight: 22,
          tabSize,
          insertSpaces: true,
          autoIndent: 'full',
          formatOnPaste: true,
          bracketPairColorization: { enabled: true },
          matchBrackets: 'always',
          lineNumbers: 'on',
          folding: true,
          foldingHighlight: true,
          showFoldingControls: 'mouseover',
          minimap: { enabled: minimapEnabled },
          wordWrap: wordWrap ? 'on' : 'off',
          scrollBeyondLastLine: false,
          smoothScrolling: true,
          automaticLayout: true,
          padding: { top: 12, bottom: 12 },
          renderLineHighlight: 'all',
          cursorBlinking: 'smooth',
          cursorSmoothCaretAnimation: 'on',
          find: {
            addExtraSpaceOnTop: false,
            autoFindInSelection: 'never',
            seedSearchStringFromSelection: 'selection',
          },
        }}
      />
    )
  },
)
