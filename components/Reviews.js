'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { Name } from '@/context/OnlineContext'
import ReviewWall, { KeepReading } from './ReviewWall'
import { Avatar, Chips, Stars } from './ui'

const newest = (a, b) => b.created_at.localeCompare(a.created_at)
const ORDERS = {
  top: (a, b) => b.likes.length - a.likes.length || newest(a, b),
  new: newest,
}
const QUIET = 24 // how many people who only left stars to show

// Everyone's reviews of one movie, as one wall with its filters on top. Yours comes first. People who only left stars
// follow the wall, so every star filter has someone to show. Other movies stay out of it unless you ask to keep reading.
export default function Reviews({ all, id }) {
  const { user } = useAuth()
  const [order, setOrder] = useState('top')
  const [stars, setStars] = useState(0) // 0 shows every rating
  const more = <KeepReading key={`${id}-${user?.id}`} skip={id} me={user?.id} />
  if (!all.length) return <><p className="sub">No reviews yet. Yours would be the first.</p>{more}</>

  const average = (all.reduce((n, r) => n + r.rating, 0) / all.length).toFixed(1)
  const fits = all.filter(r => !stars || r.rating === stars).sort((a, b) => (b.author_id === user?.id) - (a.author_id === user?.id) || ORDERS[order](a, b))
  const said = fits.filter(r => r.said), quiet = fits.filter(r => !r.said)
  return (
    <>
      <div className="rb">
        <p><b>{average}</b><span className="sub">{all.length} {all.length === 1 ? 'rating' : 'ratings'}</span></p>
        <Chips options={[['top', 'Most liked'], ['new', 'Newest']]} value={order} onChange={setOrder} />
        <div className="cs" role="group" aria-label="Show reviews by stars">
          <button type="button" aria-pressed={!stars} onClick={() => setStars(0)}>All</button>
          {[5, 4, 3, 2, 1].map(n => {
            const c = all.filter(r => r.rating === n).length
            return <button type="button" key={n} aria-pressed={stars === n} aria-label={`${n} ${n === 1 ? 'star' : 'stars'}, ${c}`} disabled={!c} onClick={() => setStars(stars === n ? 0 : n)}>{n} ★<i>{c}</i></button>
          })}
        </div>
      </div>
      <ReviewWall key={`${stars}-${order}`} reviews={said}>
        {quiet.length > 0 && <div className="qt">
          <b>{said.length ? 'Just left stars' : 'No words on these yet, just stars'}</b>
          {quiet.slice(0, QUIET).map(r => <Link key={r.id} href={`/profile/${r.profiles?.username}`}><Avatar person={r.profiles} /><Name person={r.profiles} /> <Stars n={r.rating} /></Link>)}
          {quiet.length > QUIET && <span className="sub">and {quiet.length - QUIET} more</span>}
        </div>}
        {more}
      </ReviewWall>
    </>
  )
}
