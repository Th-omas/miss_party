import { useMemo, useState } from 'react'
import { candidates, candidateById, FINAL_SIZE, GAME, PHASES, RANK_LABELS, SEMI_SIZE } from '../lib/config'
import { useStore } from '../lib/store'
import { normalize } from '../lib/helpers'
import { CandidatePhoto } from './CandidatePhoto'

export function AdminLogin({ onClose }: { onClose: () => void }) {
  const { adminLogin } = useStore()
  const [pin, setPin] = useState('')
  const [err, setErr] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur animate-fade-in" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          const ok = await adminLogin(pin)
          setBusy(false)
          if (!ok) {
            setErr(true)
            setPin('')
          }
        }}
        className="w-full max-w-xs rounded-3xl bg-night-2 p-6 text-center"
      >
        <div className="text-4xl">🎬</div>
        <h2 className="mt-1 font-bold">Accès régie</h2>
        <input
          autoFocus
          type="password"
          inputMode="numeric"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value)
            setErr(false)
          }}
          placeholder="Code PIN"
          className={`mt-4 w-full rounded-2xl border bg-white/5 px-4 py-3 text-center text-2xl tracking-[.5em] outline-none ${err ? 'border-red-500' : 'border-white/15 focus:border-gold'}`}
        />
        {err && <p className="mt-2 text-sm text-red-400">Mauvais code 🙅</p>}
        <button disabled={!pin || busy} className="mt-4 w-full rounded-2xl bg-gold py-3 font-bold text-night disabled:opacity-40">
          {busy ? '…' : 'Entrer'}
        </button>
      </form>
    </div>
  )
}

export function AdminPanel({ onClose }: { onClose: () => void }) {
  const { live, statuses, setLive, setStatus, adminLogout, resetAll, setGameStage, bets } = useStore()
  const gameStage = live.game_stage ?? 1
  const [q, setQ] = useState('')
  const current = live.active_candidate_id ? candidateById.get(live.active_candidate_id) : undefined
  const idx = current ? candidates.findIndex((c) => c.id === current.id) : -1

  const nSemi = [...statuses.values()].filter((s) => s.stage > 0).length
  const nFinal = [...statuses.values()].filter((s) => s.stage === FINAL_SIZE).length

  const list = useMemo(() => {
    const nq = normalize(q.trim())
    return candidates.filter((c) => !nq || normalize(`${c.name} ${c.region}`).includes(nq))
  }, [q])

  const go = (delta: number) => {
    const i = idx < 0 ? 0 : (idx + delta + candidates.length) % candidates.length
    setLive(candidates[i].id)
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-night animate-fade-in">
      <div className="safe-top sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-night/95 px-4 py-3 backdrop-blur">
        <h2 className="font-display text-xl font-extrabold text-gold-grad">🎬 Régie</h2>
        <div className="flex gap-2">
          <button
            onClick={() => {
              adminLogout()
              onClose()
            }}
            className="rounded-full bg-white/10 px-3 py-1.5 text-xs"
          >
            Déconnexion
          </button>
          <button onClick={onClose} className="rounded-full bg-gold px-3 py-1.5 text-xs font-bold text-night">
            Fermer
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-lg space-y-6 p-4 pb-16">
        {/* phase du jeu */}
        <section className="rounded-2xl border border-gold/40 bg-gold/10 p-3">
          <h3 className="mb-1 text-sm font-bold uppercase tracking-wider text-gold-2">🎯 Phase du jeu</h3>
          <p className="mb-2 text-xs text-white/60">Passer à la phase suivante verrouille les notes de la phase en cours.</p>
          <div className="grid grid-cols-2 gap-2">
            {([1, 2, 3, 4] as const).map((g) => (
              <button
                key={g}
                onClick={() => {
                  if (g === gameStage) return
                  const msg =
                    g > gameStage
                      ? `Passer en « ${GAME[g].label} » ? Les notes de « ${GAME[gameStage as 1].label} » seront verrouillées.`
                      : `Revenir en « ${GAME[g].label} » ? (rouvre les notes de cette phase)`
                  if (confirm(msg)) setGameStage(g)
                }}
                className={`rounded-xl px-3 py-2.5 text-left text-sm font-bold ${gameStage === g ? 'bg-gold text-night' : g < gameStage ? 'bg-white/5 text-white/40' : 'bg-white/10'}`}
              >
                {g < gameStage ? '🔒' : GAME[g].emoji} {GAME[g].label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-white/50">
            {new Set(bets.filter((b) => b.stage === gameStage && b.points > 0).map((b) => b.user_name)).size} joueur(s) ont noté dans la phase en cours
          </p>
        </section>

        {/* phase du show (photos) */}
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-white/60">Tableau en cours (pour les photos)</h3>
          <div className="grid grid-cols-2 gap-2">
            {PHASES.map((p) => (
              <button
                key={p.id}
                onClick={() => setLive(live.active_candidate_id, p.id)}
                className={`rounded-xl px-3 py-2 text-left text-sm font-semibold ${live.phase === p.id ? 'bg-gold text-night' : 'bg-white/8'}`}
              >
                {p.emoji} {p.label}
              </button>
            ))}
          </div>
        </section>

        {/* direct */}
        <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-3">
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-red-300">● À l'écran</h3>
          {current ? (
            <div className="flex items-center gap-3">
              <CandidatePhoto candidate={current} className="h-16 w-12 rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{current.name}</div>
                <div className="text-sm text-white/60">Miss {current.region}</div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-white/60">Personne en direct</p>
          )}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button onClick={() => go(-1)} className="rounded-xl bg-white/10 py-2.5 text-sm font-bold">
              ◀ Préc.
            </button>
            <button onClick={() => setLive(null)} disabled={!current} className="rounded-xl bg-white/10 py-2.5 text-sm disabled:opacity-40">
              ⏹ Couper
            </button>
            <button onClick={() => go(1)} className="rounded-xl bg-red-600 py-2.5 text-sm font-bold">
              Suiv. ▶
            </button>
          </div>
        </section>

        {/* liste */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white/60">Candidates</h3>
            <div className="flex gap-2 text-xs">
              <span className={`rounded-full px-2 py-0.5 ${nSemi === SEMI_SIZE ? 'bg-green-600' : 'bg-violet-600'}`}>
                Top {SEMI_SIZE} : {nSemi}/{SEMI_SIZE}
              </span>
              <span className={`rounded-full px-2 py-0.5 ${nFinal === FINAL_SIZE ? 'bg-green-600' : 'bg-rose'}`}>
                Top {FINAL_SIZE} : {nFinal}/{FINAL_SIZE}
              </span>
            </div>
          </div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="🔍 Rechercher…"
            className="mb-2 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-gold"
          />
          <div className="space-y-2">
            {list.map((c) => {
              const s = statuses.get(c.id)
              const stage = s?.stage ?? 0
              const rank = s?.final_rank ?? null
              const isLive = live.active_candidate_id === c.id
              return (
                <div key={c.id} className={`rounded-2xl p-2 ${isLive ? 'bg-red-600/25 ring-1 ring-red-500' : 'bg-white/5'}`}>
                  <div className="flex items-center gap-2">
                    <CandidatePhoto candidate={c} className="h-12 w-9 shrink-0 rounded-md" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{c.region}</div>
                      <div className="truncate text-xs text-white/60">
                        {c.name}
                      </div>
                    </div>
                    <button
                      onClick={() => setLive(isLive ? null : c.id)}
                      className={`shrink-0 rounded-lg px-2.5 py-2 text-xs font-bold ${isLive ? 'bg-red-600' : 'bg-white/10'}`}
                    >
                      📺 {isLive ? 'Live' : 'Direct'}
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      onClick={() => setStatus(c.id, stage > 0 ? 0 : SEMI_SIZE, null)}
                      className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${stage > 0 ? 'bg-violet-600' : 'bg-white/8 text-white/60'}`}
                    >
                      Top {SEMI_SIZE}
                    </button>
                    <button
                      onClick={() => setStatus(c.id, stage === FINAL_SIZE ? SEMI_SIZE : FINAL_SIZE, stage === FINAL_SIZE ? null : rank)}
                      className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${stage === FINAL_SIZE ? 'bg-rose' : 'bg-white/8 text-white/60'}`}
                    >
                      Top {FINAL_SIZE}
                    </button>
                    <select
                      value={rank ?? ''}
                      onChange={(e) => {
                        const r = e.target.value ? Number(e.target.value) : null
                        setStatus(c.id, r ? FINAL_SIZE : stage, r)
                      }}
                      className={`flex-1 rounded-lg px-1 py-1.5 text-xs ${rank ? 'bg-gold font-bold text-night' : 'bg-white/8 text-white/60'}`}
                    >
                      <option value="">Rang final…</option>
                      {[1, 2, 3, 4, 5].map((r) => (
                        <option key={r} value={r}>
                          {RANK_LABELS[r]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-red-900 p-3">
          <h3 className="text-sm font-bold text-red-400">Zone dangereuse</h3>
          <p className="mt-1 text-xs text-white/50">Efface toutes les notes, commentaires, photos, pronos et la shortlist.</p>
          <button
            onClick={() => {
              if (prompt('Tape RESET pour tout effacer') === 'RESET') resetAll()
            }}
            className="mt-2 rounded-xl bg-red-900 px-3 py-2 text-sm"
          >
            🧨 Remettre la soirée à zéro
          </button>
        </section>
      </div>
    </div>
  )
}
