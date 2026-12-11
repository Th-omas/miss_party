import { useMemo, useState } from 'react'
import { candidateById, candidates, show } from '../lib/config'
import { useStore } from '../lib/store'
import { displayPhoto, normalize, userColor } from '../lib/helpers'
import { CandidatePhoto } from './CandidatePhoto'

export function Pronos({ onOpen }: { onOpen: (id: string) => void }) {
  const { predictions, user, predict, statuses, photos, live } = useStore()
  const [picking, setPicking] = useState(false)
  const [q, setQ] = useState('')
  const mine = predictions.find((p) => p.user_name === user)
  const myPick = mine ? candidateById.get(mine.candidate_id) : undefined
  const winner = [...statuses.values()].find((s) => s.final_rank === 1)
  const winnerC = winner ? candidateById.get(winner.candidate_id) : undefined

  const tally = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const p of predictions) m.set(p.candidate_id, [...(m.get(p.candidate_id) ?? []), p.user_name])
    return [...m.entries()]
      .map(([id, users]) => ({ c: candidateById.get(id), users }))
      .filter((x) => x.c)
      .sort((a, b) => b.users.length - a.users.length)
  }, [predictions])

  const goodGuessers = winner ? predictions.filter((p) => p.candidate_id === winner.candidate_id).map((p) => p.user_name) : []
  // Une fois la shortlist connue, on ne propose que les candidates encore en lice
  const stillIn = (id: string) => {
    const anyStage = [...statuses.values()].some((s) => s.stage > 0)
    if (!anyStage) return true
    return (statuses.get(id)?.stage ?? 0) > 0
  }
  const pickable = candidates.filter((c) => normalize(`${c.name} ${c.region}`).includes(normalize(q)))

  return (
    <div className="px-3 pb-4 pt-3">
      <h2 className="text-center font-display text-2xl font-extrabold text-gold-grad">Qui sera {show.edition} ?</h2>

      {winnerC && (
        <div className="mt-4 rounded-3xl border border-gold/50 bg-gold/10 p-4 text-center">
          <div className="text-4xl">👑</div>
          <div className="font-display text-xl font-extrabold">{winnerC.name}</div>
          <div className="text-sm text-gold-2">Miss {winnerC.region}</div>
          <div className="mt-3 text-sm">
            {goodGuessers.length > 0 ? (
              <>🎉 Bravo à <b>{goodGuessers.join(', ')}</b> qui l'avai{goodGuessers.length > 1 ? 'ent' : 't'} prédit !</>
            ) : (
              <>Personne ne l'avait vue venir 😱</>
            )}
          </div>
        </div>
      )}

      {/* mon prono */}
      <div className="mt-4 rounded-3xl bg-white/5 p-4">
        <div className="text-sm text-white/60">Mon pronostic</div>
        {myPick ? (
          <div className="mt-2 flex items-center gap-3">
            <CandidatePhoto candidate={myPick} src={displayPhoto(myPick, photos, live.phase)} className="h-20 w-16 rounded-xl" />
            <div className="flex-1">
              <div className="font-display text-lg font-bold">{myPick.name}</div>
              <div className="text-sm text-gold-2">Miss {myPick.region}</div>
            </div>
          </div>
        ) : (
          <p className="mt-1 text-white/80">Pas encore de prono !</p>
        )}
        {!winner && (
          <button onClick={() => setPicking((v) => !v)} className="mt-3 w-full rounded-2xl bg-gold py-2.5 font-bold text-night">
            {picking ? 'Fermer' : myPick ? 'Changer mon prono' : 'Faire mon prono 🔮'}
          </button>
        )}
      </div>

      {picking && (
        <div className="mt-3">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="🔍 Filtrer…"
            className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-gold"
          />
          <div className="mt-2 grid grid-cols-3 gap-2">
            {pickable.map((c) => {
              const out = !stillIn(c.id)
              return (
                <button
                  key={c.id}
                  disabled={out}
                  onClick={() => {
                    predict(c.id)
                    setPicking(false)
                  }}
                  className={`relative overflow-hidden rounded-xl ring-1 ${mine?.candidate_id === c.id ? 'ring-2 ring-gold' : 'ring-white/10'} ${out ? 'opacity-30 grayscale' : ''}`}
                >
                  <CandidatePhoto candidate={c} src={displayPhoto(c, photos, live.phase)} className="aspect-[3/4] w-full" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-1.5 pt-6 text-left">
                    <div className="truncate text-[10px] font-semibold uppercase text-gold-2">{c.region}</div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* répartition */}
      <h3 className="mb-2 mt-6 font-bold">Les pronos du groupe ({predictions.length})</h3>
      {tally.length === 0 && <p className="text-sm text-white/50">Aucun prono pour l'instant.</p>}
      <div className="space-y-2">
        {tally.map(({ c, users }) => (
          <button key={c!.id} onClick={() => onOpen(c!.id)} className="w-full rounded-2xl bg-white/5 p-3 text-left">
            <div className="flex items-center justify-between">
              <span className="font-semibold">
                {c!.name} <span className="text-xs text-white/50">· {c!.region}</span>
              </span>
              <span className="font-display text-lg font-extrabold text-gold-2">{users.length}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gold" style={{ width: `${(users.length / predictions.length) * 100}%` }} />
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {users.map((u) => (
                <span key={u} className="text-xs" style={{ color: userColor(u) }}>
                  {u}
                </span>
              ))}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
