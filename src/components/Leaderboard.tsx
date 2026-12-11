import { useMemo, useState } from 'react'
import { candidateById, candidates, GAME, MAX_TOTAL, RANK_LABELS } from '../lib/config'
import { ordinal } from '../lib/game'
import { useStore } from '../lib/store'
import { displayPhoto, statusLabel, userColor } from '../lib/helpers'
import { CandidatePhoto } from './CandidatePhoto'
import type { Candidate } from '../lib/types'

type Tab = 'game' | 'mine' | 'group'

function Row({ rank, c, right, onOpen }: { rank: number; c: Candidate; right: React.ReactNode; onOpen: () => void }) {
  const { statuses, photos, live } = useStore()
  const status = statusLabel(statuses.get(c.id))
  const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 rounded-2xl bg-white/5 p-2 text-left active:bg-white/10">
      <div className="w-8 text-center font-display text-lg font-extrabold text-white/70">{medal ?? rank}</div>
      <CandidatePhoto candidate={c} src={displayPhoto(c, photos, live.phase)} className="h-14 w-11 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-display text-base font-extrabold uppercase leading-tight tracking-wide text-gold-2">{c.region}</div>
        <div className="flex items-center gap-1.5 text-xs text-white/60">
          <span className="truncate">{c.name}</span>
          {status && <span className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-bold ${status.cls}`}>{status.text}</span>}
        </div>
      </div>
      <div className="shrink-0 text-right">{right}</div>
    </button>
  )
}

export function Leaderboard({ onOpen }: { onOpen: (id: string) => void }) {
  const { statuses, live, myBets, groupBets } = useStore()
  const [tab, setTab] = useState<Tab>('game')
  const gameStage = live.game_stage ?? 1
  const [betStage, setBetStage] = useState<1 | 2>(gameStage >= 2 ? 2 : 1)

  const official = useMemo(
    () =>
      [...statuses.values()]
        .filter((s) => s.final_rank)
        .sort((a, b) => a.final_rank! - b.final_rank!)
        .map((s) => ({ rank: s.final_rank!, c: candidateById.get(s.candidate_id) }))
        .filter((x): x is { rank: number; c: Candidate } => !!x.c),
    [statuses],
  )

  const mine = myBets(betStage)
  const mineList = candidates.filter((c) => mine.get(c.id)).sort((a, b) => mine.get(b.id)! - mine.get(a.id)!)
  const revealed = betStage < gameStage
  const group = groupBets(betStage)
  const groupList = candidates.filter((c) => group.get(c.id)).sort((a, b) => group.get(b.id)!.pts - group.get(a.id)!.pts)
  const qualified = (id: string) => {
    const st = statuses.get(id)?.stage ?? 0
    return betStage === 1 ? st > 0 : st === 5
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'game', label: '🏆 Joueurs' },
    { id: 'mine', label: '🎯 Mes notes' },
    { id: 'group', label: '👯 Groupe' },
  ]

  return (
    <div className="px-3 pb-4 pt-3">
      {official.length > 0 && (
        <section className="mb-5 rounded-3xl border border-gold/40 bg-gradient-to-b from-gold/20 to-transparent p-3">
          <h2 className="mb-2 text-center font-display text-xl font-extrabold text-gold-grad">Résultats officiels</h2>
          <div className="space-y-2">
            {official.map(({ rank, c }) => (
              <Row key={c.id} rank={rank} c={c} onOpen={() => onOpen(c.id)} right={<div className="text-xs font-bold text-gold-2">{RANK_LABELS[rank]}</div>} />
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

      {tab === 'game' && <GamePodium />}

      {tab !== 'game' && (
        <div className="mb-3 flex gap-1.5">
          {([1, 2] as const).map((s) => (
            <button
              key={s}
              onClick={() => setBetStage(s)}
              className={`flex-1 rounded-full py-1.5 text-xs font-bold ${betStage === s ? 'bg-white text-night' : 'bg-white/8 text-white/60'}`}
            >
              {s < gameStage ? '🔒 ' : ''}
              {GAME[s].label}
            </button>
          ))}
        </div>
      )}

      {tab === 'mine' && (
        <div className="space-y-2">
          {mineList.length === 0 && <p className="py-10 text-center text-white/50">Aucune note dans cette phase 👀</p>}
          {mineList.map((c, i) => (
            <Row
              key={c.id}
              rank={i + 1}
              c={c}
              onOpen={() => onOpen(c.id)}
              right={
                <div>
                  <div className={`font-display text-xl font-extrabold ${qualified(c.id) ? 'text-green-400' : 'text-gold-2'}`}>{mine.get(c.id)}</div>
                  <div className="text-[11px] text-white/50">{qualified(c.id) ? '✓ gagné' : 'pts'}</div>
                </div>
              }
            />
          ))}
        </div>
      )}

      {tab === 'group' && (
        <div className="space-y-2">
          {!revealed ? (
            <p className="py-10 text-center text-white/50">🤫 Les notes du groupe seront révélées à la fin de la phase.</p>
          ) : (
            <>
              {groupList.length === 0 && <p className="py-10 text-center text-white/50">Aucune note dans cette phase.</p>}
              {groupList.map((c, i) => {
                const g = group.get(c.id)!
                return (
                  <Row
                    key={c.id}
                    rank={i + 1}
                    c={c}
                    onOpen={() => onOpen(c.id)}
                    right={
                      <div>
                        <div className={`font-display text-xl font-extrabold ${qualified(c.id) ? 'text-green-400' : 'text-gold-2'}`}>{g.pts}</div>
                        <div className="text-[11px] text-white/50">
                          {g.players.length} joueur{g.players.length > 1 ? 's' : ''}
                        </div>
                      </div>
                    }
                  />
                )
              })}
            </>
          )}
        </div>
      )}
    </div>
  )
}

type ScoreKey = 'total' | 'p1' | 'p2' | 'p3'

function GamePodium() {
  const { scores, user, live } = useStore()
  const [key, setKey] = useState<ScoreKey>('total')
  const ranked = useMemo(() => [...scores].sort((a, b) => b[key] - a[key] || a.user_name.localeCompare(b.user_name)), [scores, key])
  // rang avec ex-aequo
  const rankOf = (i: number) => {
    let r = i
    while (r > 0 && ranked[r - 1][key] === ranked[i][key]) r--
    return r + 1
  }
  const keys: { id: ScoreKey; label: string; max: number }[] = [
    { id: 'total', label: 'Total', max: MAX_TOTAL },
    { id: 'p1', label: GAME[1].short, max: 120 },
    { id: 'p2', label: GAME[2].short, max: 50 },
    { id: 'p3', label: GAME[3].short, max: 80 },
  ]
  const max = keys.find((k) => k.id === key)!.max
  const top = ranked.slice(0, 3)
  const order = [1, 0, 2] // 2e, 1er, 3e
  const heights = ['h-28', 'h-20', 'h-14']
  const medals = ['🥇', '🥈', '🥉']

  if (scores.length === 0) {
    return <p className="py-10 text-center text-white/50">Personne n'a encore noté. Direction l'onglet 🎯 Jeu !</p>
  }

  return (
    <div>
      <div className="mb-4 flex gap-1.5">
        {keys.map((k) => (
          <button
            key={k.id}
            onClick={() => setKey(k.id)}
            className={`flex-1 rounded-full py-1.5 text-xs font-bold ${key === k.id ? 'bg-white text-night' : 'bg-white/8 text-white/60'}`}
          >
            {k.label}
          </button>
        ))}
      </div>

      {/* podium */}
      <div className="flex items-end justify-center gap-2 px-2">
        {order.map((i) => {
          const p = top[i]
          if (!p) return <div key={i} className="flex-1" />
          const r = rankOf(i)
          return (
            <div key={p.user_name} className="flex flex-1 flex-col items-center">
              <div className="text-3xl">{medals[r - 1] ?? ''}</div>
              <div
                className="mt-1 flex h-12 w-12 items-center justify-center rounded-full text-xl font-black text-night ring-2 ring-white/30"
                style={{ background: userColor(p.user_name) }}
              >
                {p.user_name[0]?.toUpperCase()}
              </div>
              <div className={`mt-1 max-w-full truncate text-sm font-bold ${p.user_name === user ? 'text-gold' : ''}`}>{p.user_name}</div>
              <div className="font-display text-xl font-extrabold text-gold-2">{p[key]}</div>
              <div
                className={`mt-1 w-full rounded-t-xl ${heights[r - 1] ?? 'h-10'} ${r === 1 ? 'bg-gradient-to-b from-gold to-gold/40' : r === 2 ? 'bg-gradient-to-b from-slate-300 to-slate-300/30' : 'bg-gradient-to-b from-amber-700 to-amber-700/30'}`}
              >
                <div className="pt-1 text-center font-display text-2xl font-extrabold text-night/70">{r}</div>
              </div>
            </div>
          )
        })}
      </div>

      {/* classement complet */}
      <div className="mt-4 space-y-1.5">
        {ranked.map((p, i) => (
          <div
            key={p.user_name}
            className={`flex items-center gap-3 rounded-2xl p-2.5 ${p.user_name === user ? 'bg-gold/15 ring-1 ring-gold/50' : 'bg-white/5'}`}
          >
            <div className="w-8 text-center font-display font-extrabold text-white/60">{ordinal(rankOf(i))}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold" style={{ color: userColor(p.user_name) }}>
                {p.user_name}
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gold transition-all duration-700" style={{ width: `${(p[key] / max) * 100}%` }} />
              </div>
              {key === 'total' && (
                <div className="mt-0.5 text-[10px] text-white/40">
                  {GAME[1].short} {p.p1} · {GAME[2].short} {p.p2} · Finale {p.p3}
                </div>
              )}
            </div>
            <div className="text-right font-display text-xl font-extrabold text-gold-2">{p[key]}</div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-white/40">
        Phase en cours : {GAME[(live.game_stage ?? 1) as 1].label} · les scores bougent dès que la régie coche les qualifiées
      </p>
    </div>
  )
}
