import { useMemo, useState } from 'react'
import { candidateById, candidates, RANK_LABELS } from '../lib/config'
import { useStore } from '../lib/store'
import { displayPhoto, fmtAvg, statusLabel, userColor } from '../lib/helpers'
import { CandidatePhoto } from './CandidatePhoto'
import type { Candidate } from '../lib/types'

type Tab = 'group' | 'mine' | 'judges'

function Row({ rank, c, right, onOpen }: { rank: number; c: Candidate; right: React.ReactNode; onOpen: () => void }) {
  const { statuses, photos, live } = useStore()
  const status = statusLabel(statuses.get(c.id))
  const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 rounded-2xl bg-white/5 p-2 text-left active:bg-white/10">
      <div className="w-8 text-center font-display text-lg font-extrabold text-white/70">{medal ?? rank}</div>
      <CandidatePhoto candidate={c} src={displayPhoto(c, photos, live.phase)} className="h-14 w-11 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{c.name}</div>
        <div className="flex items-center gap-1.5 text-xs text-white/60">
          <span className="truncate">{c.region}</span>
          {status && <span className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-bold ${status.cls}`}>{status.text}</span>}
        </div>
      </div>
      <div className="shrink-0 text-right">{right}</div>
    </button>
  )
}

export function Leaderboard({ onOpen }: { onOpen: (id: string) => void }) {
  const { stats, statuses, votes } = useStore()
  const [tab, setTab] = useState<Tab>('group')

  const official = useMemo(
    () =>
      [...statuses.values()]
        .filter((s) => s.final_rank)
        .sort((a, b) => a.final_rank! - b.final_rank!)
        .map((s) => ({ rank: s.final_rank!, c: candidateById.get(s.candidate_id) }))
        .filter((x): x is { rank: number; c: Candidate } => !!x.c),
    [statuses],
  )

  const group = useMemo(
    () =>
      candidates
        .filter((c) => (stats.get(c.id)?.count ?? 0) > 0)
        .sort((a, b) => stats.get(b.id)!.avg! - stats.get(a.id)!.avg! || stats.get(b.id)!.count - stats.get(a.id)!.count),
    [stats],
  )
  const mine = useMemo(
    () => candidates.filter((c) => stats.get(c.id)?.mine != null).sort((a, b) => stats.get(b.id)!.mine! - stats.get(a.id)!.mine!),
    [stats],
  )
  const judges = useMemo(() => {
    const m = new Map<string, { sum: number; n: number; top: { id: string; s: number } | null }>()
    for (const v of votes) {
      const j = m.get(v.user_name) ?? { sum: 0, n: 0, top: null }
      j.sum += v.score
      j.n += 1
      if (!j.top || v.score > j.top.s) j.top = { id: v.candidate_id, s: v.score }
      m.set(v.user_name, j)
    }
    return [...m.entries()].map(([name, j]) => ({ name, avg: j.sum / j.n, n: j.n, top: j.top })).sort((a, b) => b.avg - a.avg)
  }, [votes])

  const tabs: { id: Tab; label: string }[] = [
    { id: 'group', label: '👯 Groupe' },
    { id: 'mine', label: `⭐ Mon top (${mine.length})` },
    { id: 'judges', label: '🧑‍⚖️ Jurés' },
  ]

  return (
    <div className="px-3 pb-4 pt-3">
      {official.length > 0 && (
        <section className="mb-5 rounded-3xl border border-gold/40 bg-gradient-to-b from-gold/20 to-transparent p-3">
          <h2 className="mb-2 text-center font-display text-xl font-extrabold text-gold-grad">Résultats officiels</h2>
          <div className="space-y-2">
            {official.map(({ rank, c }) => (
              <Row
                key={c.id}
                rank={rank}
                c={c}
                onOpen={() => onOpen(c.id)}
                right={
                  <div>
                    <div className="text-xs font-bold text-gold-2">{RANK_LABELS[rank]}</div>
                    <div className="text-[11px] text-white/50">groupe : {fmtAvg(stats.get(c.id)?.avg)}</div>
                  </div>
                }
              />
            ))}
          </div>
        </section>
      )}

      <div className="mb-3 flex rounded-2xl bg-white/5 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 rounded-xl py-2 text-sm font-semibold ${tab === t.id ? 'bg-gold text-night' : 'text-white/70'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'group' && (
        <div className="space-y-2">
          {group.length === 0 && <p className="py-10 text-center text-white/50">Aucune note pour l'instant. À vos votes ! 🗳️</p>}
          {group.map((c, i) => {
            const s = stats.get(c.id)!
            return (
              <Row
                key={c.id}
                rank={i + 1}
                c={c}
                onOpen={() => onOpen(c.id)}
                right={
                  <div>
                    <div className="font-display text-xl font-extrabold text-gold-2">{fmtAvg(s.avg)}</div>
                    <div className="text-[11px] text-white/50">
                      {s.count} vote{s.count > 1 ? 's' : ''}
                      {s.mine != null && <> · moi {s.mine}</>}
                    </div>
                  </div>
                }
              />
            )
          })}
        </div>
      )}

      {tab === 'mine' && (
        <div className="space-y-2">
          {mine.length === 0 && <p className="py-10 text-center text-white/50">Tu n'as encore noté personne 👀</p>}
          {mine.map((c, i) => {
            const s = stats.get(c.id)!
            return (
              <Row
                key={c.id}
                rank={i + 1}
                c={c}
                onOpen={() => onOpen(c.id)}
                right={
                  <div>
                    <div className="font-display text-xl font-extrabold text-gold-2">{s.mine}</div>
                    <div className="text-[11px] text-white/50">groupe {fmtAvg(s.avg)}</div>
                  </div>
                }
              />
            )
          })}
        </div>
      )}

      {tab === 'judges' && (
        <div className="space-y-2">
          {judges.length === 0 && <p className="py-10 text-center text-white/50">Pas encore de jurés…</p>}
          {judges.length > 1 && (
            <div className="mb-3 grid grid-cols-2 gap-2 text-center text-sm">
              <div className="rounded-2xl bg-white/5 p-3">
                <div className="text-2xl">🥰</div>
                <div className="text-white/60">Le plus généreux</div>
                <div className="font-bold" style={{ color: userColor(judges[0].name) }}>{judges[0].name}</div>
              </div>
              <div className="rounded-2xl bg-white/5 p-3">
                <div className="text-2xl">🧊</div>
                <div className="text-white/60">Le plus sévère</div>
                <div className="font-bold" style={{ color: userColor(judges[judges.length - 1].name) }}>{judges[judges.length - 1].name}</div>
              </div>
            </div>
          )}
          {judges.map((j) => {
            const fav = j.top ? candidateById.get(j.top.id) : null
            return (
              <div key={j.name} className="flex items-center gap-3 rounded-2xl bg-white/5 p-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-bold text-night"
                  style={{ background: userColor(j.name) }}
                >
                  {j.name[0]?.toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{j.name}</div>
                  <div className="truncate text-xs text-white/50">
                    {j.n} note{j.n > 1 ? 's' : ''}
                    {fav && <> · coup de cœur : {fav.region}</>}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-display text-lg font-extrabold">{fmtAvg(j.avg)}</div>
                  <div className="text-[10px] text-white/50">moy. donnée</div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
