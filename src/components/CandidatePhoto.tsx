import { useState } from 'react'
import type { Candidate } from '../lib/types'

export function CandidatePhoto({ candidate, src, className = '' }: { candidate: Candidate; src?: string | null; className?: string }) {
  const url = src === undefined ? candidate.photo : src
  const [failed, setFailed] = useState<string | null>(null)
  if (!url || failed === url) {
    const initials = candidate.name.split(/[\s-]+/).map((w) => w[0]).slice(0, 2).join('')
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-night-3 via-fuchsia-900 to-rose/60 ${className}`}>
        <div className="text-center">
          <div className="font-display text-3xl font-extrabold text-gold-2">{initials}</div>
          <div className="mt-1 text-[10px] uppercase tracking-widest text-white/60">{candidate.region}</div>
        </div>
      </div>
    )
  }
  return (
    <img
      src={url}
      alt={`${candidate.name}, Miss ${candidate.region}`}
      loading="lazy"
      onError={() => setFailed(url)}
      className={`object-cover object-top ${className}`}
    />
  )
}
