import { useMemo } from 'react'
import { candidateById, FINAL_SIZE, RANK_LABELS, SEMI_SIZE } from '../lib/config'
import { useStore } from '../lib/store'
import { displayPhoto, userColor } from '../lib/helpers'
import { ordinal } from '../lib/game'
import { CandidatePhoto } from './CandidatePhoto'
import type { Candidate, CandidateStatus, PlayerScore } from '../lib/types'

export type CeremonyKind = 'top12' | 'top5' | 'final'

const revealOrder = (a: CandidateStatus, b: CandidateStatus) =>
  (a.updated_at ?? '9999').localeCompare(b.updated_at ?? '9999')

/** Annonce plein écran : la shortlist se remplit au fil des déclarations de la régie. */
export function Ceremony({ kind, onClose }: { kind: CeremonyKind; onClose: () => void }) {
  const { statuses, photos, live, myBets, predictions, scores, user } = useStore()

  const target = kind === 'top12' ? SEMI_SIZE : kind === 'top5' ? FINAL_SIZE : FINAL_SIZE
  const noteStage = kind === 'top12' ? 1 : 2
  const notes = myBets(noteStage)
  const scoreKey: keyof PlayerScore = kind === 'top12' ? 'p1' : kind === 'top5' ? 'p2' : 'total'

  const revealed = useMemo(() => {
    const list = [...statuses.values()]
      .filter((s) => (kind === 'top12' ? s.stage > 0 : kind === 'top5' ? s.stage === FINAL_SIZE : !!s.final_rank))
      .sort(revealOrder)
    return list.map((s) => ({ s, c: candidateById.get(s.candidate_id) })).filter((x): x is { s: CandidateStatus; c: Candidate } => !!x.c)
  }, [statuses, kind])

  const last = revealed[revealed.length - 1]
  const winnerDeclared = kind === 'final' && revealed.some((x) => x.s.final_rank === 1)
  const complete = kind === 'final' ? winnerDeclared : revealed.length >= target
  const me = scores.find((s) => s.user_name === user)
  const myPick = predictions.find((p) => p.user_name === user)
  const ranked = [...scores].sort((a, b) => (b[scoreKey] as number) - (a[scoreKey] as number))

  const gainFor = (id: string, s: CandidateStatus) => {
    if (kind !== 'final') return notes.get(id) ?? 0
    if (s.final_rank === 1 && myPick?.candidate_id === id) return 50
    if (s.final_rank === 2 && myPick?.runner_up_id === id) return 30
    return 0
  }

  const title = kind === 'top12' ? `Le Top ${SEMI_SIZE}` : kind === 'top5' ? `Le Top ${FINAL_SIZE}` : 'Le verdict'

  return (
    <div className="fixed inset-0 z-[55] overflow-y-auto bg-night/95 backdrop-blur-md animate-fade-in">
      <div className="safe-top mx-auto max-w-lg px-4 pb-10">
        <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between bg-night/90 px-4 py-3 backdrop-blur">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[.3em] text-white/50">Annonce</div>
            <h2 className="font-display text-2xl font-extrabold text-gold-grad">✨ {title}</h2>
          </div>
          <button onClick={onClose} className="h-10 w-10 rounded-full bg-white/10 text-lg" aria-label="Fermer">
            ✕
          </button>
        </div>

        {/* progression */}
        {kind !== 'final' && (
          <div className="mt-1">
            <div className="flex items-baseline justify-between text-sm">
              <span>
                <b className="font-display text-2xl text-gold-2">{revealed.length}</b> / {target} Miss retenues
              </span>
              <span className="text-white/60">
                Ton score : <b className="text-gold-2">{(me?.[scoreKey] as number) ?? 0} pts</b>
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-gold to-rose transition-all duration-700" style={{ width: `${(revealed.length / target) * 100}%` }} />
            </div>
          </div>
        )}

        {/* dernière Miss annoncée */}
        {last && (
          <div key={last.c.id} className="mt-4 overflow-hidden rounded-3xl bg-night-2 ring-2 ring-gold animate-pop">
            <div className="relative">
              <CandidatePhoto candidate={last.c} src={displayPhoto(last.c, photos, live.phase)} className="aspect-[4/3] w-full" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4">
                {last.s.final_rank && <div className="text-sm font-bold text-gold">{RANK_LABELS[last.s.final_rank]}</div>}
                <div className="font-display text-4xl font-extrabold uppercase leading-none text-gold-grad">{last.c.region}</div>
                <div className="mt-1 text-lg font-semibold">{last.c.name}</div>
              </div>
              <GainBadge gain={gainFor(last.c.id, last.s)} kind={kind} big />
            </div>
          </div>
        )}
        {!last && <p className="py-16 text-center text-white/50">En attente de la première annonce… 🥁</p>}

        {/* shortlist */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {revealed.map(({ s, c }, i) => (
            <div key={c.id} className={`relative overflow-hidden rounded-xl bg-night-2 ring-1 ${i === revealed.length - 1 ? 'ring-gold' : 'ring-white/10'}`}>
              <CandidatePhoto candidate={c} src={displayPhoto(c, photos, live.phase)} className="aspect-[3/4] w-full" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 to-transparent p-1.5 pt-6">
                {s.final_rank && <div className="text-[9px] font-bold text-gold">{RANK_LABELS[s.final_rank]}</div>}
                <div className="font-display text-xs font-extrabold uppercase leading-tight text-gold-2 [overflow-wrap:anywhere]">{c.region}</div>
              </div>
              <GainBadge gain={gainFor(c.id, s)} kind={kind} />
            </div>
          ))}
          {kind !== 'final' &&
            Array.from({ length: Math.max(0, target - revealed.length) }, (_, i) => (
              <div key={`empty-${i}`} className="flex aspect-[3/4] items-center justify-center rounded-xl border border-dashed border-white/15 font-display text-3xl text-white/15">
                ?
              </div>
            ))}
        </div>

        {/* classement une fois la shortlist complète */}
        {complete && (
          <section className="mt-6 rounded-3xl border border-gold/40 bg-gradient-to-b from-gold/15 to-transparent p-4 animate-fade-in">
            <h3 className="text-center font-display text-xl font-extrabold text-gold-grad">
              🏆 Classement {kind === 'final' ? 'final' : `après le ${title.replace('Le ', '')}`}
            </h3>
            <div className="mt-3 space-y-1.5">
              {ranked.map((p, i) => (
                <div key={p.user_name} className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${p.user_name === user ? 'bg-gold/20 ring-1 ring-gold/60' : 'bg-white/5'}`}>
                  <span className="w-8 text-center text-lg">{['🥇', '🥈', '🥉'][i] ?? <span className="font-display text-sm font-bold text-white/50">{ordinal(i + 1)}</span>}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold" style={{ color: userColor(p.user_name) }}>
                    {p.user_name}
                  </span>
                  <span className="font-display text-xl font-extrabold text-gold-2">{p[scoreKey] as number}</span>
                </div>
              ))}
              {ranked.length === 0 && <p className="text-center text-sm text-white/50">Personne n'a joué 🤷</p>}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

function GainBadge({ gain, kind, big = false }: { gain: number; kind: CeremonyKind; big?: boolean }) {
  const label = kind === 'final' ? (gain ? `+${gain}` : '') : gain ? `+${gain}` : '0'
  if (!label) return null
  return (
    <span
      className={`absolute right-1.5 top-1.5 rounded-full font-black shadow ${big ? 'px-3 py-1 text-lg' : 'px-1.5 py-0.5 text-[11px]'} ${
        gain ? 'bg-green-500 text-night' : 'bg-black/60 text-white/60'
      }`}
    >
      {label}
      {big && kind !== 'final' && <span className="ml-1 text-xs font-bold">{gain ? 'pts pour toi' : 'tu ne l’avais pas notée'}</span>}
    </span>
  )
}
