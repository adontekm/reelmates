'use client'

import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { REVIEW, latest, isGoing, run, sameCity, upcoming } from '@/lib/db'
import { api, fromRow } from '@/lib/movies'
import { genresOf } from '@/lib/taste'
import { Loading, Poster, Problem } from '@/components/ui'
import { BackStrip, SoonStrip } from '@/components/theaters'
import { OutingRows, OutingTile } from '@/components/outings'
import HowWasIt from '@/components/HowWasIt'
import FriendNote from '@/components/FriendNote'
import { FriendTicket } from '@/components/Ticket'
import Feed from '@/components/Feed'

const Night = ({ main }) => <Link className={`nt ${main ? 'on' : ''}`} href="/night"><span>Can’t pick?</span><b>Movie night</b><span>Tell it your mood and it picks one.</span></Link>

async function feed(user) {
  // Until the note update has been run in Supabase, there are no reports to hide.
  const [follows, blocks, reports] = await Promise.all([
    run(supabase.from('follows').select('following_id').eq('follower_id', user.id)),
    run(supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id)).catch(() => []),
    run(supabase.from('reports').select('target').eq('kind', 'note').eq('reporter_id', user.id)).catch(() => []),
  ])
  const hidden = blocks.map(b => b.blocked_id)
  const reported = reports.map(r => r.target)
  const ids = follows.map(f => f.following_id).filter(id => id !== user.id && !hidden.includes(id))
  const reviews = ids.length ? latest(await run(supabase.from('reviews').select(REVIEW).in('author_id', ids).order('created_at', { ascending: false }).limit(50))) : []
  return { follows: ids, hidden, reported, rated: reviews.map(r => (reported.includes(r.id) ? { ...r, note: null } : r)) }
}

export default function HomePage() {
  const { user, profile, loading } = useAuth()
  const films = useData('theaters', () => api('theaters'), true)
  const friends = useData(user ? `feed-${user.id}` : null, () => feed(user), true)
  // Yours and your city's first. Until they add a city, any will do.
  const city = profile?.location
  const outings = useData(user && profile ? `out-${user.id}-${city}` : null, async () => (await upcoming({ user, city })).filter(o => !city || !o.city || sameCity(o, city) || isGoing(o, user.id)).slice(0, 6), true)

  if (loading || (films.loading && !films.data)) return <Loading />
  const { now = [], back = [], soon = [] } = films.data ?? {}
  const { rated = [], follows = [], hidden = [], reported = [] } = friends.data ?? {}
  const plans = outings.data ?? []
  const first = profile?.full_name?.split(' ')[0]

  // At most three notes, one per movie, and two tickets, so the wall stays easy to take in.
  const notes = rated.filter((r, i) => r.note && rated.findIndex(x => x.note && x.tmdb_id === r.tmdb_id) === i).slice(0, 3)
  const tickets = rated.filter(r => !notes.includes(r)).slice(0, 2)
  const film = (m, big) => {
    const note = notes.find(n => n.tmdb_id === m.id)
    return note ? <FriendNote key={m.id} review={note} movie={m} big={big} onReported={friends.reload} /> : <Poster key={m.id} movie={m} big={big}>{big && m.title}</Poster>
  }
  // The wall is always 24 squares, which fills every row on a computer (8), a tablet (6) and a phone (3).
  // The first poster takes four and each tile takes two. Films with a note come first, in theaters or not.
  const noted = notes.map(n => n.tmdb_id)
  const shown = [...now].sort((a, b) => noted.includes(b.id) - noted.includes(a.id) || now.indexOf(a) - now.indexOf(b))
  const lead = now[0]
  const extra = notes.filter(n => !now.some(m => m.id === n.tmdb_id)).map(n => film(fromRow(n)))
  const room = 24 - 4 - 2 - (plans[0] ? 2 : 0) - tickets.length * 2 - extra.length
  const picks = new Set(shown.filter(m => m !== lead).slice(0, room))
  const rest = now.filter(m => picks.has(m))
  const wall = [
    lead && film(lead, true), rest[0] && film(rest[0]), extra[0],
    plans[0] ? <OutingTile key="plan" outing={plans[0]} onChange={outings.reload} red /> : <Night key="night" main />,
    tickets[0] && <FriendTicket key={tickets[0].id} review={tickets[0]} />,
    ...rest.slice(1, 6).map(m => film(m)), extra[1],
    plans[0] && <Night key="night" />,
    tickets[1] && <FriendTicket key={tickets[1].id} review={tickets[1]} />,
    extra[2], ...rest.slice(6).map(m => film(m)),
  ]
  // Wait until we know who they follow and what they like, so the first block is already theirs.
  const set = !user || (friends.data && profile)
  const ctx = { user, favorites: profile?.favorites ?? [], taste: genresOf(user), follows, hidden, reported, shown: [...notes, ...tickets].map(r => r.id), onWall: [lead, ...rest].filter(Boolean).map(m => m.id) }

  return (
    <>
      <HowWasIt />
      <div className="hd g">
        <h1>{first ? `What are we watching, ${first}?` : 'What are we watching?'}</h1>
        {user && <Link className="btn main ph" href="/search">Rate a movie</Link>}
        {user && !genresOf(user).length && <Link className="lnk" href="/welcome">Tell us what you like</Link>}
      </div>
      <div className="g"><Problem>{films.error}</Problem></div>
      <div className="wall">{wall}</div>
      <div className="g">
        <Problem>{outings.error}</Problem>
        {plans.length > 1 && <><h2>More movie nights coming up</h2><OutingRows outings={plans.slice(1, 4)} onChange={outings.reload} /></>}
        <BackStrip movies={back} />
        <Problem>{friends.error}</Problem>
        <SoonStrip movies={soon} />
        <h2>Keep scrolling</h2>
      </div>
      {set && <Feed id={`${user?.id ?? 'out'}-${ctx.taste}`} ctx={ctx} onReported={friends.reload} />}
    </>
  )
}
