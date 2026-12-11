import { useMemo, useState } from 'react'
import { candidates, FINAL_SIZE, SEMI_SIZE } from '../lib/config'
import { useStore } from '../lib/store'
import { normalize } from '../lib/helpers'
import { CandidateCard } from './CandidateCard'

type Filter = 'all' | 'todo' | 'semi' | 'final'
type Sort = 'region' | 'avg' | 'mine'

export function Catalogue({ onOpen }: { onOpen: (id: string) => void }) {
  const { stats, statuses, comments } = useStore()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('region')

  const commentCount = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of comments) m.set(c.candidate_id, (m.get(c.candidate_id) ?? 0) + 1)
    return m
  }, [comments])

  const hasSemi = useMemo(() => [...statuses.values()].some((s) => s.stage > 0), [statuses])
  const hasFinal = useMemo(() => [...statuses.values()].some((s) => s.stage === FINAL_SIZE), [statuses])
  const myCount = useMemo(() => [...stats.values()].filter((s) => s.mine != null).length, [stats])

  const list = useMemo(() => {
    const nq = normalize(q.trim())
    const out = candidates.filter((c) => {
      if (nq && !normalize(`${c.name} ${c.region}`).includes(nq)) return false
      const s = statuses.get(c.id)
      if (filter === 'todo' && stats.get(c.id)?.mine != null) return false
      if (filter === 'semi' && !(s && s.stage > 0)) return false
      if (filter === 'final' && !(s && s.stage === FINAL_SIZE)) return false
      return true
    })
    if (sort === 'avg') out.sort((a, b) => (stats.get(b.id)?.avg ?? -1) - (stats.get(a.id)?.avg ?? -1))
    if (sort === 'mine') out.sort((a, b) => (stats.get(b.id)?.mine ?? -1) - (stats.get(a.id)?.mine ?? -1))
    return out
  }, [q, filter, sort, stats, statuses])

  const chips: { id: Filter; label: string; show: boolean }[] = [
    { id: 'all', label: `Toutes (${candidates.length})`, show: true },
    { id: 'todo', label: `À noter (${candidates.length - myCount})`, show: true },
    { id: 'semi', label: `Top ${SEMI_SIZE}`, show: hasSemi },
    { id: 'final', label: `Top ${FINAL_SIZE}`, show: hasFinal },
  ]

  return (
    <div className="px-3 pb-4">
      <div className="sticky top-[var(--header-h)] z-20 -mx-3 bg-night/85 px-3 pb-2 pt-2 backdrop-blur-md">
        <div className="flex gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="🔍 Nom ou région…"
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-gold"
          />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="rounded-xl border border-white/10 bg-night-2 px-2 text-sm"
          >
            <option value="region">A→Z région</option>
            <option value="avg">Moyenne groupe</option>
            <option value="mine">Mes notes</option>
          </select>
        </div>
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          {chips
            .filter((c) => c.show)
            .map((c) => (
              <button
                key={c.id}
                onClick={() => setFilter(c.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                  filter === c.id ? 'bg-gold text-night' : 'bg-white/8 text-white/70'
                }`}
              >
                {c.label}
              </button>
            ))}
        </div>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((c) => (
          <CandidateCard key={c.id} candidate={c} nComments={commentCount.get(c.id) ?? 0} onOpen={() => onOpen(c.id)} />
        ))}
      </div>
      {list.length === 0 && <p className="py-12 text-center text-white/50">Aucune candidate ne correspond 🤷‍♀️</p>}
    </div>
  )
}
