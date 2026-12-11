import { useEffect, useRef, useState } from 'react'
import { FINAL_SIZE, MAX_TOTAL, RULES_MUSIC, RUNNER_UP_POINTS, SEMI_SIZE, WIN_POINTS } from '../lib/config'

export function RulesModal({ onClose }: { onClose: () => void }) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [useYoutube, setUseYoutube] = useState(false)
  const [playing, setPlaying] = useState(false)

  // Lance la musique à l'ouverture (le clic sur « Règles » autorise la lecture du son)
  useEffect(() => {
    const a = new Audio(import.meta.env.BASE_URL + RULES_MUSIC.mp3)
    audio.current = a
    a.volume = 0.8
    a.addEventListener('playing', () => setPlaying(true))
    a.addEventListener('pause', () => setPlaying(false))
    a.addEventListener('error', () => setUseYoutube(true))
    a.play().catch(() => setUseYoutube(true))
    return () => {
      a.pause()
      a.src = ''
    }
  }, [])

  const toggle = () => {
    const a = audio.current
    if (!a) return
    if (a.paused) a.play()
    else a.pause()
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 backdrop-blur-sm animate-fade-in sm:items-center" onClick={onClose}>
      <div
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-gold/30 bg-night-2 p-5 shadow-2xl animate-slide-up sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="text-4xl">👑</div>
            <h2 className="font-display text-3xl font-extrabold text-gold-grad">Les règles</h2>
          </div>
          <div className="flex gap-2">
            {!useYoutube && (
              <button onClick={toggle} className="h-10 w-10 rounded-full bg-gold text-lg text-night" aria-label="Musique">
                {playing ? '❚❚' : '♫'}
              </button>
            )}
            <button onClick={onClose} className="h-10 w-10 rounded-full bg-white/10 text-lg" aria-label="Fermer">
              ✕
            </button>
          </div>
        </div>

        {useYoutube && (
          <div className="mt-3 overflow-hidden rounded-2xl">
            <iframe
              className="aspect-video w-full"
              src={`https://www.youtube-nocookie.com/embed/${RULES_MUSIC.youtubeId}?autoplay=1&rel=0`}
              title="Générique Miss France"
              allow="autoplay; encrypted-media"
            />
          </div>
        )}

        <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-white/85">
          <p>
            Le but : <b>deviner qui va passer chaque étape</b> en notant les Miss. Celui ou celle qui a le plus de points à la fin gagne la
            soirée 🏆 (max {MAX_TOTAL} pts).
          </p>

          <Rule n={1} title={`Le Top ${SEMI_SIZE}`} pts="120 pts">
            Pendant les passages, note les Miss de <b>0 à 10</b>. Tu as <b>120 points au total</b> à répartir. Ton score = la somme de tes
            notes sur les <b>{SEMI_SIZE} Miss retenues</b>. Mettre 10 aux 12 bonnes = 120 pts.
          </Rule>

          <Rule n={2} title={`Le Top ${FINAL_SIZE}`} pts="50 pts">
            Rebelote sur les {SEMI_SIZE} demi-finalistes, avec <b>50 points</b>. Ton score = la somme de tes notes sur les{' '}
            <b>{FINAL_SIZE} Miss retenues</b>.
          </Rule>

          <Rule n={3} title="La finale" pts={`${WIN_POINTS + RUNNER_UP_POINTS} pts`}>
            Choisis ta <b>Miss France</b> (+{WIN_POINTS} pts si c'est elle) et ta <b>1re dauphine</b> (+{RUNNER_UP_POINTS} pts).
          </Rule>

          <ul className="space-y-1.5 rounded-2xl bg-white/5 p-3 text-sm text-white/70">
            <li>🔒 Quand la régie passe à la phase suivante, les notes sont verrouillées.</li>
            <li>🤫 Les notes des autres restent secrètes jusqu'au verrouillage.</li>
            <li>✨ Les Miss retenues s'affichent une à une, avec tes points gagnés, puis le classement.</li>
            <li>📸 Prends l'écran en photo depuis la fiche d'une Miss pour la partager à tout le monde.</li>
          </ul>
        </div>

        <button onClick={onClose} className="mt-5 w-full rounded-2xl bg-gold py-3 text-lg font-bold text-night">
          Que la meilleure gagne ✨
        </button>
      </div>
    </div>
  )
}

function Rule({ n, title, pts, children }: { n: number; title: string; pts: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/10 p-3">
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-lg font-extrabold">
          <span className="text-gold-2">Phase {n}</span> · {title}
        </h3>
        <span className="text-xs font-bold text-gold-2">{pts}</span>
      </div>
      <p className="mt-1 text-sm">{children}</p>
    </div>
  )
}
