'use client'

import { useState } from 'react'
import { api } from '@/lib/movies'
import { lately, monthNow, titleOf } from '@/lib/title'
import { useData } from '@/lib/useData'

// The top of the pass: who they are this month. The letters drop in like a theater sign, and tapping plays it again.
export default function MonthTitle({ person, reviews, own }) {
  const recent = lately(reviews)
  const ids = [...new Set(recent.map(r => r.tmdb_id))].sort((a, b) => a - b).join(',')
  const films = useData(`kinds-${ids}`, () => (ids ? api('kinds', { ids }) : Promise.resolve({})), true)
  const [turn, setTurn] = useState(0)
  const title = films.loading ? null : titleOf(recent, films.data ?? {}, person.username)
  const first = (person.full_name || person.username).split(' ')[0]
  const words = title?.name.split(' ') ?? []
  const starts = words.map((_, w) => words.slice(0, w).join('').length)
  return (
    <button type="button" className="pass-t" title={title ? 'Play it again' : undefined} onClick={() => setTurn(t => t + 1)}>
      {title && <>
        <span>{monthNow()}. {own ? 'This month you star as' : `${first} stars as`}</span>
        <b key={turn} aria-label={title.name}>{words.map((w, n) => <span key={n} aria-hidden="true">{[...w].map((c, i) => <i key={i} style={{ '--n': starts[n] + i }}>{c}</i>)}</span>)}</b>
        <span className="why">{title.why ?? (own ? `Rate ${title.need} more ${title.need === 1 ? 'movie' : 'movies'} to earn a real one.` : 'Just getting started.')}</span>
      </>}
    </button>
  )
}
