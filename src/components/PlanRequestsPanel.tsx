import { useCallback, useEffect, useState } from 'react'
import { Check, RefreshCw, X } from 'lucide-react'
import { supabase } from '../supabase'
import { getApiBase } from '../lib/api'

type PlanRequestRow = {
  id: string
  learner_id: string
  plan_code: string
  amount_inr: number
  utr_ref: string
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  reviewed_at: string | null
}

export function PlanRequestsPanel() {
  const [rows, setRows] = useState<PlanRequestRow[]>([])
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  const getToken = async () => {
    if (!supabase) return ''
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token ?? ''
  }

  const load = useCallback(async () => {
    setLoading(true)
    setErr('')
    try {
      const token = await getToken()
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/admin/plan-requests`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; rows?: PlanRequestRow[]; error?: string }
      if (!res.ok || !data.ok) {
        setErr(data.error || 'Could not load UPI requests (run migration 202612310003 first).')
        return
      }
      setRows(data.rows ?? [])
    } catch {
      setErr('Network error loading UPI requests.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const review = async (id: string, action: 'approve' | 'reject') => {
    try {
      const token = await getToken()
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/admin/plan-requests/${encodeURIComponent(id)}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action }),
      })
      if (res.ok) void load()
    } catch {
      setErr('Action failed. Please retry.')
    }
  }

  return (
    <div className="eco-card" style={{ marginTop: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <span className="panel-label" style={{ margin: 0 }}>PRO / UPI REQUESTS</span>
        <button type="button" className="button button-small button-outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {err && <div style={{ fontSize: 12.5, color: '#fca5a5', marginBottom: 10 }}>{err}</div>}
      {rows.length === 0 ? (
        <div style={{ fontSize: 13, color: '#94a8c4' }}>No UPI unlock requests yet.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
            <thead>
              <tr style={{ textAlign: 'left', fontFamily: 'monospace', color: '#94a8c4', borderBottom: '1px solid rgba(200,214,232,0.16)' }}>
                <th style={{ padding: '8px' }}>LEARNER</th>
                <th style={{ padding: '8px' }}>PLAN</th>
                <th style={{ padding: '8px' }}>₹</th>
                <th style={{ padding: '8px' }}>UTR</th>
                <th style={{ padding: '8px' }}>STATUS</th>
                <th style={{ padding: '8px' }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id} style={{ borderBottom: '1px solid rgba(200,214,232,0.08)' }}>
                  <td style={{ padding: '8px', fontFamily: 'monospace' }}>{r.learner_id}</td>
                  <td style={{ padding: '8px' }}>{r.plan_code}</td>
                  <td style={{ padding: '8px', fontFamily: 'monospace' }}>₹{r.amount_inr}</td>
                  <td style={{ padding: '8px', fontFamily: 'monospace' }}>{r.utr_ref}</td>
                  <td style={{ padding: '8px', fontFamily: 'monospace', textTransform: 'uppercase' }}>{r.status}</td>
                  <td style={{ padding: '8px', display: 'flex', gap: 6 }}>
                    {r.status === 'pending' && (
                      <>
                        <button type="button" className="button button-small button-red" onClick={() => void review(r.id, 'approve')}>
                          <Check size={12} /> Approve
                        </button>
                        <button type="button" className="button button-small button-outline" onClick={() => void review(r.id, 'reject')}>
                          <X size={12} /> Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
