import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react'
import {
  AI_DEV_ACTIONS,
  redactSecrets,
  requestAiAssistant,
  type AiActionType,
  type AiResponseStatus,
} from '../lib/aiProvider'

export type AiDrawerContext = {
  mode: 'scratchpad' | 'tutor' | 'challenge_gen'
  title: string
  language: string
  code?: string
  output?: string
  error?: string
  challengeText?: string
  difficulty?: 'Beginner' | 'Intermediate' | 'Advanced'
  initialAction?: AiActionType
}

type ChatMsg = {
  id: string
  role: 'user' | 'assistant'
  text: string
  status?: AiResponseStatus
  provider?: string
  disclaimer?: string
  suggestedCode?: string
  action?: AiActionType
}

type AiAssistantDrawerProps = {
  context: AiDrawerContext
  onClose: () => void
  onApplyCode?: (newCode: string) => void
  onUndoApply?: () => void
  canUndoApply?: boolean
}

export function AiAssistantDrawer({
  context,
  onClose,
  onApplyCode,
  onUndoApply,
  canUndoApply,
}: AiAssistantDrawerProps) {
  const [action, setAction] = useState<AiActionType>(
    context.initialAction ??
      (context.mode === 'challenge_gen'
        ? 'generate_challenge'
        : context.error
        ? 'debug'
        : context.mode === 'tutor'
        ? 'hint'
        : 'explain'),
  )
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>(
    context.difficulty ?? 'Beginner',
  )
  const [preferredLang, setPreferredLang] = useState<'en' | 'hinglish' | 'odia'>(() => {
    try {
      const saved = localStorage.getItem('salticor_lang_pref')
      return saved === 'hinglish' || saved === 'odia' ? saved : 'en'
    } catch {
      return 'en'
    }
  })
  const [targetLang, setTargetLang] = useState('Python')
  const [customPrompt, setCustomPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Explicit Privacy Consent Toggles (never transmits entire workspace)
  const [shareCode, setShareCode] = useState(Boolean(context.code))
  const [shareOutput, setShareOutput] = useState(Boolean(context.error || context.output))
  const [shareChallenge, setShareChallenge] = useState(Boolean(context.challengeText))

  const redactedPreviewCount = useMemo(() => {
    let total = 0
    if (shareCode && context.code) total += redactSecrets(context.code).count
    if (shareOutput && context.output) total += redactSecrets(context.output).count
    if (shareOutput && context.error) total += redactSecrets(context.error).count
    return total
  }, [shareCode, shareOutput, context.code, context.output, context.error])

  const sendRequest = async (overrideAction?: AiActionType, overridePrompt?: string) => {
    if (busy) return
    const activeAction = overrideAction ?? action
    const meta = AI_DEV_ACTIONS.find(a => a.id === activeAction)
    const promptText = (overridePrompt ?? customPrompt).trim() || meta?.prompt || 'Help me with this.'

    setMessages(prev => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: promptText, action: activeAction },
    ])
    setCustomPrompt('')
    setBusy(true)

    const res = await requestAiAssistant({
      endpoint: context.mode === 'tutor' && activeAction === 'hint' ? 'solve-doubt' : 'studio-ai',
      action: activeAction,
      title: context.title,
      language: context.language,
      difficulty,
      preferredLang,
      userMessage: promptText,
      code: shareCode ? context.code : undefined,
      output: shareOutput ? context.output : undefined,
      error: shareOutput ? context.error : undefined,
      targetLanguage: activeAction === 'convert' ? targetLang : undefined,
      challengeContext: shareChallenge ? context.challengeText : undefined,
    })

    setMessages(prev => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.text,
        status: res.status,
        provider: res.provider,
        disclaimer: res.disclaimer,
        suggestedCode: res.suggestedCode,
        action: activeAction,
      },
    ])
    setBusy(false)
  }

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      window.setTimeout(() => setCopiedId(prev => (prev === id ? null : prev)), 1400)
    } catch {
      // ignore
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="SALTICOR AI Developer Assistant"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(5, 8, 15, 0.72)',
        backdropFilter: 'blur(4px)',
        zIndex: 95,
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: 'min(100%, 460px)',
          height: '100%',
          background: '#080d18',
          borderLeft: '1px solid #223047',
          display: 'flex',
          flexDirection: 'column',
          color: '#e2e8f0',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '12px 16px',
            background: '#0b101d',
            borderBottom: '1px solid #223047',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={14} color="#e63946" />
              {context.mode === 'challenge_gen'
                ? 'AI Challenge Generator'
                : context.mode === 'tutor'
                ? 'Progressive AI Tutor'
                : 'AI Developer Assistant'}
            </div>
            <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {context.title} · {context.language}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {canUndoApply && onUndoApply && (
              <button
                type="button"
                className="ps-btn ps-btn-secondary ps-btn-sm"
                title="Undo last AI code apply"
                onClick={onUndoApply}
              >
                <RotateCcw size={12} /> Undo Fix
              </button>
            )}
            <button type="button" className="ps-ghost-btn" onClick={onClose} aria-label="Close AI Assistant">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Privacy & Context Consent Bar */}
        <div style={{ padding: '9px 14px', background: '#060a12', borderBottom: '1px solid #1b2638', display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#00d5ff', fontWeight: 700 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <ShieldCheck size={12} /> Context Consent (Shared Only On Send)
            </span>
            {redactedPreviewCount > 0 && (
              <span style={{ color: '#fcd34d', fontSize: 10.5 }}>
                Auto-redacting {redactedPreviewCount} secret(s)
              </span>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 11.5, color: '#cbd5e1' }}>
            {context.code !== undefined && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                <input type="checkbox" checked={shareCode} onChange={e => setShareCode(e.target.checked)} />
                Active file
              </label>
            )}
            {(context.error || context.output) && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                <input type="checkbox" checked={shareOutput} onChange={e => setShareOutput(e.target.checked)} />
                Output / errors
              </label>
            )}
            {context.challengeText && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                <input type="checkbox" checked={shareChallenge} onChange={e => setShareChallenge(e.target.checked)} />
                Challenge details
              </label>
            )}
          </div>
        </div>

        {/* Action Strip */}
        <div style={{ padding: '10px 14px', borderBottom: '1px solid #1b2638', display: 'grid', gap: 8 }}>
          {context.mode === 'tutor' ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {[
                { label: 'Hint 1: Concept', prompt: 'Give ONLY Hint 1: explain the relevant concept without giving the solution.' },
                { label: 'Hint 2: Identify Issue', prompt: 'Give ONLY Hint 2: help identify the issue without giving the full solution.' },
                { label: 'Hint 3: Debug Direction', prompt: 'Give ONLY Hint 3: suggest a debugging direction.' },
                { label: 'Full Walkthrough', prompt: 'Now provide a full step-by-step explanation and solution walkthrough.' },
              ].map(btn => (
                <button
                  key={btn.label}
                  type="button"
                  disabled={busy}
                  className="ps-btn ps-btn-secondary ps-btn-sm"
                  onClick={() => void sendRequest('hint', btn.prompt)}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          ) : context.mode === 'challenge_gen' ? (
            <button
              type="button"
              disabled={busy}
              className="ps-btn ps-btn-run ps-btn-sm"
              style={{ justifySelf: 'start' }}
              onClick={() =>
                void sendRequest(
                  'generate_challenge',
                  `Generate 1 ${difficulty} practical challenge in ${context.language}. Label it AI-GENERATED.`,
                )
              }
            >
              <Wand2 size={13} /> Generate {difficulty} Challenge
            </button>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <select
                className="ps-select"
                aria-label="Select AI action"
                value={action}
                onChange={e => setAction(e.target.value as AiActionType)}
                style={{ flex: '1 1 160px', height: 30 }}
              >
                {AI_DEV_ACTIONS.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
              {action === 'convert' && (
                <select
                  className="ps-select"
                  aria-label="Target language"
                  value={targetLang}
                  onChange={e => setTargetLang(e.target.value)}
                  style={{ height: 30 }}
                >
                  {['Python', 'JavaScript', 'TypeScript', 'C', 'C++', 'Java', 'SQL'].map(l => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              )}
              <button type="button" disabled={busy} className="ps-btn ps-btn-run ps-btn-sm" onClick={() => void sendRequest()}>
                <Wand2 size={12} /> Run Action
              </button>
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 4 }}>
              {(['Beginner', 'Intermediate', 'Advanced'] as const).map(lvl => (
                <button
                  key={lvl}
                  type="button"
                  className={`ps-btn ps-btn-sm ${difficulty === lvl ? 'ps-btn-run' : 'ps-btn-secondary'}`}
                  style={{ height: 22, padding: '0 7px', fontSize: 10.5 }}
                  onClick={() => setDifficulty(lvl)}
                >
                  {lvl}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {([['en', 'EN'], ['hinglish', 'Hinglish'], ['odia', 'Odia']] as const).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  className={`ps-btn ps-btn-sm ${preferredLang === code ? 'ps-btn-primary' : 'ps-btn-secondary'}`}
                  style={{ height: 22, padding: '0 7px', fontSize: 10.5 }}
                  onClick={() => {
                    setPreferredLang(code)
                    try {
                      localStorage.setItem('salticor_lang_pref', code)
                    } catch {
                      // ignore
                    }
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Messages Feed */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'grid', gap: 10, alignContent: 'start' }}>
          {messages.length === 0 ? (
            <div className="ps-nested" style={{ fontSize: 12.5, color: '#94a3b8', lineHeight: 1.6 }}>
              {context.mode === 'challenge_gen' ? (
                <>
                  Generate an <strong style={{ color: '#fcd34d' }}>AI-GENERATED</strong> practice challenge tailored to <strong>{context.language}</strong>. Generated challenges are never added to the official verified bank automatically.
                </>
              ) : (
                <>
                  Choose what context to share above, pick an action (like <strong>Debug Error</strong>, <strong>Explain Code</strong>, or <strong>Review Code</strong>), and send your question. Suggestions are never applied automatically.
                </>
              )}
            </div>
          ) : (
            messages.map(msg => (
              <div
                key={msg.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 9,
                  background:
                    msg.role === 'user'
                      ? 'rgba(230, 57, 70, 0.14)'
                      : msg.status && msg.status !== 'ok'
                      ? 'rgba(245, 158, 11, 0.1)'
                      : '#0b101d',
                  border: `1px solid ${
                    msg.role === 'user'
                      ? 'rgba(230, 57, 70, 0.45)'
                      : msg.status && msg.status !== 'ok'
                      ? 'rgba(245, 158, 11, 0.45)'
                      : '#223047'
                  }`,
                  display: 'grid',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10.5, color: '#94a3b8' }}>
                  <span>
                    {msg.role === 'user'
                      ? 'You'
                      : msg.status === 'unconfigured'
                      ? 'Configuration Required'
                      : msg.provider ?? 'SALTICOR AI'}
                  </span>
                  {msg.action === 'generate_challenge' && msg.role === 'assistant' && msg.status === 'ok' && (
                    <span className="ps-badge medium" style={{ height: 18, fontSize: 9.5 }}>AI-GENERATED</span>
                  )}
                </div>

                {msg.status && msg.status !== 'ok' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#fcd34d', fontWeight: 700 }}>
                    <AlertTriangle size={13} /> Honest Provider Status: {msg.status.toUpperCase()}
                  </div>
                )}

                <div style={{ whiteSpace: 'pre-wrap', fontSize: 12.5, lineHeight: 1.6, color: '#f1f5f9' }}>
                  {msg.text}
                </div>

                {msg.suggestedCode && (
                  <div style={{ display: 'grid', gap: 6, marginTop: 4, padding: 8, borderRadius: 7, background: '#05080f', border: '1px solid #223047' }}>
                    <div style={{ fontSize: 10.5, color: '#00d5ff', fontWeight: 700 }}>
                      Suggested Code Block (Review before applying)
                    </div>
                    <pre style={{ margin: 0, maxHeight: 180, overflow: 'auto', fontSize: 11.5, color: '#a5f3fc' }}>
                      {msg.suggestedCode}
                    </pre>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="ps-btn ps-btn-secondary ps-btn-sm"
                        onClick={() => void copyText(msg.id, msg.suggestedCode ?? '')}
                      >
                        {copiedId === msg.id ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
                        {copiedId === msg.id ? 'Copied' : 'Copy Fix'}
                      </button>
                      {onApplyCode && (
                        <button
                          type="button"
                          className="ps-btn ps-btn-run ps-btn-sm"
                          onClick={() => onApplyCode(msg.suggestedCode ?? '')}
                        >
                          Apply Fix (Undoable)
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {msg.disclaimer && (
                  <div style={{ fontSize: 10.5, color: '#64748b', fontStyle: 'italic' }}>{msg.disclaimer}</div>
                )}
              </div>
            ))
          )}
          {busy && <div style={{ fontSize: 12, color: '#00d5ff' }}>Contacting SALTICOR AI Worker…</div>}
        </div>

        {/* Composer */}
        <form
          onSubmit={e => {
            e.preventDefault()
            void sendRequest()
          }}
          style={{ padding: 12, borderTop: '1px solid #223047', background: '#0b101d', display: 'flex', gap: 8 }}
        >
          <input
            type="text"
            className="ps-input"
            style={{ flex: 1, padding: '0 11px' }}
            value={customPrompt}
            onChange={e => setCustomPrompt(e.target.value)}
            placeholder="Ask a follow-up question…"
          />
          <button type="submit" className="ps-btn ps-btn-submit" disabled={busy} aria-label="Send to AI Assistant">
            <Send size={14} />
          </button>
        </form>
      </div>
    </div>
  )
}
