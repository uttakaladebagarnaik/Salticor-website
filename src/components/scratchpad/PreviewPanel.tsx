import { useMemo, useState } from 'react'
import { Monitor, RefreshCw, Smartphone, Trash2 } from 'lucide-react'
import type { ScratchpadFile } from './scratchpadStore'

type PreviewPanelProps = {
  activeFile: ScratchpadFile | null
  workspaceFiles: ScratchpadFile[]
}

function parseCsvRows(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => line.split(',').map(cell => cell.trim()))
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function simpleMarkdownToHtml(md: string): string {
  const escaped = escapeHtml(md)
  return escaped
    .replace(/^### (.*)$/gm, '<h3>$1</h3>')
    .replace(/^## (.*)$/gm, '<h2>$1</h2>')
    .replace(/^# (.*)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^- (.*)$/gm, '<li>$1</li>')
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/\n/g, '<br/>')
}

export function PreviewPanel({ activeFile, workspaceFiles }: PreviewPanelProps) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop')
  const [refreshKey, setRefreshKey] = useState(0)
  const [cleared, setCleared] = useState(false)

  const htmlDoc = useMemo(() => {
    const htmlFile =
      activeFile?.language === 'html'
        ? activeFile
        : workspaceFiles.find(f => f.language === 'html')
    const cssFiles = workspaceFiles.filter(f => f.language === 'css')
    const combinedCss = cssFiles.map(f => f.content).join('\n')
    const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: https:;">`

    if (!htmlFile) {
      return `<!DOCTYPE html><html><head>${csp}<style>${combinedCss || 'body{background:#05080f;color:#94a3b8;font-family:system-ui;padding:24px;}'}</style></head><body><p>Create or open an <strong>.html</strong> file to preview a website here.</p></body></html>`
    }

    const base = htmlFile.content
    const styleBlock = `${csp}<style>${combinedCss}</style>`
    if (base.includes('</head>')) {
      return base.replace('</head>', `${styleBlock}</head>`)
    }
    return `<!DOCTYPE html><html><head>${styleBlock}</head><body>${base}</body></html>`
  }, [activeFile, workspaceFiles])

  const csvRows = useMemo(() => {
    if (activeFile?.language !== 'csv') return []
    return parseCsvRows(activeFile.content)
  }, [activeFile])

  const isMarkdown = activeFile?.language === 'markdown'
  const isCsv = activeFile?.language === 'csv'

  return (
    <div className="sp-preview-shell">
      <div className="sp-preview-bar">
        <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700 }}>
          {isCsv ? 'CSV Table Viewer' : isMarkdown ? 'Markdown Preview' : 'Sandboxed HTML/CSS Preview'}
        </span>
        <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
          {!isCsv && !isMarkdown && (
            <>
              <button
                type="button"
                className={`sp-tiny-btn${viewport === 'desktop' ? ' is-accent' : ''}`}
                title="Desktop preview"
                onClick={() => setViewport('desktop')}
              >
                <Monitor size={12} />
              </button>
              <button
                type="button"
                className={`sp-tiny-btn${viewport === 'mobile' ? ' is-accent' : ''}`}
                title="Mobile preview (390px)"
                onClick={() => setViewport('mobile')}
              >
                <Smartphone size={12} />
              </button>
            </>
          )}
          <button
            type="button"
            className="sp-tiny-btn"
            title="Refresh preview"
            onClick={() => {
              setCleared(false)
              setRefreshKey(k => k + 1)
            }}
          >
            <RefreshCw size={12} />
          </button>
          <button
            type="button"
            className="sp-tiny-btn"
            title="Clear preview"
            onClick={() => setCleared(true)}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      <div className="sp-preview-body">
        {cleared ? (
          <div style={{ padding: 18, color: '#64748b', fontSize: 12 }}>Preview cleared. Click refresh to render again.</div>
        ) : isCsv ? (
          csvRows.length === 0 ? (
            <div style={{ padding: 18, color: '#64748b', fontSize: 12 }}>No CSV rows found.</div>
          ) : (
            <div style={{ overflow: 'auto', width: '100%' }}>
              <table className="sp-data-table">
                <thead>
                  <tr>
                    {csvRows[0].map((col, idx) => (
                      <th key={idx}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {csvRows.slice(1).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : isMarkdown ? (
          <div
            className="sp-md-preview"
            dangerouslySetInnerHTML={{ __html: `<p>${simpleMarkdownToHtml(activeFile?.content ?? '')}</p>` }}
          />
        ) : (
          <iframe
            key={refreshKey}
            title="SALTICOR Sandboxed Preview"
            sandbox="allow-scripts"
            srcDoc={htmlDoc}
            className="sp-preview-iframe"
            style={{ width: viewport === 'mobile' ? '390px' : '100%' }}
          />
        )}
      </div>
    </div>
  )
}
