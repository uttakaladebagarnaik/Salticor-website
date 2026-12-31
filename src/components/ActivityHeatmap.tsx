import { useMemo } from 'react'
import { getTodayKey } from '../lib/proofStore'

export function ActivityHeatmap({
  activityMap,
  weeks = 12,
}: {
  activityMap: Record<string, number>
  weeks?: number
}) {
  const columns = useMemo(() => {
    const today = getTodayKey()
    const base = new Date(`${today}T12:00:00Z`)
    const totalDays = weeks * 7
    const cols: Array<Array<{ key: string; count: number }>> = []

    for (let w = 0; w < weeks; w++) {
      const col: Array<{ key: string; count: number }> = []
      for (let d = 0; d < 7; d++) {
        const offset = totalDays - 1 - (w * 7 + d)
        const dt = new Date(base.getTime() - offset * 86400000)
        const key = dt.toISOString().slice(0, 10)
        col.push({ key, count: activityMap[key] ?? 0 })
      }
      cols.push(col)
    }
    return cols
  }, [activityMap, weeks])

  const levelClass = (n: number) => (n >= 4 ? 'l4' : n >= 3 ? 'l3' : n >= 2 ? 'l2' : n >= 1 ? 'l1' : '')

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div className="sd-heatmap" role="img" aria-label="12-week learning activity heatmap">
        {columns.map((col, wIdx) => (
          <div key={wIdx} className="sd-hm-col">
            {col.map(cell => (
              <div
                key={cell.key}
                className={`sd-hm-cell ${levelClass(cell.count)}`}
                title={`${cell.key}: ${cell.count} verified/practiced action${cell.count === 1 ? '' : 's'}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#94a3b8' }}>
        <span>12 weeks ago</span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <span>Less</span>
          <span className="sd-hm-cell" style={{ width: 10, height: 10 }} />
          <span className="sd-hm-cell l1" style={{ width: 10, height: 10 }} />
          <span className="sd-hm-cell l2" style={{ width: 10, height: 10 }} />
          <span className="sd-hm-cell l3" style={{ width: 10, height: 10 }} />
          <span className="sd-hm-cell l4" style={{ width: 10, height: 10 }} />
          <span>More</span>
        </div>
        <span>Today</span>
      </div>
    </div>
  )
}
