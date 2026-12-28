'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { toggleOuting } from '@/lib/db'
import { fromRow, showtimes } from '@/lib/movies'
import { Avatars, Poster, Problem } from './ui'

const people = o => o.outing_attendees.map(a => a.profiles)
const at = (o, opts) => new Date(o.outing_date).toLocaleString([], opts)

export function JoinButton({ outing, onChange }) {
  const { user } = useAuth()
  const router = useRouter()
  const [error, setError] = useState('')
  const going = !!user && outing.outing_attendees.some(a => a.user_id === user.id)
  const full = !going && outing.outing_attendees.length >= (outing.max_attendees ?? Infinity)
  async function press() {
    if (!user) return router.push('/login')
    try { setError(''); await toggleOuting(outing, user); onChange() } catch (e) { setError(e.message) }
  }
  return <div><button className="btn" disabled={full} onClick={press}>{going ? 'You’re in' : full ? 'Full' : 'Join'}</button><Problem>{error}</Problem></div>
}

export function OutingTile({ outing: o, onChange, red }) {
  return (
    <article className={`e ${red ? 'r' : ''}`}>
      <h3>{at(o, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}<br />{o.movie_title}</h3>
      <div className="row"><div><Avatars people={people(o)} /><small>{o.theater}</small></div><JoinButton outing={o} onChange={onChange} /></div>
    </article>
  )
}

export function OutingRows({ outings, onChange }) {
  if (!outings.length) return <p className="sub">Nothing planned yet. Open a movie that’s in theaters and plan a night.</p>
  return outings.map(o => (
    <div className="out" key={o.id}>
      <div className="n">{at(o, { day: 'numeric' })}<small>{at(o, { weekday: 'short' })}, {at(o, { month: 'short' })}</small></div>
      <Poster movie={fromRow(o)} />
      <div><h3>{o.movie_title}</h3><p className="sub">{at(o, { hour: 'numeric', minute: '2-digit' })}, {o.theater}<br />{o.outing_attendees.length} of {o.max_attendees} going. <a className="lnk" href={showtimes(o.movie_title, o.theater)} target="_blank" rel="noreferrer">Showtimes</a></p></div>
      <Avatars people={people(o)} />
      <JoinButton outing={o} onChange={onChange} />
    </div>
  ))
}
