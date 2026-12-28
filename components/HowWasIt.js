'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { justSeen, saveReview } from '@/lib/db'
import { fromRow } from '@/lib/movies'
import { useData } from '@/lib/useData'
import { Poster, Problem } from './ui'

// After an outing, asks everyone who went what they thought. One tap saves a rating.
export default function HowWasIt() {
  const { user, ready } = useAuth()
  const seen = useData(user ? `seen-${user.id}` : null, () => justSeen(user))
  const [rated, setRated] = useState(null)
  const [error, setError] = useState('')
  const o = seen.data?.[0]
  if (!o) return null
  const movie = fromRow(o)
  const names = o.outing_attendees.filter(a => a.user_id !== user.id).map(a => a.profiles?.full_name || a.profiles?.username)
  const day = new Date(o.outing_date).toLocaleDateString([], { weekday: 'long' })
  const crew = names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} others` : new Intl.ListFormat('en').format(names)

  async function rate(n) {
    try { setError(''); setRated(await saveReview({ user, movie, mine: rated, changes: { rating: n }, ready })) } catch (e) { setError(e.message) }
  }
  return (
    <section className="how g">
      <Poster movie={movie} />
      <div>
        <h2>How was {movie.title}?</h2>
        <p className="sub">You planned it for {day}{names.length > 0 && ` with ${crew}`}.</p>
        <div className="rate">{[1, 2, 3, 4, 5].map(i => <button key={i} className={i <= (rated?.rating ?? 0) ? 'on' : ''} aria-label={`${i} ${i === 1 ? 'star' : 'stars'}`} onClick={() => rate(i)}>★</button>)}</div>
        <p role="status">{rated && <>Saved. <Link className="lnk" href={`/movie/${movie.id}`}>{names.length ? 'Say more and see what they thought' : 'Say more about it'}</Link></>}</p>
        <Problem>{error}</Problem>
      </div>
    </section>
  )
}
