'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ticketFacts } from '@/lib/tickets'
import { shareTicket } from '@/lib/ticketImage'
import { Name } from '@/context/OnlineContext'
import { Avatar, Problem, Stars } from './ui'

// `person` is only passed on your own tickets, and adds the share button.
export default function Ticket({ review: r, person }) {
  const { day, month, year, how } = ticketFacts(r)
  const [error, setError] = useState('')
  return (
    <div>
      <div className="tk">
        <Link href={`/movie/${r.tmdb_id}`}>
          <span className="tk-m"><b>{r.movie_title}</b><span><Stars n={r.rating} /><small>{how}</small></span></span>
          <span className="tk-s">{month}<b>{day}</b>{year}</span>
        </Link>
        {person && <button className="sh" aria-label={`Share your ${r.movie_title} ticket`} title="Share" onClick={() => shareTicket(r, person).catch(() => setError('That didn’t work. Try again.'))}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v8h14v-8" /></svg>
        </button>}
      </div>
      <Problem>{error}</Problem>
    </div>
  )
}

// A ticket in the poster wall, when someone you follow rates a movie.
export const FriendTicket = ({ review: r }) => (
  <article className="tk-w">
    <Link className="who" href={`/profile/${r.profiles?.username}`}><Avatar person={r.profiles} /><div><Name person={r.profiles} /> saw this</div></Link>
    <Ticket review={r} />
  </article>
)
