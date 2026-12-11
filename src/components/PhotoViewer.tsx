import { useEffect, useRef, useState } from 'react'

export type Slide = {
  src: string
  label: string
  /** id de la photo joueur (permet la suppression par l'admin) */
  photoId?: string
}

/** Visionneuse plein écran : tap gauche/droite ou glisser ← → pour naviguer, glisser ↓ pour fermer. */
export function PhotoViewer({
  slides,
  start,
  title,
  onClose,
  onDelete,
}: {
  slides: Slide[]
  start: number
  title: string
  onClose: () => void
  onDelete?: (photoId: string) => void
}) {
  const [i, setI] = useState(Math.min(start, slides.length - 1))
  const [drag, setDrag] = useState({ x: 0, y: 0 })
  const g = useRef<{ x: number; y: number; axis: 'x' | 'y' | null } | null>(null)
  const thumbs = useRef<HTMLDivElement>(null)
  const lastTouch = useRef(0)
  const n = slides.length
  const go = (d: number) => setI((v) => (v + d + n) % n)

  useEffect(() => {
    if (i >= n) setI(Math.max(0, n - 1))
  }, [n, i])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, onClose])

  // garde la miniature active visible
  useEffect(() => {
    thumbs.current?.children[i]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [i])

  const cur = slides[i]
  if (!cur) return null

  return (
    <div
      className="fixed inset-0 z-[65] flex flex-col bg-black animate-fade-in"
      style={{ touchAction: 'none', backgroundColor: `rgba(0,0,0,${1 - Math.min(drag.y / 400, 0.6)})` }}
      onTouchStart={(e) => {
        const t = e.touches[0]
        g.current = { x: t.clientX, y: t.clientY, axis: null }
      }}
      onTouchMove={(e) => {
        const s = g.current
        if (!s) return
        const dx = e.touches[0].clientX - s.x
        const dy = e.touches[0].clientY - s.y
        if (!s.axis && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
        if (s.axis === 'x') setDrag({ x: dx, y: 0 })
        if (s.axis === 'y' && dy > 0) setDrag({ x: 0, y: dy })
      }}
      onTouchEnd={(e) => {
        const s = g.current
        g.current = null
        setDrag({ x: 0, y: 0 })
        lastTouch.current = Date.now()
        if (!s) return
        const t = e.changedTouches[0]
        const dx = t.clientX - s.x
        const dy = t.clientY - s.y
        if (s.axis === 'x' && Math.abs(dx) > 60) go(dx < 0 ? 1 : -1)
        else if (s.axis === 'y' && dy > 100) onClose()
        else if (!s.axis && (e.target as HTMLElement).dataset.zone) {
          // simple toucher : moitié gauche = précédente, moitié droite = suivante
          go(t.clientX < window.innerWidth / 2 ? -1 : 1)
        }
      }}
    >
      {/* en-tête */}
      <div className="safe-top flex items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-lg font-extrabold uppercase text-gold-2">{title}</div>
          <div className="truncate text-xs text-white/60">{cur.label}</div>
        </div>
        <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold">
          {i + 1} / {n}
        </span>
        {onDelete && cur.photoId && (
          <button
            onClick={() => confirm('Supprimer cette photo ?') && onDelete(cur.photoId!)}
            className="shrink-0 rounded-full bg-red-600/80 px-2.5 py-1 text-xs"
          >
            🗑
          </button>
        )}
        <button onClick={onClose} className="h-10 w-10 shrink-0 rounded-full bg-white/15 text-lg" aria-label="Fermer">
          ✕
        </button>
      </div>

      {/* image */}
      <div
        data-zone="1"
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"
        onClick={(e) => {
          // clic souris (ordinateur) : même logique que le toucher
          if (Date.now() - lastTouch.current < 800) return // déjà géré par le toucher
          go(e.clientX < window.innerWidth / 2 ? -1 : 1)
        }}
      >
        <img
          key={cur.src}
          src={cur.src}
          alt={cur.label}
          data-zone="1"
          draggable={false}
          className="max-h-full max-w-full select-none object-contain animate-fade-in"
          style={{
            transform: `translate(${drag.x}px, ${drag.y}px) scale(${1 - Math.min(drag.y / 1500, 0.15)})`,
            transition: drag.x || drag.y ? 'none' : 'transform .2s ease-out',
          }}
        />
        {n > 1 && (
          <>
            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-3xl text-white/40">‹</span>
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-3xl text-white/40">›</span>
          </>
        )}
        {/* préchargement des voisines */}
        {n > 1 && (
          <div className="hidden">
            <img src={slides[(i + 1) % n].src} alt="" />
            <img src={slides[(i - 1 + n) % n].src} alt="" />
          </div>
        )}
      </div>

      {/* miniatures */}
      {n > 1 && (
        <div ref={thumbs} className="no-scrollbar safe-bottom flex gap-1.5 overflow-x-auto px-3 py-3">
          {slides.map((s, k) => (
            <button
              key={s.src}
              onClick={() => setI(k)}
              className={`h-16 w-12 shrink-0 overflow-hidden rounded-lg ring-2 transition ${k === i ? 'ring-gold' : 'opacity-50 ring-transparent'}`}
            >
              <img src={s.src} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
