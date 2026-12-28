'use client'

import { supabase } from '@/lib/supabase'
import { useData } from '@/lib/useData'
import { shortDate, showtimes } from '@/lib/movies'
import { Chips } from './ui'

async function load(movie, theater) {
  const { data } = await supabase.auth.getSession()
  const params = new URLSearchParams({ title: movie.title, theater: theater.name, address: theater.address ?? '' })
  const res = await fetch(`/api/showtimes?${params}`, { headers: { authorization: `Bearer ${data.session?.access_token}` } })
  return res.ok ? (await res.json()).days : []
}

const clock = t => new Date(`2000-01-01T${t}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const dayName = d => `${new Date(`${d}T12:00`).toLocaleDateString([], { weekday: 'short' })}, ${shortDate(d)}`

// Real times to tap when we have them, and links to them when we don't. `value` looks like 2026-12-28T19:00.
export default function Showtimes({ movie, theater, value, onPick }) {
  const found = useData(`times-${movie.id}-${theater.id ?? theater.name}`, () => load(movie, theater))
  const now = new Date()
  const days = (found.data ?? [])
    .map(d => ({ ...d, times: d.times.filter(t => new Date(`${d.date}T${t.time}`) > now) }))
    .filter(d => d.times.length)
  const [day, time] = value.split('T')
  const open = days.find(d => d.date === day)
  const links = <><a className="lnk" href={showtimes(movie.title, theater.name)} target="_blank" rel="noreferrer">See showtimes</a>{theater.site && <> or <a className="lnk" href={theater.site} target="_blank" rel="noreferrer">the theater’s site</a></>}</>

  if (found.loading) return <p className="sub hint" role="status">Looking for showtimes</p>
  if (!days.length) return <p className="sub hint">Check a real showtime first, then enter it here. {links}</p>
  return (
    <div className="shows">
      <Chips options={days.map(d => [d.date, dayName(d.date)])} value={day} onChange={d => onPick(`${d}T${days.find(x => x.date === d).times.at(-1).time}`)} />
      {open && <Chips options={open.times.map(t => [`${t.time}${t.type}`, `${clock(t.time)}${t.type ? ` ${t.type}` : ''}`])} value={open.times.filter(t => t.time === time).map(t => `${t.time}${t.type}`)} onChange={t => onPick(`${day}T${t.slice(0, 5)}`)} />}
      <p className="sub hint">{open ? 'Times come from Google and can change.' : `No times found for ${dayName(day)}. Pick a day above.`} Buy tickets: {links}</p>
    </div>
  )
}
