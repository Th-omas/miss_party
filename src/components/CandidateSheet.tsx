import { useEffect, useMemo, useRef, useState } from 'react'
import { candidateById, candidates, GAME, PHASES, phaseLabel, phaseById, RUNNER_UP_POINTS, WIN_POINTS } from '../lib/config'
import { useStore } from '../lib/store'
import { statusLabel, timeAgo, userColor } from '../lib/helpers'
import { photoUrl } from '../lib/supabase'
import { CandidatePhoto } from './CandidatePhoto'
import { NotePicker } from './BetStepper'
import { isEligible } from '../lib/game'

export function CandidateSheet({ id, onClose, onNavigate }: { id: string; onClose: () => void; onNavigate: (id: string) => void }) {
  const store = useStore()
  const { user, comments, photos, statuses, live, adminPin } = store
  const c = candidateById.get(id)!
  const status = statusLabel(statuses.get(id))
  const isLive = live.active_candidate_id === id

  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadPhase, setUploadPhase] = useState(live.phase === 'avant' ? 'costumes' : live.phase)
  const fileRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  // Gestes : glisser ↓ pour fermer, ← → pour changer de Miss
  const gesture = useRef<{ x: number; y: number; top: number; axis: 'x' | 'y' | null } | null>(null)
  const justSwiped = useRef(false)
  const [drag, setDrag] = useState({ x: 0, y: 0 })
  const [slide, setSlide] = useState(0)
  const commentsEnd = useRef<HTMLDivElement>(null)

  const idx = candidates.findIndex((x) => x.id === id)
  const prev = candidates[(idx - 1 + candidates.length) % candidates.length]
  const next = candidates[(idx + 1) % candidates.length]

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
    setDraft('')
    setSlide(0)
  }, [id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (e.key === 'Escape') onClose()
      else if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      else if (e.key === 'ArrowRight') onNavigate(next.id)
      else if (e.key === 'ArrowLeft') onNavigate(prev.id)
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose, onNavigate, next.id, prev.id])

  const thread = useMemo(() => comments.filter((x) => x.candidate_id === id), [comments, id])
  const gallery = useMemo(
    () =>
      photos
        .filter((p) => p.candidate_id === id)
        .sort((a, b) => {
          const pa = PHASES.findIndex((x) => x.id === a.phase)
          const pb = PHASES.findIndex((x) => x.id === b.phase)
          return pb - pa || b.created_at.localeCompare(a.created_at)
        }),
    [photos, id],
  )

  // Défile vers le bas uniquement quand un nouveau commentaire arrive (pas à l'ouverture)
  const prevThread = useRef({ id, n: thread.length })
  useEffect(() => {
    if (prevThread.current.id === id && thread.length > prevThread.current.n) {
      commentsEnd.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
    prevThread.current = { id, n: thread.length }
  }, [thread.length, id])

  const onTouchStart = (e: React.TouchEvent) => {
    justSwiped.current = false
    if ((e.target as HTMLElement).closest('input, select, textarea')) return (gesture.current = null)
    const t = e.touches[0]
    gesture.current = { x: t.clientX, y: t.clientY, top: scrollRef.current?.scrollTop ?? 0, axis: null }
  }
  const onTouchMove = (e: React.TouchEvent) => {
    const g = gesture.current
    if (!g) return
    const dx = e.touches[0].clientX - g.x
    const dy = e.touches[0].clientY - g.y
    if (!g.axis && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    if (g.axis === 'y' && g.top <= 0 && dy > 0) setDrag({ x: 0, y: dy })
    else if (g.axis === 'x') setDrag({ x: dx * 0.4, y: 0 })
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    const g = gesture.current
    gesture.current = null
    setDrag({ x: 0, y: 0 })
    if (!g || !g.axis) return
    justSwiped.current = true
    const dx = e.changedTouches[0].clientX - g.x
    const dy = e.changedTouches[0].clientY - g.y
    if (g.axis === 'y' && g.top <= 0 && dy > 110) onClose()
    else if (g.axis === 'x' && Math.abs(dx) > 70) onNavigate(dx < 0 ? next.id : prev.id)
  }

  // Diaporama : portrait officiel puis photos des joueurs (toucher la photo pour passer à la suivante)
  const slides = [null, ...gallery]
  const current = slides[Math.min(slide, slides.length - 1)]
  const nextSlide = () => {
    if (justSwiped.current) return (justSwiped.current = false)
    if (slides.length > 1) setSlide((i) => (i + 1) % slides.length)
  }

  const send = async () => {
    if (!draft.trim() || sending) return
    setSending(true)
    if (await store.addComment(id, draft)) setDraft('')
    setSending(false)
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    setUploading(true)
    await store.uploadPhoto(id, f, uploadPhase)
    setUploading(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="relative mx-auto mt-auto flex h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-night-2 shadow-2xl animate-slide-up sm:my-auto sm:h-[90dvh] sm:rounded-3xl"
        style={{
          transform: drag.x || drag.y ? `translate(${drag.x}px, ${drag.y}px)` : undefined,
          transition: drag.x || drag.y ? 'none' : 'transform .2s ease-out',
          touchAction: 'pan-y', // le navigateur ne gère que le défilement vertical, les glissements horizontaux sont pour nous
        }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => {
          gesture.current = null
          setDrag({ x: 0, y: 0 })
        }}
      >
        {/* barre du haut */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3">
          <div className="w-9" />
          <div className="h-1.5 w-12 rounded-full bg-white/40" />
          <button onClick={onClose} className="pointer-events-auto h-9 w-9 rounded-full bg-black/50 text-sm backdrop-blur" aria-label="Fermer">
            ✕
          </button>
        </div>

        {/* navigation : flèches centrées sur les côtés */}
        <button
          onClick={() => onNavigate(prev.id)}
          aria-label="Précédente"
          className="absolute left-0 top-1/2 z-10 flex h-16 w-7 -translate-y-1/2 items-center justify-center rounded-r-2xl bg-black/45 text-lg text-white/90 backdrop-blur active:bg-black/70"
        >
          ‹
        </button>
        <button
          onClick={() => onNavigate(next.id)}
          aria-label="Suivante"
          className="absolute right-0 top-1/2 z-10 flex h-16 w-7 -translate-y-1/2 items-center justify-center rounded-l-2xl bg-black/45 text-lg text-white/90 backdrop-blur active:bg-black/70"
        >
          ›
        </button>

        <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain">
          {/* photo : toucher pour faire défiler portrait officiel + photos des joueurs */}
          <div className="relative cursor-pointer select-none bg-black" onClick={nextSlide}>
            {current === null ? (
              <CandidatePhoto candidate={c} className="aspect-[4/5] max-h-[50dvh] w-full" />
            ) : (
              <img key={current.id} src={photoUrl(current.path)} alt="" className="aspect-[4/5] max-h-[50dvh] w-full object-contain animate-fade-in" />
            )}
            <span className="absolute bottom-3 left-3 max-w-[70%] truncate rounded-full bg-black/60 px-2 py-0.5 text-[11px] backdrop-blur">
              {current === null ? 'Portrait officiel' : `${phaseById.get(current.phase)?.emoji ?? ''} ${phaseLabel(current.phase)} · par ${current.user_name}`}
            </span>
            {slides.length > 1 && (
              <>
                <div className="absolute inset-x-0 top-12 flex justify-center gap-1">
                  {slides.map((_, i) => (
                    <span key={i} className={`h-1.5 rounded-full transition-all ${i === slide ? 'w-5 bg-white' : 'w-1.5 bg-white/50'}`} />
                  ))}
                </div>
                <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] backdrop-blur">
                  👆 {slide + 1}/{slides.length}
                </span>
              </>
            )}
            {adminPin && current !== null && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  if (confirm('Supprimer cette photo ?')) {
                    store.deletePhoto(current.id)
                    setSlide(0)
                  }
                }}
                className="absolute right-3 top-12 rounded-full bg-red-600/80 px-2 py-0.5 text-[11px]"
              >
                🗑 Suppr.
              </button>
            )}
          </div>
          {slides.length > 1 && slide === 0 && (
            <p className="mt-1 text-center text-[11px] text-white/40">👆 Touche la photo pour voir les {gallery.length} photo(s) des joueurs</p>
          )}

          <div className="space-y-6 px-8 py-4">
            {/* identité */}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {isLive && <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-black">● EN DIRECT</span>}
                {status && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${status.cls}`}>{status.text}</span>}
              </div>
              <div className="mt-1 text-xs font-bold uppercase tracking-[.3em] text-white/50">Miss</div>
              <h2 className="font-display text-4xl font-extrabold uppercase leading-none text-gold-grad">{c.region}</h2>
              <div className="mt-1.5 text-xl font-semibold">{c.name}</div>
              <div className="mt-2 flex flex-wrap gap-2 text-sm">
                {c.age && <span className="rounded-full bg-white/8 px-3 py-1">🎂 {c.age} ans</span>}
                {c.height && <span className="rounded-full bg-white/8 px-3 py-1">📏 {c.height}</span>}
              </div>
              {c.bio && <p className="mt-3 text-[15px] leading-relaxed text-white/80">{c.bio}</p>}
            </div>

            <BetSection candidateId={id} />

            <GroupBets candidateId={id} />

            {/* ajout photo */}
            <section className="rounded-2xl bg-white/5 p-3">
              <div className="flex items-center gap-2">
                <select
                  value={uploadPhase}
                  onChange={(e) => setUploadPhase(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-night-2 px-2 py-2 text-sm"
                >
                  {PHASES.filter((p) => p.id !== 'avant').map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.emoji} {p.label}
                    </option>
                  ))}
                </select>
                <button
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="shrink-0 rounded-xl bg-rose px-3 py-2 text-sm font-bold disabled:opacity-50"
                >
                  {uploading ? 'Envoi…' : '📸 Ajouter une photo'}
                </button>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
              </div>
              <p className="mt-1.5 text-[11px] text-white/40">Prends l'écran en photo : elle s'affichera chez tout le monde pour cette phase.</p>
            </section>

            {/* commentaires */}
            <section>
              <h3 className="mb-2 font-bold">💬 Commentaires ({thread.length})</h3>
              <div className="space-y-2">
                {thread.length === 0 && <p className="text-sm text-white/40">Sois le premier à balancer ton avis 😏</p>}
                {thread.map((m) => (
                  <div key={m.id} className={`rounded-2xl px-3 py-2 ${m.user_name === user ? 'ml-8 bg-gold/15' : 'mr-8 bg-white/6'}`}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold" style={{ color: userColor(m.user_name) }}>
                        {m.user_name}
                      </span>
                      <span className="flex items-center gap-2 text-white/40">
                        {timeAgo(m.created_at)}
                        {adminPin && (
                          <button onClick={() => store.deleteComment(m.id)} className="text-red-400">
                            ✕
                          </button>
                        )}
                      </span>
                    </div>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px]">{m.content}</p>
                  </div>
                ))}
                <div ref={commentsEnd} />
              </div>
            </section>
          </div>
        </div>

        {/* saisie commentaire */}
        <form
          className="safe-bottom flex gap-2 border-t border-white/10 bg-night-2 p-3"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <input
            value={draft}
            maxLength={500}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Un avis sur ${c.name.split(' ')[0]} ?`}
            className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-4 py-2.5 outline-none focus:border-gold"
          />
          <button disabled={!draft.trim() || sending} className="rounded-full bg-gold px-4 font-bold text-night disabled:opacity-40">
            ➤
          </button>
        </form>
      </div>
    </div>
  )
}

/** Note / pronostic du joueur sur cette candidate, selon la phase de jeu en cours. */
function BetSection({ candidateId }: { candidateId: string }) {
  const { live, statuses, myBets, predictions, user, setFinalPick } = useStore()
  const stage = live.game_stage ?? 1
  if (stage >= 4 || !isEligible(stage, candidateId, statuses)) return null

  if (stage === 3) {
    const mine = predictions.find((p) => p.user_name === user)
    const isW = mine?.candidate_id === candidateId
    const isR = mine?.runner_up_id === candidateId
    return (
      <section className="rounded-2xl border border-gold/40 bg-gold/10 p-4">
        <h3 className="mb-3 font-bold">{GAME[3].emoji} Mon prono final</h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setFinalPick('winner', isW ? null : candidateId)}
            className={`rounded-xl py-3 text-sm font-bold ${isW ? 'bg-gold text-night' : 'bg-white/10'}`}
          >
            👑 Miss France
            <div className="text-[11px] font-normal opacity-70">+{WIN_POINTS} pts</div>
          </button>
          <button
            onClick={() => setFinalPick('runnerUp', isR ? null : candidateId)}
            className={`rounded-xl py-3 text-sm font-bold ${isR ? 'bg-slate-200 text-night' : 'bg-white/10'}`}
          >
            🥈 1re dauphine
            <div className="text-[11px] font-normal opacity-70">+{RUNNER_UP_POINTS} pts</div>
          </button>
        </div>
      </section>
    )
  }

  const s = stage as 1 | 2
  const used = [...myBets(s).values()].reduce((a, b) => a + b, 0)
  return (
    <section className="rounded-2xl border border-gold/40 bg-gold/10 p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="font-bold">
          {GAME[s].emoji} Ma note · {GAME[s].short}
        </h3>
        <span className="text-xs text-white/60">
          reste <b className="text-gold-2">{GAME[s].budget - used}</b> / {GAME[s].budget}
        </span>
      </div>
      <NotePicker candidateId={candidateId} stage={s} />
    </section>
  )
}

/** Notes du groupe sur cette candidate, pour chaque phase déjà verrouillée. */
function GroupBets({ candidateId }: { candidateId: string }) {
  const { live, groupBets, user } = useStore()
  const stage = live.game_stage ?? 1
  const stages = ([1, 2] as const).filter((s) => s < stage)
  if (stages.length === 0) {
    return <p className="text-center text-xs text-white/40">🤫 Les notes du groupe seront révélées à la fin de la phase</p>
  }
  return (
    <section className="space-y-3">
      {stages.map((s) => {
        const g = groupBets(s).get(candidateId)
        return (
          <div key={s}>
            <div className="flex items-baseline justify-between">
              <h3 className="font-bold">👯 Notes du groupe · {GAME[s].short}</h3>
              <span className="font-display text-2xl font-extrabold text-gold-grad">{g?.pts ?? 0} pts</span>
            </div>
            {g ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {g.players.map((p) => (
                  <span key={p.user} className={`rounded-full px-2.5 py-1 text-xs ${p.user === user ? 'bg-gold font-bold text-night' : 'bg-white/8'}`}>
                    <span style={{ color: p.user === user ? undefined : userColor(p.user) }}>{p.user}</span> · {p.pts}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-sm text-white/40">Personne ne l'a notée</p>
            )}
          </div>
        )
      })}
    </section>
  )
}
