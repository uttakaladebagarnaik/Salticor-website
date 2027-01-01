import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  ClipboardPaste,
  Copy,
  Database,
  Download,
  Eye,
  FileCode2,
  FilePlus2,
  FolderOpen,
  FolderPlus,
  Map as MapIcon,
  PanelBottomClose,
  PanelBottomOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Play,
  Redo2,
  Replace,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Undo2,
  Upload,
  WrapText,
  X,
} from 'lucide-react'
import { ScratchpadEditor, type ScratchpadEditorHandle } from './ScratchpadEditor'
import {
  DEFAULT_JS_TIMEOUT_MS,
  ScratchpadJsRunner,
  type JsOutputEntry,
} from './jsRunner'
import {
  DEFAULT_PY_TIMEOUT_MS,
  ScratchpadPythonRunner,
  type PythonRunStatus,
} from './pythonRunner'
import { DEFAULT_TS_TIMEOUT_MS, ScratchpadTsRunner } from './tsRunner'
import { executeSqlQuery, resetSqlDatabase, type SqlQueryTable } from './sqlRunner'
import { getRuntimeSpec } from './runtimeRegistry'
import { WORKSPACE_TEMPLATES, type WorkspaceTemplateId } from './workspaceTemplates'
import { PreviewPanel } from './PreviewPanel'
import {
  createDefaultFile,
  createDefaultWorkspace,
  detectLangFromFilename,
  downloadTextFile,
  LANG_BY_ID,
  loadScratchpadState,
  saveScratchpadState,
  SCRATCHPAD_LANGUAGES,
  type ScratchpadFile,
  type ScratchpadLangId,
  type ScratchpadState,
  type ScratchpadWorkspaceData,
} from './scratchpadStore'

type BottomTab = 'terminal' | 'output' | 'preview' | 'problems'

function formatSavedTime(ts: number): string {
  const d = new Date(ts)
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

type ScratchpadWorkspaceProps = {
  onOpenAi?: (ctx: {
    filename: string
    language: string
    code: string
    output: string
    error: string
    action?: 'explain' | 'debug'
    onApplyCode: (nextCode: string) => void
  }) => void
}

export function ScratchpadWorkspace({ onOpenAi }: ScratchpadWorkspaceProps = {}) {
  const initial = useMemo(() => loadScratchpadState(), [])
  const [state, setState] = useState<ScratchpadState>(initial.state)
  const [saveLabel, setSaveLabel] = useState(
    initial.recovered ? `Recovered draft · ${formatSavedTime(initial.state.lastSavedAt)}` : 'Auto-save ready',
  )
  const [toast, setToast] = useState<string | null>(null)

  const [explorerOpen, setExplorerOpen] = useState(true)
  const [mobileExplorerOpen, setMobileExplorerOpen] = useState(false)
  const [bottomOpen, setBottomOpen] = useState(true)
  const [bottomTab, setBottomTab] = useState<BottomTab>('output')
  const [bottomHeight, setBottomHeight] = useState(215)

  const [minimapEnabled, setMinimapEnabled] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true,
  )
  const [wordWrap, setWordWrap] = useState(false)
  const [copied, setCopied] = useState(false)
  const [cursor, setCursor] = useState({ line: 1, col: 1, selectionLen: 0 })

  // Unified Multi-Language Runtime State
  const runnerRef = useRef<ScratchpadJsRunner | null>(null)
  const pyRunnerRef = useRef<ScratchpadPythonRunner | null>(null)
  const tsRunnerRef = useRef<ScratchpadTsRunner | null>(null)
  const activeEngineRef = useRef<'javascript' | 'typescript' | 'python' | null>(null)
  const [runStatus, setRunStatus] = useState<PythonRunStatus>('idle')
  const [runSummary, setRunSummary] = useState('')
  const [outputEntries, setOutputEntries] = useState<JsOutputEntry[]>([])
  const [sqlTables, setSqlTables] = useState<SqlQueryTable[]>([])
  const [sqlSchema, setSqlSchema] = useState<string[]>([])

  if (!runnerRef.current) {
    runnerRef.current = new ScratchpadJsRunner()
  }
  if (!pyRunnerRef.current) {
    pyRunnerRef.current = new ScratchpadPythonRunner()
  }
  if (!tsRunnerRef.current) {
    tsRunnerRef.current = new ScratchpadTsRunner()
  }

  useEffect(() => {
    return () => {
      runnerRef.current?.stop()
      pyRunnerRef.current?.dispose()
      tsRunnerRef.current?.dispose()
    }
  }, [])

  // Inline create/rename controls
  const [newFileOpen, setNewFileOpen] = useState(false)
  const [newFileName, setNewFileName] = useState('')
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null)
  const [renameFileDraft, setRenameFileDraft] = useState('')

  const [newWsOpen, setNewWsOpen] = useState(false)
  const [newWsName, setNewWsName] = useState('')
  const [renamingWs, setRenamingWs] = useState(false)
  const [renameWsDraft, setRenameWsDraft] = useState('')

  const editorRef = useRef<ScratchpadEditorHandle | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const draggingRef = useRef<{ startY: number; startH: number } | null>(null)
  const saveTimerRef = useRef<number | null>(null)

  const activeWorkspace: ScratchpadWorkspaceData = useMemo(() => {
    return (
      state.workspaces.find(w => w.id === state.activeWorkspaceId) ??
      state.workspaces[0]
    )
  }, [state.workspaces, state.activeWorkspaceId])

  const activeFile: ScratchpadFile | null = useMemo(() => {
    if (!activeWorkspace.files.length) return null
    return (
      activeWorkspace.files.find(f => f.id === activeWorkspace.activeFileId) ??
      activeWorkspace.files[0]
    )
  }, [activeWorkspace])

  const openTabs: ScratchpadFile[] = useMemo(() => {
    return activeWorkspace.openTabIds
      .map(id => activeWorkspace.files.find(f => f.id === id))
      .filter((f): f is ScratchpadFile => Boolean(f))
  }, [activeWorkspace])

  const showNotice = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast(prev => (prev === msg ? null : prev))
    }, 2200)
  }

  // Debounced auto-save to localStorage
  useEffect(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      const savedTs = Date.now()
      const payload: ScratchpadState = { ...state, lastSavedAt: savedTs }
      saveScratchpadState(payload)
      setSaveLabel(`Saved ${formatSavedTime(savedTs)}`)
    }, 350)
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    }
  }, [state])

  // Immediate manual save helper
  const forceSave = () => {
    const savedTs = Date.now()
    const payload: ScratchpadState = { ...state, lastSavedAt: savedTs }
    saveScratchpadState(payload)
    setSaveLabel(`Saved ${formatSavedTime(savedTs)}`)
    showNotice('Draft saved locally')
  }

  const runtimeSpec = getRuntimeSpec(activeFile?.language ?? 'plaintext')
  const canRunActive = Boolean(activeFile && runtimeSpec.canRun)
  const canPreviewActive = Boolean(activeFile && runtimeSpec.canPreview)
  const isRunning = runStatus === 'running' || runStatus === 'loading'
  const runDisabledReason = !activeFile
    ? 'Open a file to run'
    : canRunActive
    ? `Run with ${runtimeSpec.runtimeLabel} (Ctrl+Enter)`
    : runtimeSpec.note

  const stampNow = () =>
    new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })

  const handleApplyTemplate = (templateId: string) => {
    const tpl = WORKSPACE_TEMPLATES.find(t => t.id === (templateId as WorkspaceTemplateId))
    if (!tpl) return
    const ws = tpl.build()
    setState(prev => ({
      ...prev,
      workspaces: [...prev.workspaces, ws],
      activeWorkspaceId: ws.id,
    }))
    setSqlTables([])
    setOutputEntries([])
    setRunStatus('idle')
    setRunSummary('')
    if (tpl.id === 'web' || tpl.id === 'data') {
      setBottomOpen(true)
      setBottomTab(tpl.id === 'web' ? 'preview' : 'output')
    }
    showNotice(`Created "${tpl.label}" workspace`)
  }

  const handleResetSqlDb = async () => {
    setBottomOpen(true)
    setBottomTab('output')
    setRunStatus('loading')
    try {
      const tables = await resetSqlDatabase()
      setSqlSchema(tables)
      setSqlTables([])
      setRunStatus('completed')
      setRunSummary('SQLite (WASM) database reset to seed tables.')
      setOutputEntries([
        { id: `sqlrst-${Date.now()}`, level: 'system', text: `Database reset. Seeded tables: ${tables.join(', ')}`, timestamp: stampNow() },
      ])
      showNotice('SQLite database reset')
    } catch (err) {
      setRunStatus('error')
      setOutputEntries([
        { id: `sqlerr-${Date.now()}`, level: 'error', text: err instanceof Error ? err.message : String(err), timestamp: stampNow() },
      ])
    }
  }

  const handleRunCode = () => {
    if (!activeFile) return
    setBottomOpen(true)

    if (!canRunActive) {
      setBottomTab(canPreviewActive ? 'preview' : 'output')
      if (!canPreviewActive) {
        setRunStatus('idle')
        setRunSummary(runtimeSpec.note)
        setOutputEntries([{ id: `sys-${Date.now()}`, level: 'warn', text: `${runtimeSpec.runtimeLabel}: ${runtimeSpec.note}`, timestamp: stampNow() }])
      }
      return
    }

    setBottomTab('output')
    setSqlTables([])

    // JSON Validator
    if (activeFile.language === 'json') {
      try {
        const parsed = JSON.parse(activeFile.content) as unknown
        const keys = parsed && typeof parsed === 'object' ? Object.keys(parsed as object).length : 0
        setRunStatus('completed')
        setRunSummary('Valid JSON.')
        setOutputEntries([{ id: `json-${Date.now()}`, level: 'system', text: `✓ Valid JSON (${Array.isArray(parsed) ? `${parsed.length} items` : `${keys} top-level key(s)`}).`, timestamp: stampNow() }])
      } catch (err) {
        setRunStatus('error')
        setRunSummary('Invalid JSON.')
        setOutputEntries([{ id: `jsonerr-${Date.now()}`, level: 'error', text: `JSONSyntaxError: ${err instanceof Error ? err.message : String(err)}`, timestamp: stampNow() }])
      }
      return
    }

    // SQL (SQLite WASM via sql.js)
    if (activeFile.language === 'sql') {
      setRunStatus('loading')
      setRunSummary('Running query in SQLite (sql.js WASM)…')
      setOutputEntries([{ id: `sql-${Date.now()}`, level: 'system', text: `▶ Executing ${activeFile.name} on SQLite (WASM)…`, timestamp: stampNow() }])
      void executeSqlQuery(activeFile.content).then(res => {
        setSqlSchema(res.schemaTables)
        setSqlTables(res.tables)
        if (!res.ok) {
          setRunStatus('error')
          setRunSummary(`SQL failed in ${res.durationMs} ms.`)
          setOutputEntries(prev => [...prev, { id: `sqlerr-${Date.now()}`, level: 'error', text: res.error ?? 'SQL error', timestamp: stampNow() }])
        } else {
          setRunStatus('completed')
          setRunSummary(res.message)
          setOutputEntries(prev => [...prev, { id: `sqlok-${Date.now()}`, level: 'system', text: `✓ ${res.message}`, timestamp: stampNow() }])
        }
      })
      return
    }

    // TypeScript (CDN TS compiler -> Worker)
    if (activeFile.language === 'typescript') {
      activeEngineRef.current = 'typescript'
      setRunStatus('loading')
      setRunSummary(`Preparing TypeScript compiler (timeout ${(DEFAULT_TS_TIMEOUT_MS / 1000).toFixed(0)}s)…`)
      setOutputEntries([{ id: `start-${Date.now()}`, level: 'system', text: `▶ Transpiling & running ${activeFile.name} in isolated Worker…`, timestamp: stampNow() }])
      tsRunnerRef.current?.run(
        activeFile.content,
        {
          onStatus: (st, message) => {
            setRunStatus(st)
            if (message) setRunSummary(message)
          },
          onEntry: entry => setOutputEntries(prev => [...prev, entry]),
          onFinish: (status, _ms, summary) => {
            activeEngineRef.current = null
            setRunStatus(status)
            setRunSummary(summary)
            setOutputEntries(prev => [...prev, { id: `end-${Date.now()}`, level: status === 'completed' ? 'system' : 'error', text: status === 'completed' ? `✓ ${summary}` : `■ ${summary}`, timestamp: stampNow() }])
          },
        },
        DEFAULT_TS_TIMEOUT_MS,
      )
      return
    }

    // Python (Pyodide WASM Worker)
    if (activeFile.language === 'python') {
      activeEngineRef.current = 'python'
      setRunStatus('loading')
      setRunSummary(`Preparing Python runtime (timeout ${(DEFAULT_PY_TIMEOUT_MS / 1000).toFixed(0)}s)…`)
      setOutputEntries([{ id: `start-${Date.now()}`, level: 'system', text: `▶ Running ${activeFile.name} with Pyodide (WebAssembly Worker)…`, timestamp: stampNow() }])
      pyRunnerRef.current?.run(
        activeFile.content,
        {
          onStatus: (st, message) => {
            setRunStatus(st)
            if (message) setRunSummary(message)
          },
          onEntry: entry => setOutputEntries(prev => [...prev, entry]),
          onFinish: (status, _ms, summary) => {
            activeEngineRef.current = null
            setRunStatus(status)
            setRunSummary(summary)
            setOutputEntries(prev => [...prev, { id: `end-${Date.now()}`, level: status === 'completed' ? 'system' : 'error', text: status === 'completed' ? `✓ ${summary}` : `■ ${summary}`, timestamp: stampNow() }])
          },
        },
        DEFAULT_PY_TIMEOUT_MS,
      )
      return
    }

    // JavaScript (Dedicated Web Worker)
    activeEngineRef.current = 'javascript'
    setRunStatus('running')
    setRunSummary(`Running ${activeFile.name} (timeout ${(DEFAULT_JS_TIMEOUT_MS / 1000).toFixed(0)}s)…`)
    setOutputEntries([{ id: `start-${Date.now()}`, level: 'system', text: `▶ Running ${activeFile.name} in isolated Web Worker…`, timestamp: stampNow() }])

    runnerRef.current?.run(
      activeFile.content,
      {
        onEntry: entry => setOutputEntries(prev => [...prev, entry]),
        onFinish: (status, _ms, summary) => {
          activeEngineRef.current = null
          setRunStatus(status)
          setRunSummary(summary)
          setOutputEntries(prev => [...prev, { id: `end-${Date.now()}`, level: status === 'completed' ? 'system' : 'error', text: status === 'completed' ? `✓ ${summary}` : `■ ${summary}`, timestamp: stampNow() }])
        },
      },
      DEFAULT_JS_TIMEOUT_MS,
    )
  }

  const handleStopCode = () => {
    const onStop = (ms: number) => {
      activeEngineRef.current = null
      setRunStatus('stopped')
      setRunSummary(`Execution stopped by user after ${ms} ms.`)
      setOutputEntries(prev => [
        ...prev,
        { id: `stop-${Date.now()}`, level: 'warn', text: `■ Execution stopped by user (${ms} ms).`, timestamp: stampNow() },
      ])
    }
    if (activeEngineRef.current === 'python') {
      pyRunnerRef.current?.stop(onStop)
    } else if (activeEngineRef.current === 'typescript') {
      tsRunnerRef.current?.stop(onStop)
    } else {
      runnerRef.current?.stop(onStop)
    }
  }

  const handleClearOutput = () => {
    setOutputEntries([])
    setSqlTables([])
    setRunSummary('')
    if (runStatus !== 'running' && runStatus !== 'loading') setRunStatus('idle')
  }

  // Global workspace keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setExplorerOpen(v => !v)
      } else if (mod && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        setBottomOpen(v => !v)
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        forceSave()
      } else if (mod && e.key === 'Enter') {
        e.preventDefault()
        handleRunCode()
      } else if (mod && e.key.toLowerCase() === 'h') {
        e.preventDefault()
        editorRef.current?.openReplace()
      } else if (e.shiftKey && e.altKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        editorRef.current?.format()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  // Resize bottom panel via mouse/pointer drag
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingRef.current) return
      const delta = draggingRef.current.startY - e.clientY
      const next = Math.max(96, Math.min(420, draggingRef.current.startH + delta))
      setBottomHeight(next)
    }
    const onUp = () => {
      draggingRef.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [])

  const updateActiveWorkspace = (
    updater: (ws: ScratchpadWorkspaceData) => ScratchpadWorkspaceData,
  ) => {
    setState(prev => ({
      ...prev,
      workspaces: prev.workspaces.map(w =>
        w.id === prev.activeWorkspaceId ? { ...updater(w), updatedAt: Date.now() } : w,
      ),
    }))
  }

  // ---- Workspace CRUD ----
  const handleCreateWorkspace = () => {
    const trimmed = newWsName.trim()
    if (!trimmed) return
    const ws = createDefaultWorkspace(trimmed)
    setState(prev => ({
      ...prev,
      workspaces: [...prev.workspaces, ws],
      activeWorkspaceId: ws.id,
    }))
    setNewWsName('')
    setNewWsOpen(false)
    showNotice(`Workspace "${trimmed}" created`)
  }

  const handleRenameWorkspace = () => {
    const trimmed = renameWsDraft.trim()
    if (!trimmed) return
    updateActiveWorkspace(ws => ({ ...ws, name: trimmed }))
    setRenamingWs(false)
    setRenameWsDraft('')
    showNotice(`Workspace renamed to "${trimmed}"`)
  }

  const handleDeleteWorkspace = () => {
    if (state.workspaces.length <= 1) {
      showNotice('At least one workspace is required')
      return
    }
    const name = activeWorkspace.name
    setState(prev => {
      const remaining = prev.workspaces.filter(w => w.id !== prev.activeWorkspaceId)
      return {
        ...prev,
        workspaces: remaining,
        activeWorkspaceId: remaining[0].id,
      }
    })
    showNotice(`Deleted workspace "${name}"`)
  }

  // ---- File CRUD ----
  const openFile = (fileId: string) => {
    updateActiveWorkspace(ws => ({
      ...ws,
      openTabIds: ws.openTabIds.includes(fileId) ? ws.openTabIds : [...ws.openTabIds, fileId],
      activeFileId: fileId,
    }))
    setMobileExplorerOpen(false)
  }

  const closeTab = (fileId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    updateActiveWorkspace(ws => {
      const nextTabs = ws.openTabIds.filter(id => id !== fileId)
      const nextActive =
        ws.activeFileId === fileId ? nextTabs[nextTabs.length - 1] ?? null : ws.activeFileId
      return { ...ws, openTabIds: nextTabs, activeFileId: nextActive }
    })
  }

  const handleCreateFile = () => {
    const raw = newFileName.trim()
    if (!raw) return
    const finalName = raw.includes('.') ? raw : `${raw}.py`
    const file = createDefaultFile(finalName)
    updateActiveWorkspace(ws => ({
      ...ws,
      files: [...ws.files, file],
      openTabIds: [...ws.openTabIds, file.id],
      activeFileId: file.id,
    }))
    setNewFileName('')
    setNewFileOpen(false)
    showNotice(`Created ${finalName}`)
  }

  const handleRenameFile = (fileId: string) => {
    const trimmed = renameFileDraft.trim()
    if (!trimmed) {
      setRenamingFileId(null)
      return
    }
    const newLang = detectLangFromFilename(trimmed)
    updateActiveWorkspace(ws => ({
      ...ws,
      files: ws.files.map(f =>
        f.id === fileId ? { ...f, name: trimmed, language: newLang, updatedAt: Date.now() } : f,
      ),
    }))
    setRenamingFileId(null)
    setRenameFileDraft('')
    showNotice(`Renamed to ${trimmed}`)
  }

  const handleDeleteFile = (fileId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    updateActiveWorkspace(ws => {
      const target = ws.files.find(f => f.id === fileId)
      const nextFiles = ws.files.filter(f => f.id !== fileId)
      const nextTabs = ws.openTabIds.filter(id => id !== fileId)
      const nextActive =
        ws.activeFileId === fileId
          ? nextTabs[nextTabs.length - 1] ?? nextFiles[0]?.id ?? null
          : ws.activeFileId
      if (target) showNotice(`Deleted ${target.name}`)
      return { ...ws, files: nextFiles, openTabIds: nextTabs, activeFileId: nextActive }
    })
  }

  // ---- Content & Language ----
  const handleContentChange = (val: string) => {
    if (!activeFile) return
    updateActiveWorkspace(ws => ({
      ...ws,
      files: ws.files.map(f =>
        f.id === activeFile.id ? { ...f, content: val, updatedAt: Date.now() } : f,
      ),
    }))
  }

  const handleLanguageChange = (nextLang: ScratchpadLangId) => {
    if (!activeFile) return
    updateActiveWorkspace(ws => ({
      ...ws,
      files: ws.files.map(f =>
        f.id === activeFile.id ? { ...f, language: nextLang, updatedAt: Date.now() } : f,
      ),
    }))
    showNotice(`Language set to ${LANG_BY_ID[nextLang].label}`)
  }

  const handleResetFile = () => {
    if (!activeFile) return
    const fallback = activeFile.initialContent || LANG_BY_ID[activeFile.language].template
    handleContentChange(fallback)
    showNotice(`Reset ${activeFile.name}`)
  }

  const handleCopy = async () => {
    if (!activeFile) return
    try {
      await navigator.clipboard.writeText(activeFile.content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      showNotice('Clipboard permission denied')
    }
  }

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text) editorRef.current?.insertText(text)
    } catch {
      showNotice('Use Ctrl+V to paste directly into the editor')
    }
  }

  // ---- Import / Export ----
  const handleImportFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files
    if (!fileList || fileList.length === 0) return
    const filesArr = Array.from(fileList)
    filesArr.forEach(file => {
      const reader = new FileReader()
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : ''
        if (file.name.endsWith('.salticor-workspace.json')) {
          try {
            const imported = JSON.parse(text) as Partial<ScratchpadWorkspaceData>
            if (imported.name && Array.isArray(imported.files)) {
              const ws: ScratchpadWorkspaceData = {
                id: `ws-${Date.now().toString(36)}`,
                name: imported.name,
                files: imported.files,
                openTabIds: imported.files.slice(0, 2).map(f => f.id),
                activeFileId: imported.files[0]?.id ?? null,
                createdAt: Date.now(),
                updatedAt: Date.now(),
              }
              setState(prev => ({
                ...prev,
                workspaces: [...prev.workspaces, ws],
                activeWorkspaceId: ws.id,
              }))
              showNotice(`Imported workspace "${ws.name}"`)
              return
            }
          } catch {
            showNotice('Invalid workspace JSON')
            return
          }
        }
        const created = createDefaultFile(file.name, detectLangFromFilename(file.name), text)
        updateActiveWorkspace(ws => ({
          ...ws,
          files: [...ws.files, created],
          openTabIds: [...ws.openTabIds, created.id],
          activeFileId: created.id,
        }))
        showNotice(`Imported ${file.name}`)
      }
      reader.readAsText(file)
    })
    e.target.value = ''
  }

  const handleExportActiveFile = () => {
    if (!activeFile) return
    downloadTextFile(activeFile.name, activeFile.content)
    showNotice(`Exported ${activeFile.name}`)
  }

  const handleExportWorkspace = () => {
    const safeName = activeWorkspace.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'workspace'
    downloadTextFile(
      `${safeName}.salticor-workspace.json`,
      JSON.stringify(activeWorkspace, null, 2),
      'application/json',
    )
    showNotice('Workspace exported as JSON')
  }

  const activeLangMeta = activeFile ? LANG_BY_ID[activeFile.language] : LANG_BY_ID.python

  return (
    <div className="sp-shell" aria-label="SALTICOR Scratchpad Editor Release 1">
      {/* Hidden File Importer */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        style={{ display: 'none' }}
        onChange={handleImportFiles}
      />

      {/* A. Top Workspace Control Bar */}
      <div className="sp-workspace-bar">
        <div className="sp-workspace-left">
          <button
            type="button"
            className="sp-icon-btn sp-desktop-only"
            title={explorerOpen ? 'Hide Explorer (Ctrl+B)' : 'Show Explorer (Ctrl+B)'}
            aria-label="Toggle file explorer"
            onClick={() => setExplorerOpen(v => !v)}
          >
            {explorerOpen ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
          </button>
          <button
            type="button"
            className="sp-icon-btn sp-mobile-only"
            title="Toggle Files"
            aria-label="Toggle mobile file explorer"
            onClick={() => setMobileExplorerOpen(v => !v)}
          >
            <FolderOpen size={14} /> Files
          </button>

          <span className="sp-release-chip">SCRATCHPAD · STUDIO</span>

          {renamingWs ? (
            <form
              className="sp-inline-form"
              onSubmit={e => {
                e.preventDefault()
                handleRenameWorkspace()
              }}
            >
              <input
                type="text"
                autoFocus
                className="sp-mini-input"
                value={renameWsDraft}
                onChange={e => setRenameWsDraft(e.target.value)}
                placeholder="Workspace name"
              />
              <button type="submit" className="sp-icon-btn is-accent" aria-label="Confirm rename">
                <Check size={13} />
              </button>
              <button type="button" className="sp-icon-btn" onClick={() => setRenamingWs(false)} aria-label="Cancel rename">
                <X size={13} />
              </button>
            </form>
          ) : (
            <select
              className="sp-select"
              aria-label="Select workspace"
              value={activeWorkspace.id}
              onChange={e => setState(prev => ({ ...prev, activeWorkspaceId: e.target.value }))}
            >
              {state.workspaces.map(ws => (
                <option key={ws.id} value={ws.id}>
                  {ws.name} ({ws.files.length})
                </option>
              ))}
            </select>
          )}

          <button type="button" className="sp-icon-btn" title="New Workspace" aria-label="New Workspace" onClick={() => setNewWsOpen(v => !v)}>
            <FolderPlus size={13} />
          </button>
          <button
            type="button"
            className="sp-icon-btn"
            title="Rename Workspace"
            aria-label="Rename Workspace"
            onClick={() => {
              setRenameWsDraft(activeWorkspace.name)
              setRenamingWs(true)
            }}
          >
            <Pencil size={13} />
          </button>
          <button
            type="button"
            className="sp-icon-btn is-danger"
            title="Delete Workspace"
            aria-label="Delete Workspace"
            disabled={state.workspaces.length <= 1}
            onClick={handleDeleteWorkspace}
          >
            <Trash2 size={13} />
          </button>
        </div>

        <div className="sp-workspace-right">
          {toast && <span className="sp-toast">{toast}</span>}
          <select
            className="sp-select sp-hide-sm"
            aria-label="New project from template"
            defaultValue=""
            onChange={e => {
              if (e.target.value) {
                handleApplyTemplate(e.target.value)
                e.target.value = ''
              }
            }}
          >
            <option value="">+ Template…</option>
            {WORKSPACE_TEMPLATES.map(t => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <button type="button" className="sp-icon-btn" onClick={() => fileInputRef.current?.click()} title="Import source file or workspace JSON">
            <Upload size={13} /> <span className="sp-hide-sm">Import</span>
          </button>
          <button type="button" className="sp-icon-btn" disabled={!activeFile} onClick={handleExportActiveFile} title="Export active file">
            <Download size={13} /> <span className="sp-hide-sm">Export</span>
          </button>
          <button type="button" className="sp-icon-btn" onClick={handleExportWorkspace} title="Export workspace JSON">
            <Save size={13} /> <span className="sp-hide-sm">Backup</span>
          </button>
        </div>
      </div>

      {/* Inline New Workspace Bar */}
      {newWsOpen && (
        <form
          className="sp-new-bar"
          onSubmit={e => {
            e.preventDefault()
            handleCreateWorkspace()
          }}
        >
          <input
            type="text"
            autoFocus
            className="sp-mini-input"
            value={newWsName}
            onChange={e => setNewWsName(e.target.value)}
            placeholder="New workspace name (e.g. DSA Notes, SQL Sandbox)…"
          />
          <button type="submit" className="sp-btn-cyan">Create Workspace</button>
          <button type="button" className="sp-icon-btn" onClick={() => setNewWsOpen(false)}>Cancel</button>
        </form>
      )}

      {/* B. Main IDE Body (Explorer + Editor Column) */}
      <div className={`sp-main${explorerOpen ? '' : ' is-explorer-collapsed'}`}>
        {/* File Explorer Sidebar */}
        <aside className={`sp-explorer${mobileExplorerOpen ? ' is-mobile-open' : ''}`} aria-label="File explorer">
          <div className="sp-explorer-head">
            <span>EXPLORER</span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="sp-icon-btn"
                title="New File"
                aria-label="New File"
                onClick={() => setNewFileOpen(v => !v)}
              >
                <FilePlus2 size={13} />
              </button>
              <button
                type="button"
                className="sp-icon-btn sp-mobile-only"
                aria-label="Close file explorer"
                onClick={() => setMobileExplorerOpen(false)}
              >
                <X size={13} />
              </button>
            </div>
          </div>

          {newFileOpen && (
            <form
              className="sp-new-file-form"
              onSubmit={e => {
                e.preventDefault()
                handleCreateFile()
              }}
            >
              <input
                type="text"
                autoFocus
                className="sp-mini-input"
                value={newFileName}
                onChange={e => setNewFileName(e.target.value)}
                placeholder="script.py, query.sql…"
              />
              <button type="submit" className="sp-icon-btn is-accent" aria-label="Create file">
                <Check size={13} />
              </button>
            </form>
          )}

          <div className="sp-file-list">
            {activeWorkspace.files.length === 0 ? (
              <div className="sp-empty-explorer">No files yet. Click + to create one.</div>
            ) : (
              activeWorkspace.files.map(file => {
                const isActive = activeFile?.id === file.id
                const isDirty = file.content !== file.initialContent
                return (
                  <div
                    key={file.id}
                    role="button"
                    tabIndex={0}
                    className={`sp-file-row${isActive ? ' is-active' : ''}`}
                    onClick={() => openFile(file.id)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') openFile(file.id)
                    }}
                  >
                    {renamingFileId === file.id ? (
                      <form
                        className="sp-inline-form"
                        style={{ flex: 1 }}
                        onSubmit={e => {
                          e.preventDefault()
                          handleRenameFile(file.id)
                        }}
                        onClick={e => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          autoFocus
                          className="sp-mini-input"
                          value={renameFileDraft}
                          onChange={e => setRenameFileDraft(e.target.value)}
                        />
                        <button type="submit" className="sp-icon-btn is-accent" aria-label="Save filename">
                          <Check size={12} />
                        </button>
                      </form>
                    ) : (
                      <>
                        <FileCode2 size={13} color={isActive ? '#00d5ff' : '#64748b'} style={{ flexShrink: 0 }} />
                        <span className="sp-file-name">{file.name}</span>
                        {isDirty && <span className="sp-dirty-dot" title="Modified draft" />}
                        <div className="sp-file-actions">
                          <button
                            type="button"
                            className="sp-tiny-btn"
                            title="Rename file"
                            aria-label={`Rename ${file.name}`}
                            onClick={e => {
                              e.stopPropagation()
                              setRenamingFileId(file.id)
                              setRenameFileDraft(file.name)
                            }}
                          >
                            <Pencil size={11} />
                          </button>
                          <button
                            type="button"
                            className="sp-tiny-btn is-danger"
                            title="Delete file"
                            aria-label={`Delete ${file.name}`}
                            onClick={e => handleDeleteFile(file.id, e)}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </aside>

        {/* Right Editor + Bottom Panel Column */}
        <div className="sp-editor-col">
          {/* File Tabs Bar */}
          <div className="sp-tabs-bar" role="tablist" aria-label="Open files">
            {openTabs.map(tabFile => {
              const isAct = activeFile?.id === tabFile.id
              const isDirty = tabFile.content !== tabFile.initialContent
              return (
                <div
                  key={tabFile.id}
                  role="tab"
                  aria-selected={isAct}
                  tabIndex={0}
                  className={`sp-tab${isAct ? ' is-active' : ''}`}
                  onClick={() => openFile(tabFile.id)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') openFile(tabFile.id)
                  }}
                >
                  <FileCode2 size={12} color={isAct ? '#00d5ff' : '#64748b'} />
                  <span>{tabFile.name}</span>
                  {isDirty && <span className="sp-dirty-dot" />}
                  <button
                    type="button"
                    className="sp-tab-close"
                    aria-label={`Close ${tabFile.name}`}
                    onClick={e => closeTab(tabFile.id, e)}
                  >
                    <X size={11} />
                  </button>
                </div>
              )
            })}
          </div>

          {/* Editor Toolbar */}
          <div className="sp-toolbar">
            <div className="sp-toolbar-group">
              <select
                className="sp-select sp-lang-select"
                aria-label="Select editor language"
                value={activeFile?.language ?? 'python'}
                disabled={!activeFile}
                onChange={e => handleLanguageChange(e.target.value as ScratchpadLangId)}
              >
                {SCRATCHPAD_LANGUAGES.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.label} ({l.ext})
                  </option>
                ))}
              </select>

              <button type="button" className="sp-icon-btn" title="Find (Ctrl+F)" aria-label="Find" disabled={!activeFile} onClick={() => editorRef.current?.openFind()}>
                <Search size={13} />
              </button>
              <button type="button" className="sp-icon-btn" title="Replace (Ctrl+H)" aria-label="Replace" disabled={!activeFile} onClick={() => editorRef.current?.openReplace()}>
                <Replace size={13} />
              </button>
              <button type="button" className="sp-icon-btn" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!activeFile} onClick={() => editorRef.current?.undo()}>
                <Undo2 size={13} />
              </button>
              <button type="button" className="sp-icon-btn" title="Redo (Ctrl+Y)" aria-label="Redo" disabled={!activeFile} onClick={() => editorRef.current?.redo()}>
                <Redo2 size={13} />
              </button>
            </div>

            <div className="sp-toolbar-group">
              {isRunning ? (
                <button
                  type="button"
                  className="sp-btn-stop"
                  title="Stop running worker"
                  aria-label="Stop execution"
                  onClick={handleStopCode}
                >
                  <Square size={12} fill="currentColor" /> Stop
                </button>
              ) : (
                <button
                  type="button"
                  className={`sp-btn-run${canRunActive ? '' : ' is-disabled'}`}
                  title={runDisabledReason}
                  aria-label={canRunActive ? `Run ${LANG_BY_ID[activeFile!.language].label} code` : runDisabledReason}
                  disabled={!canRunActive}
                  onClick={handleRunCode}
                >
                  <Play size={12} fill="currentColor" /> Run
                </button>
              )}

              {canPreviewActive && (
                <button
                  type="button"
                  className="sp-icon-btn is-accent"
                  title="Open live preview"
                  aria-label="Open preview"
                  onClick={() => {
                    setBottomOpen(true)
                    setBottomTab('preview')
                  }}
                >
                  <Eye size={13} /> <span className="sp-hide-sm">Preview</span>
                </button>
              )}
              {activeFile?.language === 'sql' && (
                <button
                  type="button"
                  className="sp-icon-btn"
                  title="Reset SQLite WASM database to seed tables"
                  aria-label="Reset SQL database"
                  onClick={() => void handleResetSqlDb()}
                >
                  <Database size={13} /> <span className="sp-hide-sm">Reset DB</span>
                </button>
              )}

              {onOpenAi && activeFile && (runStatus === 'error' || runStatus === 'timeout') && (
                <button
                  type="button"
                  className="sp-btn-stop"
                  title="Open AI Debug Doctor for the latest error"
                  onClick={() => {
                    const errText = outputEntries
                      .filter(e => e.level === 'error')
                      .map(e => e.text)
                      .join('\n')
                    const outText = outputEntries
                      .filter(e => e.level === 'log' || e.level === 'warn')
                      .map(e => e.text)
                      .join('\n')
                    onOpenAi({
                      filename: activeFile.name,
                      language: LANG_BY_ID[activeFile.language].label,
                      code: activeFile.content,
                      output: outText,
                      error: errText,
                      action: 'debug',
                      onApplyCode: next => handleContentChange(next),
                    })
                  }}
                >
                  <Sparkles size={12} /> Debug with AI
                </button>
              )}
              {onOpenAi && activeFile && (
                <button
                  type="button"
                  className="sp-icon-btn is-accent"
                  title="Open SALTICOR AI Developer Assistant"
                  aria-label="Open AI Assistant"
                  onClick={() => {
                    const errText = outputEntries
                      .filter(e => e.level === 'error')
                      .map(e => e.text)
                      .join('\n')
                    const outText = outputEntries
                      .filter(e => e.level === 'log' || e.level === 'warn')
                      .map(e => e.text)
                      .join('\n')
                    onOpenAi({
                      filename: activeFile.name,
                      language: LANG_BY_ID[activeFile.language].label,
                      code: activeFile.content,
                      output: outText,
                      error: errText,
                      action: 'explain',
                      onApplyCode: next => handleContentChange(next),
                    })
                  }}
                >
                  <Sparkles size={13} /> <span className="sp-hide-sm">AI</span>
                </button>
              )}

              <button type="button" className="sp-icon-btn" title="Copy code" aria-label="Copy code" disabled={!activeFile} onClick={() => void handleCopy()}>
                {copied ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                <span className="sp-hide-sm">{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button type="button" className="sp-icon-btn" title="Paste into editor" aria-label="Paste" disabled={!activeFile} onClick={() => void handlePaste()}>
                <ClipboardPaste size={13} />
              </button>
              <button type="button" className="sp-icon-btn" title="Format Document (Shift+Alt+F)" aria-label="Format" disabled={!activeFile} onClick={() => editorRef.current?.format()}>
                <Sparkles size={13} /> <span className="sp-hide-sm">Format</span>
              </button>
              <button type="button" className="sp-icon-btn" title="Reset file to template" aria-label="Reset file" disabled={!activeFile} onClick={handleResetFile}>
                <RotateCcw size={13} />
              </button>
              <button
                type="button"
                className={`sp-icon-btn${wordWrap ? ' is-accent' : ''}`}
                title="Toggle Word Wrap"
                aria-label="Toggle Word Wrap"
                onClick={() => setWordWrap(v => !v)}
              >
                <WrapText size={13} />
              </button>
              <button
                type="button"
                className={`sp-icon-btn${minimapEnabled ? ' is-accent' : ''}`}
                title="Toggle Minimap"
                aria-label="Toggle Minimap"
                onClick={() => setMinimapEnabled(v => !v)}
              >
                <MapIcon size={13} />
              </button>
              <button
                type="button"
                className="sp-icon-btn"
                title={bottomOpen ? 'Hide Panel (Ctrl+J)' : 'Show Panel (Ctrl+J)'}
                aria-label="Toggle bottom panel"
                onClick={() => setBottomOpen(v => !v)}
              >
                {bottomOpen ? <PanelBottomClose size={13} /> : <PanelBottomOpen size={13} />}
              </button>
            </div>
          </div>

          {/* Monaco Editor Surface */}
          <div className="sp-monaco-wrap">
            {activeFile ? (
              <ScratchpadEditor
                ref={editorRef}
                fileId={`${activeWorkspace.id}:${activeFile.id}`}
                language={activeFile.language}
                value={activeFile.content}
                tabSize={activeLangMeta.tabSize}
                minimapEnabled={minimapEnabled}
                wordWrap={wordWrap}
                onChange={handleContentChange}
                onCursorChange={setCursor}
                onSaveShortcut={forceSave}
                onRunShortcut={handleRunCode}
              />
            ) : (
              <div className="sp-empty-editor">
                <FileCode2 size={32} color="#334155" />
                <div>No file open in <strong>{activeWorkspace.name}</strong>.</div>
                <button type="button" className="sp-btn-cyan" onClick={() => setNewFileOpen(true)}>
                  <FilePlus2 size={14} /> Create New File
                </button>
              </div>
            )}
          </div>

          {/* Resizable Bottom Panel (Terminal / Output / Problems Layout Only) */}
          {bottomOpen && (
            <>
              <div
                className="sp-resizer"
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize bottom panel"
                onPointerDown={e => {
                  draggingRef.current = { startY: e.clientY, startH: bottomHeight }
                }}
              />
              <div className="sp-bottom-panel" style={{ height: bottomHeight }}>
                <div className="sp-bottom-tabs">
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className={`sp-bottom-tab${bottomTab === 'terminal' ? ' is-selected' : ''}`}
                      onClick={() => setBottomTab('terminal')}
                    >
                      <Terminal size={12} /> Terminal
                    </button>
                    <button
                      type="button"
                      className={`sp-bottom-tab${bottomTab === 'output' ? ' is-selected' : ''}`}
                      onClick={() => setBottomTab('output')}
                    >
                      Output
                    </button>
                    <button
                      type="button"
                      className={`sp-bottom-tab${bottomTab === 'preview' ? ' is-selected' : ''}`}
                      onClick={() => setBottomTab('preview')}
                    >
                      <Eye size={12} /> Preview
                    </button>
                    <button
                      type="button"
                      className={`sp-bottom-tab${bottomTab === 'problems' ? ' is-selected' : ''}`}
                      onClick={() => setBottomTab('problems')}
                    >
                      <AlertCircle size={12} /> Problems <span className="sp-zero-chip">0</span>
                    </button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {runStatus !== 'idle' && bottomTab === 'output' && (
                      <span className={`sp-run-pill is-${runStatus}`}>
                        {runStatus === 'loading'
                          ? 'LOADING'
                          : runStatus === 'running'
                          ? 'RUNNING'
                          : runStatus === 'completed'
                          ? 'DONE'
                          : runStatus === 'timeout'
                          ? 'TIMEOUT'
                          : runStatus === 'stopped'
                          ? 'STOPPED'
                          : 'ERROR'}
                      </span>
                    )}
                    {bottomTab === 'output' && (
                      <button
                        type="button"
                        className="sp-icon-btn"
                        style={{ height: 24, padding: '0 8px', fontSize: 11, whiteSpace: 'nowrap' }}
                        onClick={handleClearOutput}
                        aria-label="Clear output"
                        title="Clear Output"
                      >
                        <Trash2 size={11} /> Clear Output
                      </button>
                    )}
                    <button type="button" className="sp-tiny-btn" onClick={() => setBottomOpen(false)} aria-label="Close bottom panel">
                      <X size={13} />
                    </button>
                  </div>
                </div>

                <div className="sp-bottom-body" style={bottomTab === 'preview' ? { padding: 0 } : undefined}>
                  {bottomTab === 'terminal' && (
                    <div className="sp-panel-note">
                      <span style={{ color: '#00d5ff' }}>salticor@{activeWorkspace.name.toLowerCase().replace(/\s+/g, '-')}:~$</span>{' '}
                      <span style={{ color: '#94a3b8' }}>Runtime: {runtimeSpec.runtimeLabel}. {runtimeSpec.note} Browser-side execution is a learning environment, not a hardened server sandbox.</span>
                    </div>
                  )}
                  {bottomTab === 'preview' && (
                    <PreviewPanel activeFile={activeFile} workspaceFiles={activeWorkspace.files} />
                  )}
                  {bottomTab === 'output' && (
                    outputEntries.length === 0 && sqlTables.length === 0 ? (
                      <div className="sp-panel-note" style={{ color: '#94a3b8' }}>
                        {!canRunActive && activeFile ? (
                          <span>
                            <strong style={{ color: '#fcd34d' }}>{runtimeSpec.runtimeLabel}:</strong> {runtimeSpec.note}
                          </span>
                        ) : (
                          <span>
                            Ready ({runtimeSpec.runtimeLabel}). Click <strong style={{ color: '#6ee7b7' }}>Run</strong> (Ctrl+Enter) to execute your active file.
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="sp-output-list" role="log" aria-live="polite">
                        {activeFile?.language === 'sql' && sqlSchema.length > 0 && (
                          <div className="sp-sql-meta">
                            <span>SQLite (WASM) Tables: <strong style={{ color: '#00d5ff' }}>{sqlSchema.join(', ')}</strong></span>
                            <span>Note: SQLite syntax — PG/MySQL specifics may differ.</span>
                          </div>
                        )}
                        {outputEntries.map(entry => (
                          <div key={entry.id} className={`sp-output-row is-${entry.level}`}>
                            <span className="sp-output-time">{entry.timestamp}</span>
                            <span className="sp-output-level">
                              {entry.level === 'system' ? 'SYS' : entry.level.toUpperCase()}
                            </span>
                            <pre className="sp-output-text">{entry.text}</pre>
                          </div>
                        ))}
                        {sqlTables.map((tbl, tIdx) => (
                          <div key={tIdx} style={{ overflow: 'auto', marginTop: 6, borderRadius: 6, border: '1px solid #223047' }}>
                            <table className="sp-data-table">
                              <thead>
                                <tr>
                                  {tbl.columns.map((c, ci) => (
                                    <th key={ci}>{c}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {tbl.values.map((row, ri) => (
                                  <tr key={ri}>
                                    {row.map((val, ci) => (
                                      <td key={ci}>{val === null ? 'NULL' : String(val)}</td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ))}
                        {runSummary && (
                          <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>{runSummary}</div>
                        )}
                      </div>
                    )
                  )}
                  {bottomTab === 'problems' && (
                    <div className="sp-panel-note" style={{ color: '#6ee7b7' }}>
                      No problems detected in the workspace layout. Syntax diagnostics appear inline inside Monaco Editor.
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Editor Status Bar */}
          <footer className="sp-status-bar" aria-label="Editor status bar">
            <div className="sp-status-left">
              <span className="sp-status-pill is-brand">{activeWorkspace.name}</span>
              <span className="sp-status-item">{saveLabel}</span>
            </div>
            <div className="sp-status-right">
              <span className="sp-status-item">
                Ln {cursor.line}, Col {cursor.col}
                {cursor.selectionLen > 0 ? ` (${cursor.selectionLen} selected)` : ''}
              </span>
              <span className="sp-status-item sp-hide-sm">Spaces: {activeLangMeta.tabSize}</span>
              <span className="sp-status-item sp-hide-sm">UTF-8</span>
              <span className="sp-status-item sp-hide-sm">LF</span>
              <span className="sp-status-pill is-lang">{activeLangMeta.label}</span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  )
}
