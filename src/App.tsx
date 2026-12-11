import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { StoreProvider, useStore } from './lib/store'
import { isConfigured } from './lib/supabase'
import { GAME, show } from './lib/config'
import { userColor } from './lib/helpers'
import { Catalogue } from './components/Catalogue'
import { CandidateSheet } from './components/CandidateSheet'
import { Leaderboard } from './components/Leaderboard'
import { Game } from './components/Game'
import { LiveBanner } from './components/LiveBanner'
import { PseudoModal } from './components/PseudoModal'
import { AdminLogin, AdminPanel } from './components/AdminPanel'
import { Ceremony, type CeremonyKind } from './components/Ceremony'
import { RulesModal } from './components/RulesModal'

const PSEUDO_KEY = 'missfrance.pseudo'

type Tab = 'miss' | 'game' | 'ranking'

export default function App() {
  const [pseudo, setPseudo] = useState(() => localStorage.getItem(PSEUDO_KEY) ?? '')

  if (!isConfigured) return <SetupScreen />

  return (
    <StoreProvider user={pseudo}>
      <Shell pseudo={pseudo} setPseudo={(p) => {
        localStorage.setItem(PSEUDO_KEY, p)
        setPseudo(p)
      }} />
    </StoreProvider>
  )
}

function Shell({ pseudo, setPseudo }: { pseudo: string; setPseudo: (p: string) => void }) {
  const store = useStore()
  const { live, loaded, connected, toast, adminPin } = store
  const [tab, setTab] = useState<Tab>('miss')
  const [openId, setOpenId] = useState<string | null>(null)
  const [editPseudo, setEditPseudo] = useState(false)
  const [showAdmin, setShowAdmin] = useState(false)
  const [ceremony, setCeremony] = useState<CeremonyKind | null>(null)
  const [showRules, setShowRules] = useState(false)
  const headerRef = useRef<HTMLElement>(null)

  // Hauteur du header => variable CSS pour les barres "sticky"
  useLayoutEffect(() => {
    const el = headerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Accès admin caché : 5 taps rapides sur la couronne, ou #admin dans l'URL
  const taps = useRef<number[]>([])
  const onCrownTap = () => {
    const now = Date.now()
    taps.current = [...taps.current.filter((t) => now - t < 2000), now]
    if (taps.current.length >= 5) {
      taps.current = []
      setShowAdmin(true)
    }
  }
  useEffect(() => {
    if (location.hash === '#admin') setShowAdmin(true)
  }, [])

  // Ouverture auto de la fiche quand l'admin change la Miss à l'écran
  // Cérémonie : s'ouvre chez tout le monde à chaque Miss déclarée retenue par la régie
  const { statuses } = store
  const counts = {
    top12: [...statuses.values()].filter((s) => s.stage > 0).length,
    top5: [...statuses.values()].filter((s) => s.stage === 5).length,
    final: [...statuses.values()].filter((s) => s.final_rank).length,
  }
  const prevCounts = useRef<typeof counts | null>(null)
  useEffect(() => {
    if (!loaded) return
    const prev = prevCounts.current
    prevCounts.current = counts
    if (!prev || showAdmin) return
    const kind: CeremonyKind | null =
      counts.final > prev.final ? 'final' : counts.top5 > prev.top5 ? 'top5' : counts.top12 > prev.top12 ? 'top12' : null
    if (kind) {
      setOpenId(null)
      setCeremony(kind)
      navigator.vibrate?.([40, 40, 80])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, counts.top12, counts.top5, counts.final])


  // Direct : on affiche seulement le bandeau (petite vibration au changement de Miss)
  const prevLive = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    if (!loaded) return
    const cur = live.active_candidate_id
    const prev = prevLive.current
    prevLive.current = cur
    if (prev !== undefined && cur && cur !== prev) navigator.vibrate?.(60)
  }, [live.active_candidate_id, loaded])

  const open = useCallback((id: string) => setOpenId(id), [])
  const close = useCallback(() => setOpenId(null), [])
  const game = GAME[(live.game_stage ?? 1) as 1]

  return (
    <div className="mx-auto min-h-dvh max-w-3xl pb-24">
      <header ref={headerRef} className="safe-top sticky top-0 z-30 bg-night/85 backdrop-blur-md">
        <div className="flex items-center gap-2 px-3 py-2.5">
          <button onClick={onCrownTap} className="select-none text-2xl" aria-label="Logo">
            👑
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-lg font-extrabold leading-tight text-gold-grad">{show.edition}</h1>
            <div className="flex items-center gap-1.5 text-[11px] text-white/50">
              <span className={`inline-block h-1.5 w-1.5 rounded-full ${connected ? 'bg-green-400' : 'bg-red-500 animate-pulse'}`} />
              {connected ? `${game.emoji} ${game.label}` : 'Connexion…'}
            </div>
          </div>
          <button onClick={() => setShowRules(true)} className="rounded-full bg-gold/15 px-2.5 py-1 text-xs font-bold text-gold-2 ring-1 ring-gold/40">
            📜 Règles
          </button>
          {adminPin && (
            <button onClick={() => setShowAdmin(true)} className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold">
              🎬 Régie
            </button>
          )}
          <button
            onClick={() => setEditPseudo(true)}
            className="flex max-w-[40%] items-center gap-1.5 rounded-full bg-white/8 py-1 pl-1 pr-3 text-sm"
          >
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-night"
              style={{ background: userColor(pseudo || '?') }}
            >
              {(pseudo || '?')[0].toUpperCase()}
            </span>
            <span className="truncate">{pseudo || '…'}</span>
          </button>
        </div>
        <LiveBanner onOpen={open} />
      </header>

      <main>
        {!loaded && connected === false && (
          <p className="py-2 text-center text-xs text-white/40">Connexion à la soirée…</p>
        )}
        {tab === 'miss' && <Catalogue onOpen={open} />}
        {tab === 'ranking' && <Leaderboard onOpen={open} />}
        {tab === 'game' && <Game onOpen={open} onCeremony={setCeremony} />}
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-night/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl">
          {(
            [
              ['miss', '👸', 'Candidates'],
              ['game', '🎯', 'Jeu'],
              ['ranking', '🏆', 'Podium'],
            ] as const
          ).map(([id, icon, label]) => (
            <button
              key={id}
              onClick={() => {
                setTab(id)
                window.scrollTo({ top: 0 })
              }}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${tab === id ? 'text-gold' : 'text-white/50'}`}
            >
              <span className={`text-xl ${tab === id ? '' : 'grayscale'}`}>{icon}</span>
              {label}
            </button>
          ))}
        </div>
      </nav>

      {openId && <CandidateSheet id={openId} onClose={close} onNavigate={open} />}

      {(!pseudo || editPseudo) && (
        <PseudoModal
          initial={pseudo}
          onClose={pseudo ? () => setEditPseudo(false) : undefined}
          onSave={async (p) => {
            const old = pseudo
            setPseudo(p)
            setEditPseudo(false)
            if (old && old !== p) await store.renameUser(old, p)
          }}
        />
      )}


      {ceremony && !showAdmin && <Ceremony kind={ceremony} onClose={() => setCeremony(null)} />}
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      {showAdmin && !adminPin && <AdminLogin onClose={() => setShowAdmin(false)} />}
      {showAdmin && adminPin && <AdminPanel onClose={() => setShowAdmin(false)} />}

      {toast && (
        <div className="fixed inset-x-0 bottom-24 z-[70] mx-auto w-fit max-w-[90%] rounded-full bg-white px-4 py-2 text-sm font-semibold text-night shadow-xl animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  )
}

function SetupScreen() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center p-6 text-center">
      <div className="text-6xl">👑</div>
      <h1 className="mt-3 font-display text-2xl font-extrabold text-gold-grad">Configuration requise</h1>
      <p className="mt-3 text-white/70">
        Renseigne <code className="text-gold-2">VITE_SUPABASE_URL</code> et <code className="text-gold-2">VITE_SUPABASE_ANON_KEY</code> dans
        le fichier <code>.env.local</code> (ou dans les variables d'environnement de Vercel / Netlify), puis relance l'application.
      </p>
      <p className="mt-3 text-sm text-white/50">Voir le README pour le pas-à-pas.</p>
    </div>
  )
}
