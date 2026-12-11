import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { StoreProvider, useStore } from './lib/store'
import { isConfigured } from './lib/supabase'
import { phaseById, show } from './lib/config'
import { userColor } from './lib/helpers'
import { Catalogue } from './components/Catalogue'
import { CandidateSheet } from './components/CandidateSheet'
import { Leaderboard } from './components/Leaderboard'
import { Pronos } from './components/Pronos'
import { LiveBanner } from './components/LiveBanner'
import { PseudoModal } from './components/PseudoModal'
import { AdminLogin, AdminPanel } from './components/AdminPanel'

const PSEUDO_KEY = 'missfrance.pseudo'
const AUTO_OPEN_KEY = 'missfrance.autoOpen'

type Tab = 'miss' | 'ranking' | 'pronos'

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
  const [autoOpen, setAutoOpen] = useState(() => localStorage.getItem(AUTO_OPEN_KEY) !== '0')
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
  const prevLive = useRef<string | null | undefined>(undefined)
  const openIdRef = useRef(openId)
  openIdRef.current = openId
  useEffect(() => {
    if (!loaded) return
    const cur = live.active_candidate_id
    const prev = prevLive.current
    prevLive.current = cur
    if (prev === undefined || !cur || cur === prev) return
    navigator.vibrate?.(60)
    if (autoOpen && !showAdmin && (openIdRef.current === null || openIdRef.current === prev)) setOpenId(cur)
  }, [live.active_candidate_id, loaded, autoOpen, showAdmin])

  const open = useCallback((id: string) => setOpenId(id), [])
  const close = useCallback(() => setOpenId(null), [])
  const phase = phaseById.get(live.phase)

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
              {connected ? (phase ? `${phase.emoji} ${phase.label}` : 'En ligne') : 'Connexion…'}
            </div>
          </div>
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
        {tab === 'pronos' && <Pronos onOpen={open} />}
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-night/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl">
          {(
            [
              ['miss', '👸', 'Candidates'],
              ['ranking', '🏆', 'Classement'],
              ['pronos', '🔮', 'Pronos'],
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

      {editPseudo && pseudo && (
        <label className="fixed inset-x-0 bottom-6 z-[60] mx-auto flex w-fit items-center gap-2 rounded-full bg-night-2 px-4 py-2 text-sm">
          <input
            type="checkbox"
            checked={autoOpen}
            onChange={(e) => {
              setAutoOpen(e.target.checked)
              localStorage.setItem(AUTO_OPEN_KEY, e.target.checked ? '1' : '0')
            }}
          />
          Ouvrir auto. la Miss en direct
        </label>
      )}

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
