import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Copy, RotateCcw, Share2, Swords, Timer, Trophy } from 'lucide-react'
import { FlexCardModal } from '../components/FlexCardModal'
import { readVerifiedLearner } from '../components/LearnerAccessGate'
import { decodeDuel, encodeDuel, pickDuelQuestions, type DuelPayload, type DuelTrack } from '../lib/duelCodec'

const DUEL_DURATION_SEC = 300 // 5 minutes

export function DuelPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawParam = searchParams.get('d') ?? ''
  const incoming = useMemo(() => (rawParam ? decodeDuel(rawParam) : null), [rawParam])
  const session = useMemo(readVerifiedLearner, [])

  const [track, setTrack] = useState<DuelTrack>('Cyber')
  const [playerName, setPlayerName] = useState(session?.name || '')
  const [duel, setDuel] = useState<DuelPayload | null>(incoming)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [secondsLeft, setSecondsLeft] = useState(DUEL_DURATION_SEC)
  const [finished, setFinished] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showFlex, setShowFlex] = useState(false)

  useEffect(() => {
    setDuel(incoming)
    setAnswers({})
    setSecondsLeft(DUEL_DURATION_SEC)
    setFinished(false)
  }, [incoming])

  useEffect(() => {
    if (!duel || finished) return
    const id = window.setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          setFinished(true)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [duel, finished])

  const startNewDuel = () => {
    const payload: DuelPayload = {
      id: `duel-${Date.now().toString(36)}`,
      track,
      creator: playerName.trim() || 'Challenger',
      creatorScore: null,
      creatorTimeSec: null,
      questions: pickDuelQuestions(track),
    }
    setDuel(payload)
    setAnswers({})
    setSecondsLeft(DUEL_DURATION_SEC)
    setFinished(false)
  }

  const myScore = duel
    ? duel.questions.reduce((acc, item, i) => acc + (answers[i] === item.correct ? 1 : 0), 0)
    : 0
  const timeUsed = DUEL_DURATION_SEC - secondsLeft

  const challengeUrl = useMemo(() => {
    if (!duel || !finished) return ''
    const shared: DuelPayload = incoming
      ? duel
      : { ...duel, creatorScore: myScore, creatorTimeSec: timeUsed }
    return `${window.location.origin}/duel?d=${encodeDuel(shared)}`
  }, [duel, finished, incoming, myScore, timeUsed])

  const copyLink = async () => {
    if (!challengeUrl) return
    try {
      await navigator.clipboard.writeText(challengeUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  const isChallengerView = Boolean(incoming && incoming.creatorScore !== null)
  const outcome = useMemo(() => {
    if (!isChallengerView || !incoming) return null
    const opp = incoming.creatorScore ?? 0
    if (myScore > opp) return 'WIN'
    if (myScore < opp) return 'LOSS'
    const oppTime = incoming.creatorTimeSec ?? DUEL_DURATION_SEC
    if (timeUsed < oppTime) return 'WIN'
    if (timeUsed > oppTime) return 'LOSS'
    return 'TIE'
  }, [isChallengerView, incoming, myScore, timeUsed])

  return (
    <div style={{ minHeight: '100vh', background: '#05080d', color: '#f4f7fb', padding: '96px 16px 72px' }}>
      <div style={{ maxWidth: 820, margin: '0 auto', display: 'grid', gap: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontFamily: 'monospace', fontSize: 12 }}>
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#8da2be', textDecoration: 'none' }}>
            <ArrowLeft size={13} /> Home
          </Link>
          <Link to="/leaderboard" style={{ color: '#fde68a', textDecoration: 'none' }}>Leaderboard</Link>
        </div>

        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'monospace', fontSize: 11, color: '#ff6b6b', letterSpacing: 1.3 }}>
            <Swords size={14} /> 1v1 SPEED DUEL · ZERO DB COST
          </div>
          <h1 style={{ margin: '6px 0 0', fontSize: 'clamp(1.7rem, 4vw, 2.35rem)' }}>
            Live Speed <span style={{ color: '#38bdf8' }}>Duels</span>
          </h1>
          <p style={{ margin: '6px 0 0', color: '#94a8c4', fontSize: 14 }}>
            Race a friend on the exact same 3 questions in a 5-minute battle via shareable URL link.
          </p>
        </div>

        {!duel ? (
          <div style={{ padding: 22, background: 'rgba(11,17,27,0.9)', border: '1px solid rgba(200,214,232,0.16)', display: 'grid', gap: 14 }}>
            <label style={{ display: 'grid', gap: 6, fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4' }}>
              YOUR DISPLAY NAME
              <input
                value={playerName}
                onChange={e => setPlayerName(e.target.value)}
                placeholder="e.g. Deba"
                maxLength={40}
                style={{ padding: '10px 12px', background: '#05080d', border: '1px solid rgba(56,189,248,0.3)', color: '#fff' }}
              />
            </label>
            <div style={{ display: 'grid', gap: 8 }}>
              <span style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4' }}>SELECT BATTLE TRACK</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {(['Cyber', 'DSA', 'Python/C/SQL'] as const).map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTrack(t)}
                    className={`button button-small ${track === t ? 'button-red' : 'button-outline'}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="button button-red" onClick={startNewDuel} style={{ width: 'fit-content' }}>
              <Swords size={15} /> Start 3-Question Duel
            </button>
          </div>
        ) : !finished ? (
          <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'rgba(11,17,27,0.9)', border: '1px solid rgba(200,214,232,0.16)', fontFamily: 'monospace', fontSize: 12.5 }}>
              <span>{duel.track} Duel {incoming ? `vs ${incoming.creator}` : ''}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: secondsLeft < 60 ? '#fb7185' : '#7dd3fc', fontWeight: 700 }}>
                <Timer size={14} /> {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
              </span>
            </div>

            {duel.questions.map((item, qIdx) => (
              <div key={item.id} style={{ padding: 18, background: 'rgba(11,17,27,0.9)', border: '1px solid rgba(200,214,232,0.14)', display: 'grid', gap: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>
                  <span style={{ fontFamily: 'monospace', color: '#ff6b6b', marginRight: 8 }}>Q{qIdx + 1}.</span>
                  {item.q}
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {item.options.map((opt, oIdx) => {
                    const picked = answers[qIdx] === oIdx
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() => setAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          background: picked ? 'rgba(56,189,248,0.18)' : '#05080d',
                          border: `1px solid ${picked ? '#38bdf8' : 'rgba(200,214,232,0.18)'}`,
                          color: '#f8fafc',
                          cursor: 'pointer',
                        }}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}

            <button
              type="button"
              className="button button-red"
              disabled={Object.keys(answers).length < 3}
              onClick={() => setFinished(true)}
              style={{ width: 'fit-content' }}
            >
              Finish &amp; Lock Score
            </button>
          </div>
        ) : (
          <div style={{ padding: 22, background: 'rgba(11,17,27,0.94)', border: '1.5px solid #10b981', display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#6ee7b7' }}>
                  {outcome ? `BATTLE RESULT: ${outcome}` : 'DUEL LOCKED · CHALLENGE READY'}
                </div>
                <h2 style={{ margin: '4px 0 0', fontSize: 24 }}>
                  <Trophy size={20} color="#fbbf24" style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  You scored {myScore}/3 in {timeUsed}s
                </h2>
              </div>
              <button type="button" className="button button-small button-red" onClick={() => setShowFlex(true)}>
                <Share2 size={13} /> Share Flex Card
              </button>
            </div>

            {isChallengerView && incoming && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontFamily: 'monospace', fontSize: 13 }}>
                <div style={{ padding: 12, background: '#05080d', border: '1px solid rgba(56,189,248,0.3)' }}>
                  <div style={{ fontSize: 10.5, color: '#94a8c4' }}>{incoming.creator}</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#fff' }}>{incoming.creatorScore}/3</div>
                  <div style={{ fontSize: 11.5, color: '#7dd3fc' }}>{incoming.creatorTimeSec}s</div>
                </div>
                <div style={{ padding: 12, background: '#05080d', border: '1px solid rgba(16,185,129,0.4)' }}>
                  <div style={{ fontSize: 10.5, color: '#94a8c4' }}>You</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#6ee7b7' }}>{myScore}/3</div>
                  <div style={{ fontSize: 11.5, color: '#86efac' }}>{timeUsed}s</div>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="button button-small button-blue" onClick={() => void copyLink()}>
                <Copy size={13} /> {copied ? 'Copied!' : 'Copy Challenge Link'}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`I scored ${myScore}/3 (${timeUsed}s) on a SALTICOR ${duel.track} Speed Duel! Beat my score: ${challengeUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="button button-small button-outline"
              >
                <Share2 size={13} /> WhatsApp Share
              </a>
              <button
                type="button"
                className="button button-small button-outline"
                onClick={() => {
                  setSearchParams({})
                  setDuel(null)
                  setFinished(false)
                }}
              >
                <RotateCcw size={13} /> Rematch
              </button>
            </div>
          </div>
        )}
      </div>

      {showFlex && duel && (
        <FlexCardModal
          payload={{
            title: outcome === 'WIN' ? `1v1 Speed Duel · Won ${myScore}/3` : `Challenged You · ${myScore}/3`,
            subtitle: `${duel.track} Battle · Completed in ${timeUsed}s`,
            metricLabel: 'Duel Score',
            metricValue: `${myScore}/3`,
            learnerId: session?.learnerId,
            learnerName: playerName || session?.name,
            accent: '#f59e0b',
          }}
          onClose={() => setShowFlex(false)}
        />
      )}
    </div>
  )
}
