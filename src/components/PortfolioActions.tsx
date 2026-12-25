import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Check, Download, QrCode, Share2, X } from 'lucide-react'
import type { MemberPortfolioRecord } from '../data/portfolios'
import { downloadPortfolioPdf } from '../lib/portfolioPdf'

/**
 * Reusable universal actions bar for every approved SALTICOR member portfolio:
 *   1. Download Portfolio PDF (dynamic, lazy-loaded jsPDF)
 *   2. Share Profile (Web Share API with Copy Link fallback)
 *   3. QR Profile (permanent PUBLIC portfolio URL — distinct from ID verification QR)
 */
export function PortfolioActions({
  record,
  canonicalPath,
}: {
  record: MemberPortfolioRecord
  canonicalPath?: string
}) {
  const [busyPdf, setBusyPdf] = useState(false)
  const [copied, setCopied] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState('')

  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${canonicalPath ?? window.location.pathname}`
      : `https://salticor-website.uttakaladeba-codes.workers.dev${canonicalPath ?? `/members/${record.member_id}`}`

  useEffect(() => {
    if (!qrOpen) return
    let active = true
    QRCode.toDataURL(publicUrl, {
      width: 420,
      margin: 2,
      color: { dark: '#04060b', light: '#ffffff' },
    }).then(url => {
      if (active) setQrDataUrl(url)
    })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQrOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      active = false
      window.removeEventListener('keydown', onKey)
    }
  }, [qrOpen, publicUrl])

  async function handlePdf() {
    if (busyPdf) return
    setBusyPdf(true)
    try {
      await downloadPortfolioPdf(record, publicUrl)
    } finally {
      setBusyPdf(false)
    }
  }

  async function handleShare() {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${record.full_name} — SALTICOR Portfolio`,
          text: `${record.full_name} (${record.designation}) at SALTICOR — The Cyber Spider.`,
          url: publicUrl,
        })
        return
      } catch {
        // User cancelled or Web Share unsupported -> fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      // Fallback ignored cleanly
    }
  }

  function downloadQr() {
    if (!qrDataUrl) return
    const a = document.createElement('a')
    a.href = qrDataUrl
    a.download = `${record.member_id}-public-portfolio-qr.png`
    a.click()
  }

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
        <button
          type="button"
          className="button button-small button-red"
          disabled={busyPdf}
          onClick={() => void handlePdf()}
        >
          <Download size={14} /> {busyPdf ? 'Generating PDF…' : 'Download Portfolio PDF'}
        </button>
        <button
          type="button"
          className="button button-small button-blue"
          onClick={() => void handleShare()}
        >
          {copied ? <Check size={14} /> : <Share2 size={14} />}
          {copied ? 'Link Copied!' : 'Share Profile'}
        </button>
        <button
          type="button"
          className="button button-small button-outline"
          onClick={() => setQrOpen(true)}
        >
          <QrCode size={14} /> QR Profile
        </button>
      </div>

      {qrOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Public Portfolio QR Code"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 160,
            background: 'rgba(2,4,9,0.84)',
            backdropFilter: 'blur(8px)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
          }}
          onClick={() => setQrOpen(false)}
        >
          <div
            className="eco-card"
            style={{ width: 'min(360px, 100%)', textAlign: 'center', borderColor: 'rgba(255,31,56,0.6)' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="panel-label" style={{ margin: 0 }}>PUBLIC PORTFOLIO QR</span>
              <button
                type="button"
                aria-label="Close QR dialog"
                onClick={() => setQrOpen(false)}
                style={{ background: 'none', border: 0, color: '#a5b2c4', cursor: 'pointer', padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`Public portfolio QR for ${record.full_name}`}
                style={{ width: 220, height: 220, margin: '0 auto 12px', display: 'block', borderRadius: 8, background: '#fff', padding: 6 }}
              />
            )}
            <p style={{ fontSize: 13, fontWeight: 600, margin: '0 0 4px', color: '#fff' }}>{record.full_name}</p>
            <p style={{ fontSize: 11.5, color: '#9ab0cc', margin: '0 0 14px', wordBreak: 'break-all' }}>
              Opens public portfolio only (separate from official CR80 membership verification QR).
            </p>
            <button type="button" className="button button-small button-red" onClick={downloadQr} disabled={!qrDataUrl}>
              <Download size={14} /> Download QR (PNG)
            </button>
          </div>
        </div>
      )}
    </>
  )
}
