import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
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
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { Practice3DShell } from '../components/Practice3DShell'
import { CyberTerminal, type TerminalLogEntry } from '../components/CyberTerminal'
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

type MobilePane = 'files' | 'editor' | 'preview' | 'terminal'

export function TerminalPage() {
  const [liteMode, setLiteMode] = useState(false)
  const [workspace, setWorkspace] = useState<TerminalState>(() => loadIdeWorkspace(createInitialTerminalState()))
  const [openTabs, setOpenTabs] = useState<string[]>([`${IDE_HOME}/projects/hello-web/index.html`])
  const [currentFile, setCurrentFile] = useState<string>(`${IDE_HOME}/projects/hello-web/index.html`)
  const [dirtyFiles, setDirtyFiles] = useState<Record<string, boolean>>({})
  const [saveNote, setSaveNote] = useState('')
  const [running, setRunning] = useState(false)
  const [showPreview, setShowPreview] = useState(true)
  const [showTerminal, setShowTerminal] = useState(true)
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop')
  const [previewRev, setPreviewRev] = useState(0)
  const [mobilePane, setMobilePane] = useState<MobilePane>('editor')
  const [collapsedDirs, setCollapsedDirs] = useState<Record<string, boolean>>({})

  const [dirHandle, setDirHandle] = useState<FileSystemDirectoryHandle | null>(null)
  const [linkedFolderName, setLinkedFolderName] = useState<string | null>(null)
  const [extLogs, setExtLogs] = useState<TerminalLogEntry[]>([])
  const logSeqRef = useRef(10000)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const pushLog = (text: string, prompt?: string) => {
    setExtLogs(prev => [...prev, { id: logSeqRef.current++, prompt, text }])
  }

  useEffect(() => {
    saveIdeWorkspace(workspace)
  }, [workspace])

  const fileNode = workspace.fs[currentFile]
  const currentContent = fileNode && fileNode.type === 'file' ? fileNode.content : ''
  const lineCount = Math.max(1, currentContent.split('\n').length)

  const projectRoot = useMemo(() => {
    const parts = currentFile.split('/')
    const idx = parts.indexOf('projects')
    if (idx !== -1 && parts[idx + 1]) return parts.slice(0, idx + 2).join('/')
    return `${IDE_HOME}/projects/hello-web`
  }, [currentFile])

  const previewHtmlPath = `${projectRoot}/index.html`
  const previewDoc = useMemo(
    () => buildBundledHtmlPreview(workspace.fs, previewHtmlPath),
    [workspace.fs, previewHtmlPath, previewRev],
  )

  const treeEntries = useMemo(() => {
    const all = Object.keys(workspace.fs)
      .filter(k => k.startsWith(`${IDE_HOME}/`) && k !== IDE_HOME)
      .sort()
    return all.filter(p => {
      const parent = p.slice(0, p.lastIndexOf('/'))
      let cur = parent
      while (cur.length > IDE_HOME.length) {
        if (collapsedDirs[cur]) return false
        cur = cur.slice(0, cur.lastIndexOf('/'))
      }
      return true
    })
  }, [workspace.fs, collapsedDirs])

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
      if (currentFile === fullPath) {
        setCurrentFile(next[next.length - 1] ?? '')
      }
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
    setSaveNote(ok ? 'Saved' : 'Local quota full')
    setTimeout(() => setSaveNote(''), 1500)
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

  const handleCreateFile = () => {
    const name = window.prompt('New file path relative to ~/projects (e.g. hello-web/about.html):', 'hello-web/notes.txt')
    if (!name?.trim()) return
    const clean = name.trim().replace(/^\/+/, '').replace(/\\/g, '/')
    const full = `${IDE_HOME}/projects/${clean}`
    const segs = full.split('/')
    const fsCopy = { ...workspace.fs }
    for (let i = 1; i < segs.length - 1; i++) {
      const dir = segs.slice(0, i + 1).join('/')
      if (!fsCopy[dir]) fsCopy[dir] = { type: 'dir', mode: 'drwxr-xr-x' }
    }
    if (!fsCopy[full]) fsCopy[full] = { type: 'file', mode: '-rw-r--r--', content: '' }
    setWorkspace(prev => ({ ...prev, fs: fsCopy }))
    openFile(full)
  }

  const handleCreateFolder = () => {
    const name = window.prompt('New folder name inside ~/projects:', 'my-app')
    if (!name?.trim()) return
    const clean = name.trim().replace(/^\/+/, '').replace(/\\/g, '/')
    const full = `${IDE_HOME}/projects/${clean}`
    setWorkspace(prev => ({ ...prev, fs: { ...prev.fs, [full]: { type: 'dir', mode: 'drwxr-xr-x' } } }))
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
      // User cancelled picker
    }
  }

  const handleSaveToDeviceFolder = async () => {
    if (!dirHandle) {
      exportWorkspaceJson(workspace.fs)
      pushLog('Exported workspace JSON (your browser does not have a linked device folder).')
      return
    }
    try {
      const count = await saveProjectToDeviceFolder(dirHandle, workspace.fs, `${IDE_HOME}/projects/${linkedFolderName}`)
      pushLog(`Saved ${count} file(s) directly to device folder "${linkedFolderName}".`)
    } catch {
      pushLog('Could not write to device folder. Re-open folder to grant permission.')
    }
  }

  const handleRunCurrent = async () => {
    if (!currentFile || running) return
    const ext = currentFile.split('.').pop()?.toLowerCase() ?? ''
    setShowTerminal(true)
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
      <div className="ps-controlbar" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
          <span style={{ fontWeight: 600, color: '#f4f4f5' }}>SALTICOR Studio</span>
          <span className="ps-badge">{linkedFolderName ? `Device Folder Linked: ${linkedFolderName}` : 'Browser Local Storage'}</span>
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
        {(['files', 'editor', 'preview', 'terminal'] as const).map(p => (
          <button
            key={p}
            type="button"
            className={`ps-mobile-pane-btn${mobilePane === p ? ' is-current' : ''}`}
            onClick={() => setMobilePane(p)}
          >
            {p[0].toUpperCase() + p.slice(1)}
          </button>
        ))}
      </div>

      {/* Main Studio Grid */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: showPreview ? '240px minmax(0, 1fr) 360px' : '240px minmax(0, 1fr)',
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

        {/* Left File Explorer */}
        <aside
          className={mobilePane !== 'files' ? 'ps-hide-mob' : ''}
          style={{ background: '#0c0e12', borderRight: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', minHeight: 0 }}
        >
          <div style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11.5, fontWeight: 600, color: '#a1a1aa', letterSpacing: '0.04em' }}>EXPLORER</span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button type="button" className="ps-ghost-btn" style={{ height: 24, padding: '0 5px' }} onClick={handleCreateFile} title="New File">
                <FilePlus2 size={13} />
              </button>
              <button type="button" className="ps-ghost-btn" style={{ height: 24, padding: '0 5px' }} onClick={handleCreateFolder} title="New Folder">
                <FolderPlus size={13} />
              </button>
            </div>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
            {treeEntries.map(fullPath => {
              const node = workspace.fs[fullPath]
              const rel = fullPath.slice(IDE_HOME.length + 1)
              const depth = rel.split('/').length - 1
              const name = fullPath.split('/').pop() || fullPath
              const isSelected = fullPath === currentFile
              return (
                <div
                  key={fullPath}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: `5px 10px 5px ${10 + depth * 12}px`,
                    background: isSelected ? '#14171d' : 'transparent',
                    color: isSelected ? '#f4f4f5' : '#a1a1aa',
                    fontSize: 12.5,
                    cursor: 'pointer',
                  }}
                  onClick={() => {
                    if (node.type === 'dir') {
                      setCollapsedDirs(prev => ({ ...prev, [fullPath]: !prev[fullPath] }))
                    } else {
                      openFile(fullPath)
                    }
                  }}
                >
                  {node.type === 'dir' ? (
                    <>
                      {collapsedDirs[fullPath] ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                      <Folder size={13} color="#a1a1aa" />
                    </>
                  ) : (
                    <FileCode2 size={13} color={isSelected ? '#e11d48' : '#71717a'} style={{ marginLeft: 14 }} />
                  )}
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                  {fullPath.startsWith(`${IDE_HOME}/projects/`) && (
                    <button
                      type="button"
                      className="ps-ghost-btn"
                      style={{ height: 20, padding: '0 3px', color: '#71717a' }}
                      onClick={e => {
                        e.stopPropagation()
                        handleDeleteNode(fullPath)
                      }}
                      title="Delete"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </aside>

        {/* Center Editor + Integrated Terminal */}
        <section
          className={mobilePane !== 'editor' && mobilePane !== 'terminal' ? 'ps-hide-mob' : ''}
          style={{ display: 'flex', flexDirection: 'column', minWidth: 0, background: '#09090b' }}
        >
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
                      gap: 6,
                      padding: '8px 12px',
                      cursor: 'pointer',
                      fontSize: 12.5,
                      color: sel ? '#f4f4f5' : '#71717a',
                      background: sel ? '#111318' : 'transparent',
                      borderRight: '1px solid rgba(255,255,255,0.06)',
                      borderTop: sel ? '2px solid #e11d48' : '2px solid transparent',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span>{name}{dirtyFiles[p] ? ' •' : ''}</span>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation()
                        closeTab(p)
                      }}
                      style={{ background: 'none', border: 'none', color: '#71717a', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                      aria-label={`Close ${name}`}
                    >
                      <X size={12} />
                    </button>
                  </div>
                )
              })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px', flexShrink: 0 }}>
              {saveNote && <span style={{ fontSize: 11.5, color: '#6ee7b7' }}>{saveNote}</span>}
              <button type="button" className="ps-btn ps-btn-primary ps-btn-sm" disabled={running || !currentFile} onClick={() => void handleRunCurrent()}>
                <Play size={12} /> {running ? 'Running…' : 'Run'}
              </button>
              <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => setShowPreview(v => !v)}>
                <Eye size={12} /> Preview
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

          {/* Line-Numbered Editor */}
          <div className={mobilePane === 'terminal' ? 'ps-hide-mob' : ''} style={{ flex: 1, display: 'flex', minHeight: 240, background: '#111318', overflow: 'hidden' }}>
            <pre
              aria-hidden="true"
              className="ps-mono"
              style={{
                margin: 0,
                padding: '14px 10px 14px 12px',
                background: '#0c0e12',
                borderRight: '1px solid rgba(255,255,255,0.06)',
                color: '#52525b',
                fontSize: 12.5,
                lineHeight: 1.65,
                textAlign: 'right',
                userSelect: 'none',
                overflow: 'hidden',
                minWidth: 38,
              }}
            >
              {Array.from({ length: lineCount }, (_, i) => i + 1).join('\n')}
            </pre>
            <textarea
              value={currentContent}
              onChange={e => updateCurrentContent(e.target.value)}
              onKeyDown={handleEditorKeyDown}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Code editor"
              className="ps-editor-textarea"
              style={{ flex: 1, minHeight: 240, padding: '14px 16px' }}
            />
          </div>

          {/* Integrated Terminal */}
          {showTerminal && (
            <div className={mobilePane === 'editor' ? 'ps-hide-mob' : ''} style={{ height: 270, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column' }}>
              <CyberTerminal
                liteMode={liteMode}
                onToggleLiteMode={() => setLiteMode(v => !v)}
                controlledState={workspace}
                onStateChange={setWorkspace}
                externalLogs={extLogs}
                onClearExternalLogs={() => setExtLogs([])}
              />
            </div>
          )}
        </section>

        {/* Right Live Preview Pane */}
        {showPreview && (
          <aside
            className={mobilePane !== 'preview' ? 'ps-hide-mob' : ''}
            style={{ background: '#0e1014', borderLeft: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', minHeight: 360 }}
          >
            <div style={{ padding: '7px 10px', background: '#0c0e12', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <span className="ps-mono" style={{ fontSize: 11.5, color: '#a1a1aa' }}>Preview</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button type="button" className="ps-ghost-btn" style={{ height: 26 }} onClick={() => setPreviewRev(r => r + 1)} title="Refresh preview">
                  <RefreshCw size={12} />
                </button>
                <button type="button" className="ps-ghost-btn" style={{ height: 26, color: previewMode === 'desktop' ? '#f4f4f5' : '#71717a' }} onClick={() => setPreviewMode('desktop')} title="Desktop width">
                  <Monitor size={12} />
                </button>
                <button type="button" className="ps-ghost-btn" style={{ height: 26, color: previewMode === 'mobile' ? '#f4f4f5' : '#71717a' }} onClick={() => setPreviewMode('mobile')} title="Mobile width">
                  <Smartphone size={12} />
                </button>
                <button type="button" className="ps-ghost-btn" style={{ height: 26 }} onClick={openPreviewNewTab} title="Open in new tab">
                  <ExternalLink size={12} />
                </button>
              </div>
            </div>
            <div style={{ flex: 1, display: 'grid', placeItems: 'center', background: '#09090b', padding: previewMode === 'mobile' ? 12 : 0 }}>
              <iframe
                key={previewRev}
                title="SALTICOR Studio Live Preview"
                sandbox="allow-scripts"
                srcDoc={previewDoc}
                style={{
                  width: previewMode === 'mobile' ? 360 : '100%',
                  maxWidth: '100%',
                  height: '100%',
                  minHeight: 360,
                  border: previewMode === 'mobile' ? '1px solid rgba(255,255,255,0.12)' : 'none',
                  borderRadius: previewMode === 'mobile' ? 12 : 0,
                  background: '#ffffff',
                }}
              />
            </div>
          </aside>
        )}
      </div>
    </Practice3DShell>
  )
}
