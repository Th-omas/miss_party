import { MAX_SCORE } from '../lib/config'

export function ScorePicker({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div>
      <div className="grid grid-cols-5 gap-2">
        {Array.from({ length: MAX_SCORE }, (_, i) => i + 1).map((n) => {
          const active = value === n
          const filled = value != null && n <= value
          return (
            <button
              key={n}
              onClick={() => onChange(active ? null : n)}
              className={`h-12 rounded-xl text-lg font-bold transition active:scale-95 ${
                active
                  ? 'animate-pop bg-gold text-night shadow-lg shadow-gold/30'
                  : filled
                    ? 'bg-gold/25 text-gold-2'
                    : 'bg-white/8 text-white/70'
              }`}
            >
              {n}
            </button>
          )
        })}
      </div>
      {value != null && (
        <p className="mt-2 text-center text-xs text-white/50">Re-tape ta note pour l'annuler</p>
      )}
    </div>
  )
}
