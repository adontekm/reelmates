'use client'

import Link from 'next/link'
import { shortDate } from '@/lib/movies'
import { Avatar, Img } from './ui'
import { isNew, nameOf } from '@/lib/groups'

function when(date) {
  const d = new Date(date), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 864e5)
  if (days < 1) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (days < 2) return 'Yesterday'
  return days < 7 ? d.toLocaleDateString([], { weekday: 'long' }) : d.toLocaleDateString([], { month: 'numeric', day: 'numeric', year: '2-digit' })
}
export function preview(m, me) {
  if (!m) return 'No messages yet'
  const text = m.spoiler ? 'Spoiler' : m.movie_title ? `Sent ${m.movie_title}` : m.body
  return `${m.user_id === me ? 'You' : nameOf(m.profiles).split(' ')[0]}: ${text}`
}

// Two faces for a group, one when it's just you.
export function Faces({ group, me }) {
  const others = group.group_members.filter(m => m.user_id !== me)
  const show = (others.length ? others : group.group_members).slice(0, 2)
  return <span className={`fc f${show.length}`} aria-hidden="true">{show.map(m => <Avatar key={m.user_id} person={m.profiles} />)}</span>
}

export default function GroupList({ groups, me, open }) {
  return (
    <nav className="gs" aria-label="Your groups">
      {groups.map(g => {
        const fresh = g.id !== open && isNew(g, me)
        return (
          <Link key={g.id} href={`/groups/${g.id}`} aria-current={g.id === open ? 'page' : undefined}>
            <i className={fresh ? 'new' : ''} role={fresh ? 'img' : undefined} aria-label={fresh ? 'New messages' : undefined} />
            {g.film?.poster ? <span className="gs-p"><Img path={g.film.poster} size="w185" />{!g.outing && <Faces group={g} me={me} />}</span> : <Faces group={g} me={me} />}
            <span><b>{g.name}</b><time>{g.last && when(g.last.created_at)}</time><small>{g.outing && <em>{g.outing.cancelled_at ? 'Cancelled' : shortDate(g.outing.outing_date)}</em>}{g.last || !g.outing ? preview(g.last, me) : 'Say hi before you go'}</small></span>
          </Link>
        )
      })}
    </nav>
  )
}
