import { useMemo, useState } from 'react'
import { candidateById, candidates, GAME, MAX_TOTAL, RUNNER_UP_POINTS, WIN_POINTS } from '../lib/config'
import { useStore } from '../lib/store'
import { displayPhoto, normalize } from '../lib/helpers'
import { isEligible, ordinal } from '../lib/game'
import { CandidatePhoto } from './CandidatePhoto'
import { BetStepper } from './BetStepper'
import type { Candidate } from '../lib/types'
import type { CeremonyKind } from './Ceremony'

const STAGES = [1, 2, 3] as const

export function Game({ onOpen, onCeremony }: { onOpen: (id: string) => void; onCeremony: (k: CeremonyKind) => void }) {
  const { live, scores, user } = useStore()
  const stage = live.game_stage ?? 1
  const [view, setView] = useState<number>(Math.min(stage, 3))
  const me = scores.find((s) => s.user_name === user)
  const ranked = [...scores].sort((a, b) => b.total - a.total)
  const myRank = me ? ranked.findIndex((s) => s.user_name === user) + 1 : 0

  return (
    <div className="px-3 pb-4 pt-3">
      {/* en-tête : phase en cours + mon score */}
      <div className="rounded-3xl border border-gold/30 bg-gradient-to-br from-night-3 to-night-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-gold-2/80">Phase en cours</div>
            <div className="font-display text-2xl font-extrabold">
              {GAME[stage as 1].emoji} {GAME[stage as 1].label}
            </div>
          </div>
          <div className="text-right">
            <div className="font-display text-3xl font-extrabold text-gold-grad">{me?.total ?? 0}</div>
            <div className="text-[11px] text-white/50">
              pts / {MAX_TOTAL}
              {myRank > 0 && <> · {ordinal(myRank)}</>}
            </div>
          </div>
        </div>
        <p className="mt-2 text-sm text-white/70">{GAME[stage as 1].rule}</p>
        <AnnounceButtons onCeremony={onCeremony} />
      </div>

      {/* onglets de phase */}
      <div className="mt-3 flex gap-1.5 rounded-2xl bg-white/5 p-1">
        {STAGES.map((s) => {
          const state = s < stage ? '🔒' : s === stage ? '🟢' : '⏳'
          return (
            <button
              key={s}
              onClick={() => setView(s)}
              className={`flex-1 rounded-xl py-2 text-xs font-bold ${view === s ? 'bg-gold text-night' : 'text-white/70'}`}
            >
              {state} {GAME[s].short}
            </button>
          )
        })}
      </div>

      {view <= 2 ? <BetsView stage={view as 1 | 2} onOpen={onOpen} /> : <FinalView onOpen={onOpen} />}
    </div>
  )
}

function BetsView({ stage, onOpen }: { stage: 1 | 2; onOpen: (id: string) => void }) {
  const { live, statuses, myBets, bets, photos, user, scores } = useStore()
  const [q, setQ] = useState('')
  const [onlyMine, setOnlyMine] = useState(false)
  const open = live.game_stage === stage
  const past = live.game_stage > stage
  const future = live.game_stage < stage
  const mine = myBets(stage)
  const used = [...mine.values()].reduce((a, b) => a + b, 0)
  const budget = GAME[stage].budget
  const me = scores.find((s) => s.user_name === user)
  const gain = stage === 1 ? me?.p1 ?? 0 : me?.p2 ?? 0
  const qualifiedStage = stage === 1 ? (s?: number) => !!s && s > 0 : (s?: number) => s === 5

  // Total noté par le groupe (révélé une fois la phase verrouillée)
  const groupTotals = useMemo(() => {
    const m = new Map<string, { pts: number; players: number }>()
    for (const b of bets) {
      if (b.stage !== stage || b.points === 0) continue
      const x = m.get(b.candidate_id) ?? { pts: 0, players: 0 }
      x.pts += b.points
      x.players += 1
      m.set(b.candidate_id, x)
    }
    return m
  }, [bets, stage])
  const nPlayers = new Set(bets.filter((b) => b.stage === stage && b.points > 0).map((b) => b.user_name)).size

  const list = candidates.filter((c) => {
    if (!isEligible(stage, c.id, statuses)) return false
    if (onlyMine && !mine.get(c.id)) return false
    if (q && !normalize(`${c.name} ${c.region}`).includes(normalize(q))) return false
    return true
  })
  if (past) list.sort((a, b) => (groupTotals.get(b.id)?.pts ?? 0) - (groupTotals.get(a.id)?.pts ?? 0))

  if (future) {
    return (
      <div className="py-12 text-center text-white/60">
        <div className="text-4xl">⏳</div>
        <p className="mt-2">Cette phase s'ouvrira quand le Top {stage === 2 ? 12 : 5} sera annoncé.</p>
        <p className="mt-1 text-sm">{GAME[stage].rule}</p>
      </div>
    )
  }

  return (
    <div className="mt-3">
      {/* budget */}
      <div className="sticky top-[var(--header-h)] z-20 -mx-3 bg-night/90 px-3 pb-2 pt-1 backdrop-blur-md">
        <div className="flex items-baseline justify-between text-sm">
          {open ? (
            <span>
              Reste <b className={used === budget ? 'text-green-400' : 'text-gold-2'}>{budget - used}</b> / {budget} pts
            </span>
          ) : (
            <span>
              🔒 Verrouillé · tu as gagné <b className="text-gold-2">{gain} pts</b>
            </span>
          )}
          <span className="text-xs text-white/50">{nPlayers} joueur{nPlayers > 1 ? 's' : ''}</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-all ${used === budget ? 'bg-green-400' : 'bg-gold'}`}
            style={{ width: `${(used / budget) * 100}%` }}
          />
        </div>
        <div className="mt-2 flex items-center gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="🔍 Région ou nom…"
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-sm outline-none focus:border-gold"
          />
          <button
            onClick={() => setOnlyMine((v) => !v)}
            className={`shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-bold ${onlyMine ? 'bg-gold text-night' : 'bg-white/8 text-white/70'}`}
          >
            Mes notes
          </button>
        </div>
      </div>

      <div className="mt-2 space-y-1.5">
        {list.map((c) => {
          const st = statuses.get(c.id)
          const qualified = qualifiedStage(st?.stage)
          const myPts = mine.get(c.id) ?? 0
          const group = groupTotals.get(c.id)
          return (
            <div
              key={c.id}
              className={`flex items-center gap-2.5 rounded-2xl p-1.5 pr-2 ${qualified ? 'bg-green-500/15 ring-1 ring-green-500/40' : myPts ? 'bg-gold/10' : 'bg-white/5'}`}
            >
              <button onClick={() => onOpen(c.id)} className="shrink-0">
                <CandidatePhoto candidate={c} src={displayPhoto(c, photos, live.phase)} className="h-14 w-11 rounded-lg" />
              </button>
              <button onClick={() => onOpen(c.id)} className="min-w-0 flex-1 text-left">
                <div className="truncate font-display text-base font-extrabold uppercase leading-tight tracking-wide text-gold-2">
                  {c.region}
                </div>
                <div className="truncate text-xs text-white/60">
                  {c.name}
                  {qualified && <span className="ml-1 font-bold text-green-400">✓ qualifiée</span>}
                </div>
                {past && group && (
                  <div className="text-[11px] text-white/50">
                    Groupe : {group.pts} pts ({group.players} joueur{group.players > 1 ? 's' : ''})
                  </div>
                )}
              </button>
              {open ? (
                <BetStepper candidateId={c.id} stage={stage} />
              ) : (
                <div className={`shrink-0 text-right font-display text-lg font-extrabold ${myPts ? (qualified ? 'text-green-400' : 'text-white/60') : 'text-white/20'}`}>
                  {myPts ? `${qualified ? '+' : ''}${myPts}` : '0'}
                </div>
              )}
            </div>
          )
        })}
        {list.length === 0 && <p className="py-8 text-center text-white/50">Aucune candidate</p>}
      </div>
      {open && <p className="mt-3 text-center text-xs text-white/40">Les notes des autres seront révélées à la fin de la phase 🤫</p>}
    </div>
  )
}

function FinalView({ onOpen }: { onOpen: (id: string) => void }) {
  const { live, statuses, predictions, user, setFinalPick, photos } = useStore()
  const stage = live.game_stage
  const open = stage === 3
  const mine = predictions.find((p) => p.user_name === user)
  const winner = [...statuses.values()].find((s) => s.final_rank === 1)?.candidate_id
  const runnerUp = [...statuses.values()].find((s) => s.final_rank === 2)?.candidate_id
  const eligible = candidates.filter((c) => isEligible(3, c.id, statuses))

  if (stage < 3) {
    return (
      <div className="py-12 text-center text-white/60">
        <div className="text-4xl">⏳</div>
        <p className="mt-2">La finale s'ouvrira avec l'annonce du Top 5.</p>
        <p className="mt-1 text-sm">{GAME[3].rule}</p>
      </div>
    )
  }

  const Pick = ({ label, pts, id, actual }: { label: string; pts: number; id?: string | null; actual?: string }) => {
    const c = id ? candidateById.get(id) : undefined
    const result = actual ? (id === actual ? 'win' : 'lose') : null
    return (
      <div className={`flex-1 rounded-2xl p-3 text-center ${result === 'win' ? 'bg-green-500/20 ring-1 ring-green-400' : result === 'lose' ? 'bg-white/5 opacity-60' : 'bg-white/5'}`}>
        <div className="text-xs text-white/60">{label}</div>
        <div className="text-[11px] text-gold-2">+{pts} pts</div>
        {c ? (
          <button onClick={() => onOpen(c.id)} className="mt-1 w-full">
            <div className="font-display text-base font-extrabold uppercase text-gold-2">{c.region}</div>
            <div className="truncate text-xs text-white/70">{c.name}</div>
          </button>
        ) : (
          <div className="mt-2 text-sm text-white/40">à choisir</div>
        )}
        {result === 'win' && <div className="mt-1 text-sm font-bold text-green-400">✓ Bien joué !</div>}
      </div>
    )
  }

  // répartition des pronos du groupe (révélée à la fin)
  const tally = (key: 'candidate_id' | 'runner_up_id') => {
    const m = new Map<string, string[]>()
    for (const p of predictions) {
      const id = p[key]
      if (id) m.set(id, [...(m.get(id) ?? []), p.user_name])
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length)
  }

  return (
    <div className="mt-3 space-y-4">
      <div className="flex gap-2">
        <Pick label="👑 Ma Miss France" pts={WIN_POINTS} id={mine?.candidate_id} actual={winner} />
        <Pick label="🥈 Ma 1re dauphine" pts={RUNNER_UP_POINTS} id={mine?.runner_up_id} actual={runnerUp} />
      </div>

      {open && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {eligible.map((c: Candidate) => {
            const isW = mine?.candidate_id === c.id
            const isR = mine?.runner_up_id === c.id
            return (
              <div key={c.id} className={`overflow-hidden rounded-2xl bg-night-2 ring-1 ${isW ? 'ring-2 ring-gold' : isR ? 'ring-2 ring-slate-300' : 'ring-white/10'}`}>
                <button onClick={() => onOpen(c.id)} className="relative block w-full">
                  <CandidatePhoto candidate={c} src={displayPhoto(c, photos, live.phase)} className="aspect-[3/4] w-full" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 to-transparent p-2 pt-8 text-left">
                    <div className="font-display text-base font-extrabold uppercase leading-tight text-gold-2">{c.region}</div>
                    <div className="truncate text-[11px] text-white/70">{c.name}</div>
                  </div>
                </button>
                <div className="grid grid-cols-2 gap-1 p-1">
                  <button
                    onClick={() => setFinalPick('winner', isW ? null : c.id)}
                    className={`rounded-lg py-1.5 text-xs font-bold ${isW ? 'bg-gold text-night' : 'bg-white/8'}`}
                  >
                    👑 Miss
                  </button>
                  <button
                    onClick={() => setFinalPick('runnerUp', isR ? null : c.id)}
                    className={`rounded-lg py-1.5 text-xs font-bold ${isR ? 'bg-slate-200 text-night' : 'bg-white/8'}`}
                  >
                    🥈 Dauph.
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {stage >= 4 && (
        <div className="space-y-3">
          {(['candidate_id', 'runner_up_id'] as const).map((k) => (
            <div key={k}>
              <h3 className="mb-1.5 font-bold">{k === 'candidate_id' ? '👑 Pronos Miss France' : '🥈 Pronos 1re dauphine'}</h3>
              {tally(k).map(([id, users]) => {
                const c = candidateById.get(id)
                const good = id === (k === 'candidate_id' ? winner : runnerUp)
                return (
                  <div key={id} className={`mb-1 flex items-center justify-between rounded-xl px-3 py-2 text-sm ${good ? 'bg-green-500/20' : 'bg-white/5'}`}>
                    <span className="font-bold uppercase text-gold-2">{c?.region ?? id}</span>
                    <span className="truncate pl-2 text-right text-xs text-white/70">{users.join(', ')}</span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
      {open && <p className="text-center text-xs text-white/40">Modifiable jusqu'au verdict final 🔒</p>}
    </div>
  )
}

/** Revoir les annonces déjà faites (Top 12, Top 5, verdict). */
function AnnounceButtons({ onCeremony }: { onCeremony: (k: CeremonyKind) => void }) {
  const { statuses } = useStore()
  const all = [...statuses.values()]
  const items: { k: CeremonyKind; label: string; show: boolean }[] = [
    { k: 'top12', label: `✨ Top ${12}`, show: all.some((s) => s.stage > 0) },
    { k: 'top5', label: '✨ Top 5', show: all.some((s) => s.stage === 5) },
    { k: 'final', label: '👑 Verdict', show: all.some((s) => s.final_rank) },
  ]
  if (!items.some((i) => i.show)) return null
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {items
        .filter((i) => i.show)
        .map((i) => (
          <button key={i.k} onClick={() => onCeremony(i.k)} className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold">
            {i.label}
          </button>
        ))}
    </div>
  )
}
