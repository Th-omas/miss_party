import { useState } from 'react'

export function PseudoModal({ initial, onSave, onClose }: { initial: string; onSave: (name: string) => void; onClose?: () => void }) {
  const [name, setName] = useState(initial)
  const clean = name.trim().slice(0, 30)
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center animate-fade-in">
      <form
        className="w-full max-w-sm rounded-3xl border border-gold/30 bg-night-2 p-6 shadow-2xl animate-slide-up"
        onSubmit={(e) => {
          e.preventDefault()
          if (clean) onSave(clean)
        }}
      >
        <div className="text-center text-5xl">👑</div>
        <h2 className="mt-2 text-center font-display text-2xl font-extrabold text-gold-grad">
          {initial ? 'Changer de pseudo' : 'Bienvenue à la soirée !'}
        </h2>
        <p className="mt-1 text-center text-sm text-white/60">Choisis un pseudo pour voter et commenter avec le groupe.</p>
        <input
          autoFocus
          value={name}
          maxLength={30}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ton pseudo"
          className="mt-5 w-full rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-lg outline-none focus:border-gold"
        />
        <button
          disabled={!clean}
          className="mt-4 w-full rounded-2xl bg-gold py-3 text-lg font-bold text-night disabled:opacity-40"
        >
          C'est parti ✨
        </button>
        {onClose && (
          <button type="button" onClick={onClose} className="mt-2 w-full py-2 text-sm text-white/50">
            Annuler
          </button>
        )}
      </form>
    </div>
  )
}
