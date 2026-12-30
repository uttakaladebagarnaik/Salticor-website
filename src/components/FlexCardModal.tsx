import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download, Share2, X } from 'lucide-react'
import { buildDefaultCaption, canvasToPngBlob, renderFlexCardCanvas, type FlexCardPayload } from '../lib/shareCard'

export function FlexCardModal({
  payload,
  onClose,
}: {
  payload: FlexCardPayload
  onClose: () => void
}) {
  const previewRef = useRef<HTMLCanvasElement | null>(null)
  const [caption, setCaption] = useState(() => buildDefaultCaption(payload))
  const [copied, setCopied] = useState(false)
  const [toast, setToast] = useState('')

  const shareUrl = useMemo(
    () => payload.shareUrl || (typeof window !== 'undefined' ? window.location.origin : 'https://salticor-website.uttakaladeba-codes.workers.dev'),
    [payload.shareUrl],
  )

  useEffect(() => {
    const rendered = renderFlexCardCanvas(payload)
    const target = previewRef.current
    if (!target) return
    target.width = rendered.width
    target.height = rendered.height
    const ctx = target.getContext('2d')
    ctx?.drawImage(rendered, 0, 0)
  }, [payload])

  const flashToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 2800)
  }

  const downloadPng = async () => {
    const canvas = renderFlexCardCanvas(payload)
    const blob = await canvasToPngBlob(canvas)
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `SALTICOR_${payload.title.replace(/[^a-z0-9]+/gi, '_').slice(0, 28)}.png`
    a.click()
    URL.revokeObjectURL(url)
    flashToast('Card PNG downloaded!')
  }

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
      flashToast('Caption copied to clipboard!')
    } catch {
      flashToast('Could not access clipboard.')
    }
  }

  const nativeShare = async () => {
    const canvas = renderFlexCardCanvas(payload)
    const blob = await canvasToPngBlob(canvas)
    if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const file = new File([blob], 'salticor-achievement.png', { type: 'image/png' })
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: payload.title, text: caption })
          return
        } catch {
          // User cancelled or share unavailable — fall through to desktop fallback
        }
      }
    }
    await downloadPng()
    await copyCaption()
    flashToast('Card saved & caption copied — paste/upload on LinkedIn or WhatsApp!')
  }

  const openExternalShare = async (platform: 'whatsapp' | 'linkedin') => {
    const url =
      platform === 'whatsapp'
        ? `https://wa.me/?text=${encodeURIComponent(caption)}`
        : `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`
    if (platform === 'linkedin') {
      await downloadPng()
      await copyCaption()
      flashToast('Card saved & caption copied — paste/upload on LinkedIn!')
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share SALTICOR Flex Card"
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)', zIndex: 100, display: 'grid', placeItems: 'center', padding: 16 }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: 'min(100%, 520px)',
          maxHeight: '92vh',
          overflowY: 'auto',
          background: '#0e1014',
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: 14,
          padding: 18,
          display: 'grid',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: '#f4f4f5' }}>Share Achievement Card</span>
          <button type="button" onClick={onClose} aria-label="Close modal" style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 6, color: '#a1a1aa', padding: 5, cursor: 'pointer' }}>
            <X size={16} />
          </button>
        </div>

        <canvas
          ref={previewRef}
          style={{ width: '100%', height: 'auto', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)' }}
        />

        <div style={{ display: 'grid', gap: 6 }}>
          <label style={{ fontSize: 11.5, color: '#a1a1aa' }}>Editable Share Caption</label>
          <textarea
            rows={2}
            value={caption}
            onChange={e => setCaption(e.target.value)}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '9px 11px',
              borderRadius: 8,
              background: '#14171d',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#f4f4f5',
              fontSize: 12.5,
              lineHeight: 1.45,
            }}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" onClick={() => void nativeShare()} style={{ flex: '1 1 180px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 36, padding: '0 14px', borderRadius: 8, background: '#e11d48', border: 'none', color: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
            <Share2 size={14} /> Share Card
          </button>
          <button type="button" onClick={() => void openExternalShare('whatsapp')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 12px', borderRadius: 8, background: 'rgba(16,185,129,0.14)', border: '1px solid rgba(16,185,129,0.4)', color: '#6ee7b7', fontSize: 12.5, cursor: 'pointer' }}>
            WhatsApp
          </button>
          <button type="button" onClick={() => void openExternalShare('linkedin')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 12px', borderRadius: 8, background: 'rgba(56,189,248,0.14)', border: '1px solid rgba(56,189,248,0.4)', color: '#7dd3fc', fontSize: 12.5, cursor: 'pointer' }}>
            LinkedIn
          </button>
          <button type="button" onClick={() => void downloadPng()} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 12px', borderRadius: 8, background: '#14171d', border: '1px solid rgba(255,255,255,0.12)', color: '#e4e4e7', fontSize: 12.5, cursor: 'pointer' }}>
            <Download size={13} /> PNG
          </button>
          <button type="button" onClick={() => void copyCaption()} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 12px', borderRadius: 8, background: '#14171d', border: '1px solid rgba(255,255,255,0.12)', color: '#e4e4e7', fontSize: 12.5, cursor: 'pointer' }}>
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {toast && <div style={{ fontSize: 12, color: '#6ee7b7' }}>{toast}</div>}
      </div>
    </div>
  )
}
