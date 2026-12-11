import { GAME, MAX_NOTE } from '../lib/config'
import { useStore } from '../lib/store'

function useNote(candidateId: string, stage: 1 | 2) {
  const { myBets, setBet, live } = useStore()
  const mine = myBets(stage)
  const value = mine.get(candidateId) ?? 0
  const used = [...mine.values()].reduce((a, b) => a + b, 0)
  const left = GAME[stage].budget - used
  const locked = (live.game_stage ?? 1) !== stage
  // note max atteignable : plafond 10 et budget restant
  const maxReachable = Math.min(MAX_NOTE, value + left)
  return { value, left, locked, maxReachable, set: (v: number) => setBet(candidateId, stage, v) }
}

/** Grille 0 → 10 (fiche candidate). */
export function NotePicker({ candidateId, stage }: { candidateId: string; stage: 1 | 2 }) {
  const { value, locked, maxReachable, set } = useNote(candidateId, stage)
  return (
    <div className="grid grid-cols-6 gap-1.5">
      {Array.from({ length: MAX_NOTE + 1 }, (_, n) => {
        const active = value === n
        const disabled = locked || n > maxReachable
        return (
          <button
            key={n}
            disabled={disabled}
            onClick={() => set(n)}
            className={`h-11 rounded-xl text-lg font-black transition active:scale-90 disabled:opacity-20 ${
              active ? 'animate-pop bg-gold text-night shadow-lg shadow-gold/30' : n > 0 && n <= value ? 'bg-gold/25 text-gold-2' : 'bg-white/10'
            } ${n === 0 ? 'text-white/50' : ''}`}
          >
            {n}
          </button>
        )
      })}
    </div>
  )
}

/** − note + compact (liste de l'onglet Jeu). */
export function BetStepper({ candidateId, stage }: { candidateId: string; stage: 1 | 2 }) {
  const { value, locked, maxReachable, set } = useNote(candidateId, stage)
  const btn = 'h-9 w-9 rounded-xl text-base font-black transition active:scale-90 disabled:opacity-25'
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button disabled={locked || value === 0} onClick={() => set(value - 1)} className={`${btn} bg-white/10`}>
        −
      </button>
      <div className={`w-10 text-center font-display text-lg font-extrabold ${value ? 'text-gold-2' : 'text-white/25'}`}>
        {value}
        <span className="text-[10px] font-normal text-white/40">/10</span>
      </div>
      <button disabled={locked || value >= maxReachable} onClick={() => set(value + 1)} className={`${btn} bg-gold text-night`}>
        +
      </button>
    </div>
  )
}
