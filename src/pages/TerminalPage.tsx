import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type UIEvent } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  Monitor,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { Practice3DShell } from '../components/Practice3DShell'
import { CyberTerminal, type TerminalLogEntry } from '../components/CyberTerminal'
import { StudioAiPanel } from '../components/StudioAiPanel'
import { createInitialTerminalState, type TerminalState } from '../lib/cyberTerminal'
import {
  buildBundledHtmlPreview,
  downloadSingleFile,
  exportWorkspaceJson,
  IDE_HOME,
  importFilesFromInput,
  loadIdeWorkspace,
  openDeviceFolder,
  resetStarterFile,
  saveIdeWorkspace,
  saveProjectToDeviceFolder,
  supportsDirectoryPicker,
} from '../lib/ideWorkspace'
import { runCompiledLanguage, runJavaScriptCode, runPythonCode } from '../lib/codeRunner'
import { getFileBadge, highlightCode } from '../lib/syntaxHighlight'

type MobilePane = 'files' | 'editor' | 'preview' | 'terminal' | 'ai'
type CreateModalState = { kind: 'file' | 'folder'; parent: string; name: string; err: string } | null

const PROJECTS_ROOT = `${IDE_HOME}/projects`

function FileTypeDot({ path }: { path: string }) {
  const b = getFileBadge(path)
  return (
    <span
      className="ps-mono"
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        minWidth: 18,
        height: 16,
        padding: '0 3px',
        borderRadius: 3,
        fontSize: 9.5,
        fontWeight: 700,
        color: b.color,
        background: 'rgba(255,255,255,0.04)',
        border: `1px solid ${b.color}40`,
        flexShrink: 0,
      }}
    >
      {b.label}
    </span>
  )
}

export function TerminalPage() {
  const [liteMode, setLiteMode] = useState(false)
  const [workspace, setWorkspace] = useState<TerminalState>(() => loadIdeWorkspace(createInitialTerminalState()))
  const [openTabs, setOpenTabs] = useState<string[]>([])
  const [currentFile, setCurrentFile] = useState<string>('')
  const [dirtyFiles, setDirtyFiles] = useState<Record<string, boolean>>({})
  const [saveNote, setSaveNote] = useState('')
  const [running, setRunning] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [showAi, setShowAi] = useState(false)
  const [termCollapsed, setTermCollapsed] = useState(false)
  const [showLabFiles, setShowLabFiles] = useState(false)
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop')
  const [previewRev, setPreviewRev] = useState(0)
  const [mobilePane, setMobilePane] = useState<MobilePane>('editor')
  const [collapsedDirs, setCollapsedDirs] = useState<Record<string, boolean>>({})
  const [createModal, setCreateModal] = useState<CreateModalState>(null)

  const [dirHandle, setDirHandle] = useState<FileSystemDirectoryHandle | null>(null)
  const [linkedFolderName, setLinkedFolderName] = useState<string | null>(null)
  const [extLogs, setExtLogs] = useState<TerminalLogEntry[]>([])
  const logSeqRef = useRef(10000)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const hlPreRef = useRef<HTMLPreElement | null>(null)
  const linePreRef = useRef<HTMLPreElement | null>(null)

  const pushLog = (text: string, prompt?: string) => {
    setExtLogs(prev => [...prev, { id: logSeqRef.current++, prompt, text }])
  }

  useEffect(() => {
    saveIdeWorkspace(workspace)
  }, [workspace])

  const fileNode = workspace.fs[currentFile]
  const currentContent = fileNode && fileNode.type === 'file' ? fileNode.content : ''
  const lineCount = Math.max(1, currentContent.split('\n').length)
  const highlightedHtml = useMemo(() => highlightCode(currentContent, currentFile), [currentContent, currentFile])

  const projectRoot = useMemo(() => {
    const parts = currentFile.split('/')
    const idx = parts.indexOf('projects')
    if (idx !== -1 && parts[idx + 1]) return parts.slice(0, idx + 2).join('/')
    return `${PROJECTS_ROOT}/hello-web`
  }, [currentFile])

  const previewDoc = useMemo(
    () => buildBundledHtmlPreview(workspace.fs, `${projectRoot}/index.html`),
    [workspace.fs, projectRoot, previewRev],
  )

  const availableFolders = useMemo(() => {
    const root = showLabFiles ? IDE_HOME : PROJECTS_ROOT
    return Object.keys(workspace.fs)
      .filter(k => workspace.fs[k].type === 'dir' && (k === root || k.startsWith(`${root}/`)))
      .sort()
  }, [workspace.fs, showLabFiles])

  const treeEntries = useMemo(() => {
    const root = showLabFiles ? IDE_HOME : PROJECTS_ROOT
    const all = Object.keys(workspace.fs)
      .filter(k => k.startsWith(`${root}/`))
      .sort()
    return all.filter(p => {
      let cur = p.slice(0, p.lastIndexOf('/'))
      while (cur.length > root.length) {
        if (collapsedDirs[cur]) return false
        cur = cur.slice(0, cur.lastIndexOf('/'))
      }
      return true
    })
  }, [workspace.fs, collapsedDirs, showLabFiles])

  const openFile = (fullPath: string) => {
    const node = workspace.fs[fullPath]
    if (!node || node.type !== 'file') return
    setCurrentFile(fullPath)
    setOpenTabs(prev => (prev.includes(fullPath) ? prev : [...prev, fullPath]))
    setMobilePane('editor')
  }

  const closeTab = (fullPath: string) => {
    setOpenTabs(prev => {
      const next = prev.filter(p => p !== fullPath)
      if (currentFile === fullPath) setCurrentFile(next[next.length - 1] ?? '')
      return next
    })
  }

  const updateCurrentContent = (val: string) => {
    if (!currentFile) return
    setWorkspace(prev => ({
      ...prev,
      fs: { ...prev.fs, [currentFile]: { type: 'file', mode: '-rw-r--r--', content: val } },
    }))
    setDirtyFiles(prev => ({ ...prev, [currentFile]: true }))
  }

  const handleSave = () => {
    const ok = saveIdeWorkspace(workspace)
    setDirtyFiles(prev => ({ ...prev, [currentFile]: false }))
    setPreviewRev(r => r + 1)
    setSaveNote(ok ? 'Saved' : 'Quota full')
    setTimeout(() => setSaveNote(''), 1500)
  }

  const handleEditorScroll = (e: UIEvent<HTMLTextAreaElement>) => {
    if (hlPreRef.current) {
      hlPreRef.current.scrollTop = e.currentTarget.scrollTop
      hlPreRef.current.scrollLeft = e.currentTarget.scrollLeft
    }
    if (linePreRef.current) {
      linePreRef.current.scrollTop = e.currentTarget.scrollTop
    }
  }

  const handleEditorKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      handleSave()
    } else if (e.key === 'Tab') {
      e.preventDefault()
      const el = e.currentTarget
      const start = el.selectionStart
      const end = el.selectionEnd
      const next = `${currentContent.slice(0, start)}  ${currentContent.slice(end)}`
      updateCurrentContent(next)
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2
      })
    }
  }

  const openCreateModal = (kind: 'file' | 'folder', parentOverride?: string) => {
    const fallbackParent =
      currentFile && currentFile.startsWith(`${PROJECTS_ROOT}/`)
        ? currentFile.slice(0, currentFile.lastIndexOf('/'))
        : PROJECTS_ROOT
    setCreateModal({ kind, parent: parentOverride ?? fallbackParent, name: '', err: '' })
  }

  const submitCreateModal = (e: FormEvent) => {
    e.preventDefault()
    if (!createModal) return
    const cleanName = createModal.name.trim().replace(/^\/+|\/+$/g, '').replace(/\\/g, '/')
    if (!cleanName) {
      setCreateModal({ ...createModal, err: 'Please enter a valid name.' })
      return
    }
    const target = `${createModal.parent}/${cleanName}`
    if (workspace.fs[target]) {
      setCreateModal({ ...createModal, err: `"${cleanName}" already exists in this folder.` })
      return
    }
    const fsCopy = { ...workspace.fs }
    const segs = target.split('/')
    for (let i = 1; i < segs.length - 1; i++) {
      const dir = segs.slice(0, i + 1).join('/')
      if (dir && !fsCopy[dir]) fsCopy[dir] = { type: 'dir', mode: 'drwxr-xr-x' }
    }
    fsCopy[target] =
      createModal.kind === 'folder'
        ? { type: 'dir', mode: 'drwxr-xr-x' }
        : { type: 'file', mode: '-rw-r--r--', content: '' }

    setWorkspace(prev => ({ ...prev, fs: fsCopy }))
    setCollapsedDirs(prev => ({ ...prev, [createModal.parent]: false }))
    if (createModal.kind === 'file') openFile(target)
    setCreateModal(null)
  }

  const handleDeleteNode = (fullPath: string) => {
    if (!window.confirm(`Delete ${fullPath.replace(IDE_HOME, '~')}?`)) return
    setWorkspace(prev => {
      const copy = { ...prev.fs }
      for (const k of Object.keys(copy)) {
        if (k === fullPath || k.startsWith(`${fullPath}/`)) delete copy[k]
      }
      return { ...prev, fs: copy }
    })
    closeTab(fullPath)
  }

  const handleOpenDeviceFolder = async () => {
    if (!supportsDirectoryPicker()) {
      fileInputRef.current?.click()
      return
    }
    try {
      const res = await openDeviceFolder(workspace.fs)
      setDirHandle(res.handle)
      setLinkedFolderName(res.folderName)
      setWorkspace(prev => ({ ...prev, fs: res.fs }))
      pushLog(`Linked device folder "${res.folderName}" (${res.importedCount} files imported).`)
    } catch {
      // Cancelled
    }
  }

  const handleSaveToDeviceFolder = async () => {
    if (!dirHandle) {
      exportWorkspaceJson(workspace.fs)
      pushLog('Exported workspace JSON (link a device folder on Chrome/Edge to write directly).')
      return
    }
    try {
      const count = await saveProjectToDeviceFolder(dirHandle, workspace.fs, `${PROJECTS_ROOT}/${linkedFolderName}`)
      pushLog(`Saved ${count} file(s) directly to device folder "${linkedFolderName}".`)
    } catch {
      pushLog('Could not write to device folder. Re-open folder to grant permission.')
    }
  }

  const handleRunCurrent = async () => {
    if (!currentFile || running) return
    const ext = currentFile.split('.').pop()?.toLowerCase() ?? ''
    setTermCollapsed(false)
    if (ext === 'html' || ext === 'css') {
      setShowPreview(true)
      setPreviewRev(r => r + 1)
      setMobilePane('preview')
      pushLog(`Preview refreshed for ${currentFile.split('/').pop()}.`, 'preview')
      return
    }
    setRunning(true)
    setMobilePane('terminal')
    try {
      if (ext === 'js') {
        const res = runJavaScriptCode(currentContent)
        pushLog([res.stdout, res.stderr].filter(Boolean).join('\n') || '(finished)', `node ${currentFile.split('/').pop()}`)
      } else if (ext === 'py') {
        const res = await runPythonCode(currentContent, msg => pushLog(msg))
        pushLog([res.stdout, res.stderr].filter(Boolean).join('\n') || '(finished)', `python ${currentFile.split('/').pop()}`)
      } else if (ext === 'c' || ext === 'cpp' || ext === 'java') {
        const cmdName = ext === 'c' ? 'gcc' : ext === 'cpp' ? 'g++' : 'java'
        pushLog(`Compiling via remote sandbox (${cmdName})…`)
        const res = await runCompiledLanguage(ext, currentContent, '')
        pushLog([res.stdout, res.stderr].filter(Boolean).join('\n') || '(finished)', `${cmdName} ${currentFile.split('/').pop()}`)
      } else {
        pushLog(`No runner for .${ext} files. Supported: html, css, js, py, c, cpp, java.`)
      }
    } finally {
      setRunning(false)
    }
  }

  const openPreviewNewTab = () => {
    const blob = new Blob([previewDoc], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener,noreferrer')
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  }

  return (
    <Practice3DShell liteMode={liteMode}>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        style={{ display: 'none' }}
        webkitdirectory=""
        onChange={async e => {
          if (!e.target.files?.length) return
          const res = await importFilesFromInput(e.target.files, workspace.fs)
          setWorkspace(prev => ({ ...prev, fs: res.fs }))
          if (res.firstPath) openFile(res.firstPath)
          pushLog(`Imported ${res.count} file(s) from device.`)
          e.target.value = ''
        }}
      />

      {/* Top IDE Control Bar */}
      <div className="ps-controlbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
          <span style={{ fontWeight: 600, color: '#f4f4f5' }}>SALTICOR Studio</span>
          <span className="ps-badge">{linkedFolderName ? `Device Folder: ${linkedFolderName}` : 'Browser Local Storage'}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => void handleOpenDeviceFolder()}>
            <FolderOpen size={13} /> Open Folder
          </button>
          <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => void handleSaveToDeviceFolder()}>
            <Save size={13} /> Save to Folder
          </button>
          <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => fileInputRef.current?.click()}>
            <Upload size={13} /> Import
          </button>
          <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => exportWorkspaceJson(workspace.fs)}>
            <Download size={13} /> Export JSON
          </button>
        </div>
      </div>

      {/* Mobile Pane Switcher */}
      <div className="ps-mobile-pane-switch">
        {(['files', 'editor', 'preview', 'terminal', 'ai'] as const).map(p => (
          <button key={p} type="button" className={`ps-mobile-pane-btn${mobilePane === p ? ' is-current' : ''}`} onClick={() => setMobilePane(p)}>
            {p === 'ai' ? 'AI' : p[0].toUpperCase() + p.slice(1)}
          </button>
        ))}
      </div>

      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: showPreview || showAi ? '248px minmax(0, 1fr) 360px' : '248px minmax(0, 1fr)',
          minHeight: 'calc(100vh - 104px)',
        }}
        className="ps-studio-grid"
      >
        <style>{`
          @media (max-width: 1023px) {
            .ps-studio-grid { grid-template-columns: 1fr !important; }
            .ps-hide-mob { display: none !important; }
          }
        `}</style>

        {/* Left Clean File Explorer */}
        <aside
          className={mobilePane !== 'files' ? 'ps-hide-mob' : ''}
          style={{ background: '#0c0e12', borderRight: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', minHeight: 0 }}
        >
          <div style={{ padding: '10px 10px 10px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#a1a1aa', letterSpacing: '0.06em' }}>PROJECTS</span>
            <div style={{ display: 'flex', gap: 2 }}>
              <button type="button" className="ps-ghost-btn" style={{ height: 24, padding: '0 5px' }} onClick={() => openCreateModal('file')} title="New File">
                <FilePlus2 size={13} />
              </button>
              <button type="button" className="ps-ghost-btn" style={{ height: 24, padding: '0 5px' }} onClick={() => openCreateModal('folder')} title="New Folder">
                <FolderPlus size={13} />
              </button>
              <button
                type="button"
                className="ps-ghost-btn"
                style={{ height: 24, padding: '0 6px', fontSize: 10.5, color: showLabFiles ? '#38bdf8' : '#71717a' }}
                onClick={() => setShowLabFiles(v => !v)}
                title="Show/Hide CTF Lab Files"
              >
                {showLabFiles ? 'Hide Lab' : 'Lab Files'}
              </button>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
            {treeEntries.map(fullPath => {
              const node = workspace.fs[fullPath]
              const root = showLabFiles ? IDE_HOME : PROJECTS_ROOT
              const rel = fullPath.slice(root.length + 1)
              const depth = rel.split('/').length - 1
              const name = fullPath.split('/').pop() || fullPath
              const isSelected = fullPath === currentFile
              return (
                <div
                  key={fullPath}
                  className="ps-tree-row"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: `5px 8px 5px ${10 + depth * 12}px`,
                    background: isSelected ? '#14171d' : 'transparent',
                    color: isSelected ? '#f4f4f5' : '#a1a1aa',
                    fontSize: 12.5,
                    cursor: 'pointer',
                  }}
                  onClick={() => {
                    if (node.type === 'dir') setCollapsedDirs(prev => ({ ...prev, [fullPath]: !prev[fullPath] }))
                    else openFile(fullPath)
                  }}
                >
                  {node.type === 'dir' ? (
                    <>
                      {collapsedDirs[fullPath] ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                      <Folder size={13} color="#38bdf8" />
                    </>
                  ) : (
                    <FileTypeDot path={fullPath} />
                  )}
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: node.type === 'dir' ? 600 : 400 }}>
                    {name}
                  </span>
                  <div className="ps-tree-actions" style={{ display: 'flex', gap: 2, opacity: 0, transition: 'opacity 120ms ease' }}>
                    {node.type === 'dir' && (
                      <>
                        <button type="button" className="ps-ghost-btn" style={{ height: 20, padding: '0 3px' }} title="New File here" onClick={e => { e.stopPropagation(); openCreateModal('file', fullPath) }}>
                          <FilePlus2 size={11} />
                        </button>
                        <button type="button" className="ps-ghost-btn" style={{ height: 20, padding: '0 3px' }} title="New Folder here" onClick={e => { e.stopPropagation(); openCreateModal('folder', fullPath) }}>
                          <FolderPlus size={11} />
                        </button>
                      </>
                    )}
                    {fullPath.startsWith(`${PROJECTS_ROOT}/`) && (
                      <button type="button" className="ps-ghost-btn" style={{ height: 20, padding: '0 3px', color: '#fb7185' }} title="Delete" onClick={e => { e.stopPropagation(); handleDeleteNode(fullPath) }}>
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </aside>

        {/* Center Editor + Integrated Terminal */}
        <section className={mobilePane !== 'editor' && mobilePane !== 'terminal' ? 'ps-hide-mob' : ''} style={{ display: 'flex', flexDirection: 'column', minWidth: 0, background: '#09090b' }}>
          {/* Tabs + Toolbar */}
          <div className={mobilePane === 'terminal' ? 'ps-hide-mob' : ''} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.08)', background: '#0c0e12', overflowX: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'stretch' }}>
              {openTabs.map(p => {
                const name = p.split('/').pop() || p
                const sel = p === currentFile
                return (
                  <div
                    key={p}
                    onClick={() => setCurrentFile(p)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '8px 11px',
                      cursor: 'pointer',
                      fontSize: 12.5,
                      color: sel ? '#f4f4f5' : '#71717a',
                      background: sel ? '#111318' : 'transparent',
                      borderRight: '1px solid rgba(255,255,255,0.06)',
                      borderTop: sel ? '2px solid #e11d48' : '2px solid transparent',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <FileTypeDot path={p} />
                    <span>{name}{dirtyFiles[p] ? ' •' : ''}</span>
                    <button type="button" onClick={e => { e.stopPropagation(); closeTab(p) }} style={{ background: 'none', border: 'none', color: '#71717a', cursor: 'pointer', padding: 0, display: 'inline-flex' }} aria-label={`Close ${name}`}>
                      <X size={12} />
                    </button>
                  </div>
                )
              })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px', flexShrink: 0 }}>
              {saveNote && <span style={{ fontSize: 11.5, color: '#34d399' }}>{saveNote}</span>}
              <button type="button" className="ps-btn ps-btn-primary ps-btn-sm" disabled={running || !currentFile} onClick={() => void handleRunCurrent()}>
                <Play size={12} /> {running ? 'Running…' : 'Run'}
              </button>
              <button
                type="button"
                className="ps-btn ps-btn-secondary ps-btn-sm"
                onClick={() => {
                  setShowPreview(v => !v)
                  if (!showPreview) setShowAi(false)
                }}
              >
                <Eye size={12} /> Preview
              </button>
              <button
                type="button"
                className="ps-btn ps-btn-secondary ps-btn-sm"
                style={{ borderColor: showAi ? 'rgba(225,29,72,0.55)' : undefined, color: showAi ? '#f4f4f5' : undefined }}
                onClick={() => {
                  setShowAi(v => !v)
                  if (!showAi) setShowPreview(false)
                }}
              >
                <Sparkles size={12} color="#e11d48" /> AI
              </button>
              <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={handleSave}>
                <Save size={12} /> Save
              </button>
              <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => currentFile && downloadSingleFile(currentFile, currentContent)} title="Download file">
                <Download size={12} />
              </button>
              <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => setWorkspace(prev => ({ ...prev, fs: resetStarterFile(prev.fs, currentFile) }))} title="Reset starter">
                <RotateCcw size={12} />
              </button>
            </div>
          </div>

          {/* Synced Syntax-Highlighted Overlay Editor OR Clean Empty Placeholder */}
          <div className={mobilePane === 'terminal' ? 'ps-hide-mob' : ''} style={{ flex: 1, display: 'flex', minHeight: 240, background: '#111318', overflow: 'hidden' }}>
            {!currentFile || !fileNode || fileNode.type !== 'file' ? (
              <div style={{ flex: 1, display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center', color: '#71717a', fontSize: 13.5 }}>
                <div style={{ display: 'grid', gap: 10, justifyItems: 'center' }}>
                  <span>Select a file or click + File inside your folder to start coding</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => openCreateModal('file')}>
                      <FilePlus2 size={13} /> New File
                    </button>
                    <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => openCreateModal('folder')}>
                      <FolderPlus size={13} /> New Folder
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <pre
                  ref={linePreRef}
                  aria-hidden="true"
                  className="ps-mono"
                  style={{
                    margin: 0,
                    padding: '14px 10px 14px 12px',
                    background: '#0c0e12',
                    borderRight: '1px solid rgba(255,255,255,0.06)',
                    color: '#52525b',
                    fontSize: 13,
                    lineHeight: 1.65,
                    textAlign: 'right',
                    userSelect: 'none',
                    overflow: 'hidden',
                    minWidth: 40,
                  }}
                >
                  {Array.from({ length: lineCount }, (_, i) => i + 1).join('\n')}
                </pre>

                <div className="ps-hl-wrap">
                  <pre
                    ref={hlPreRef}
                    aria-hidden="true"
                    className="ps-hl-pre"
                    dangerouslySetInnerHTML={{ __html: `${highlightedHtml}\n` }}
                  />
                  <textarea
                    value={currentContent}
                    onChange={e => updateCurrentContent(e.target.value)}
                    onScroll={handleEditorScroll}
                    onKeyDown={handleEditorKeyDown}
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-label="Code editor"
                    className="ps-hl-textarea"
                  />
                </div>
              </>
            )}
          </div>

          {/* Integrated Colored Terminal */}
          <div className={mobilePane === 'editor' ? 'ps-hide-mob' : ''} style={{ height: termCollapsed ? 38 : 270, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', transition: 'height 160ms ease' }}>
            <CyberTerminal
              liteMode={liteMode}
              onToggleLiteMode={() => setLiteMode(v => !v)}
              controlledState={workspace}
              onStateChange={setWorkspace}
              externalLogs={extLogs}
              onClearExternalLogs={() => setExtLogs([])}
              collapsed={termCollapsed}
              onToggleCollapse={() => setTermCollapsed(v => !v)}
            />
          </div>
        </section>

        {/* Right Live Preview OR AI Assistant Pane */}
        {(showPreview || showAi || mobilePane === 'ai') && (
          <aside className={mobilePane !== 'preview' && mobilePane !== 'ai' ? 'ps-hide-mob' : ''} style={{ background: '#0e1014', borderLeft: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', minHeight: 360 }}>
            {showAi || mobilePane === 'ai' ? (
              <StudioAiPanel
                filePath={currentFile}
                codeContext={currentContent}
                onInsertCode={code => {
                  if (!currentFile) return
                  updateCurrentContent(code)
                }}
              />
            ) : (
              <>
                <div style={{ padding: '7px 10px', background: '#0c0e12', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span className="ps-mono" style={{ fontSize: 11.5, color: '#a1a1aa' }}>Preview</span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button type="button" className="ps-ghost-btn" style={{ height: 26 }} onClick={() => setPreviewRev(r => r + 1)} title="Refresh preview"><RefreshCw size={12} /></button>
                    <button type="button" className="ps-ghost-btn" style={{ height: 26, color: previewMode === 'desktop' ? '#f4f4f5' : '#71717a' }} onClick={() => setPreviewMode('desktop')} title="Desktop width"><Monitor size={12} /></button>
                    <button type="button" className="ps-ghost-btn" style={{ height: 26, color: previewMode === 'mobile' ? '#f4f4f5' : '#71717a' }} onClick={() => setPreviewMode('mobile')} title="Mobile width"><Smartphone size={12} /></button>
                    <button type="button" className="ps-ghost-btn" style={{ height: 26 }} onClick={openPreviewNewTab} title="Open in new tab"><ExternalLink size={12} /></button>
                  </div>
                </div>
                <div style={{ flex: 1, display: 'grid', placeItems: 'center', background: '#09090b', padding: previewMode === 'mobile' ? 12 : 0 }}>
                  <iframe
                    key={previewRev}
                    title="SALTICOR Studio Live Preview"
                    sandbox="allow-scripts"
                    srcDoc={previewDoc}
                    style={{ width: previewMode === 'mobile' ? 360 : '100%', maxWidth: '100%', height: '100%', minHeight: 360, border: previewMode === 'mobile' ? '1px solid rgba(255,255,255,0.12)' : 'none', borderRadius: previewMode === 'mobile' ? 12 : 0, background: '#ffffff' }}
                  />
                </div>
              </>
            )}
          </aside>
        )}
      </div>

      {/* Inline New File / Folder Modal with Location Picker */}
      {createModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Create new ${createModal.kind}`}
          onClick={() => setCreateModal(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 95, display: 'grid', placeItems: 'center', padding: 16 }}
        >
          <form
            onSubmit={submitCreateModal}
            onClick={e => e.stopPropagation()}
            className="ps-card"
            style={{ width: 'min(100%, 400px)', padding: 18, display: 'grid', gap: 12 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#f4f4f5' }}>
                New {createModal.kind === 'folder' ? 'Folder' : 'File'}
              </span>
              <button type="button" className="ps-ghost-btn" style={{ height: 24, padding: '0 4px' }} onClick={() => setCreateModal(null)}>
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'grid', gap: 5 }}>
              <label style={{ fontSize: 12, color: '#a1a1aa' }}>
                {createModal.kind === 'folder' ? 'Save in Browser Workspace' : 'Location'}
              </label>
              <select
                className="ps-select"
                value={createModal.parent}
                onChange={e => setCreateModal({ ...createModal, parent: e.target.value, err: '' })}
              >
                {availableFolders.map(folder => (
                  <option key={folder} value={folder}>
                    {folder.replace(IDE_HOME, '~')}
                  </option>
                ))}
              </select>
            </div>

            {createModal.kind === 'folder' && (
              <div style={{ display: 'grid', gap: 6 }}>
                <button
                  type="button"
                  className="ps-btn ps-btn-secondary ps-btn-sm"
                  onClick={() => {
                    setCreateModal(null)
                    void handleOpenDeviceFolder()
                  }}
                >
                  <FolderOpen size={13} /> Choose Device Folder (Save Directly)
                </button>
                {!supportsDirectoryPicker() && (
                  <div style={{ fontSize: 11.5, color: '#a1a1aa', lineHeight: 1.45 }}>
                    Your browser restricts direct folder picking — project saves locally in browser. Use Export JSON / Download File to save to phone storage.
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'grid', gap: 5 }}>
              <label style={{ fontSize: 12, color: '#a1a1aa' }}>Name</label>
              <input
                type="text"
                autoFocus
                className="ps-input ps-mono"
                value={createModal.name}
                onChange={e => setCreateModal({ ...createModal, name: e.target.value, err: '' })}
                placeholder={createModal.kind === 'folder' ? 'my-project' : 'app.js'}
                style={{ padding: '0 10px' }}
              />
            </div>

            {createModal.err && (
              <div style={{ fontSize: 12, color: '#fb7185' }}>{createModal.err}</div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => setCreateModal(null)}>Cancel</button>
              <button type="submit" className="ps-btn ps-btn-primary ps-btn-sm">Create</button>
            </div>
          </form>
        </div>
      )}
    </Practice3DShell>
  )
}
