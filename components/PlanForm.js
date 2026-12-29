'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { MOST_SEATS, chatOf, myGroups, planOuting } from '@/lib/db'
import DatePicker from './DatePicker'
import Showtimes from './Showtimes'
import TheaterPicker, { savedTheater, theaterText } from './TheaterPicker'
import { Chips, Dialog, Problem } from './ui'

const local = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16)
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(19, 0, 0, 0); return local(d) }
const SIZES = Array.from({ length: MOST_SEATS - 1 }, (_, i) => i + 2)

export default function PlanForm({ movie, group: preset, onClose }) {
  const { user, profile, ready } = useAuth()
  const router = useRouter()
  const groups = useData(user && ready ? `mine-${user.id}` : null, () => myGroups(user))
  const [theater, setTheater] = useState(savedTheater)
  const [form, setForm] = useState(() => ({ date: tomorrow(), max: 6, who: preset ?? 'city' }))
  const [state, setState] = useState({})
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const group = groups.data?.find(g => g.id === form.who)
  // Their own city first, so a theater out in the suburbs still counts as the city.
  const city = profile?.location?.split(',')[0].trim() || theater?.city

  async function submit(e) {
    e.preventDefault()
    if (!theater) return setState({ error: 'Pick a theater first.' })
    if (new Date(form.date) < new Date()) return setState({ error: 'Pick a time that hasn’t passed yet.' })
    setState({ busy: true })
    try {
      const outing = await planOuting({ user, movie, theater: theaterText(theater), city, date: form.date, max: form.max, group: ['city', 'friends'].includes(form.who) ? null : form.who, friends: form.who === 'friends', ready })
      router.push(await chatOf(outing))
    } catch (err) { setState({ error: err.message }) }
  }

  return (
    <Dialog title={`Plan ${movie.title}`} onClose={onClose}>
      {!user ? <p><Link href="/login" style={{ textDecoration: 'underline' }}>Log in</Link> to plan an outing.</p> : (
        <form onSubmit={submit}>
          <p className="fs">Which theater?</p>
          <TheaterPicker value={theater} onChange={t => { setTheater(t); setState({}) }} />
          {theater && <Showtimes key={theater.id} movie={movie} theater={theater} value={form.date} onPick={d => set('date', d)} />}
          <DatePicker id="date" label="When?" time value={form.date} min={local(new Date()).slice(0, 10)} onChange={d => set('date', d)} />
          <p className="fs">How many people, counting you?</p>
          <Chips options={SIZES.map(n => [n, n])} value={form.max} onChange={n => set('max', n)} />
          <p className="sub hint">Up to {MOST_SEATS}, so you can all sit together.</p>
          <p className="fs">Who can see it and join?</p>
          <Chips options={[['city', city ? `Anyone in ${city}` : 'Anyone nearby'], ['friends', 'Friends only'], ...(groups.data ?? []).map(g => [g.id, g.name])]} value={form.who} onChange={v => set('who', v)} />
          <p className="sub hint">{group ? `This posts in the ${group.name} chat. Only members can see it.` : form.who === 'friends' ? 'Only people who follow you and you follow back. Everyone who joins gets a chat together.' : 'This goes on the Outings page until it’s full. Everyone who joins gets a chat together.'}</p>
          <Problem>{state.error}</Problem>
          <button className="btn" style={{ width: '100%', marginTop: 18 }} disabled={state.busy}>Plan it</button>
        </form>
      )}
    </Dialog>
  )
}
