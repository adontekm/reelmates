'use client'

import Link from 'next/link'
import { use, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { REVIEW, latest, run } from '@/lib/db'
import { api, inTheaters, length, shortDate } from '@/lib/movies'
import { Img, Loading, Problem } from '@/components/ui'
import { useWatchlist, WantButton } from '@/components/theaters'
import Reviews from '@/components/Reviews'
import RatePanel from '@/components/RatePanel'
import PlanForm from '@/components/PlanForm'
import SendToGroup from '@/components/SendToGroup'

const where = m => ({
  now: 'In theaters now.',
  back: `${m.year}. Back in theaters now: ${m.note}.`,
  soon: m.opens ? `Opens ${shortDate(m.opens)}.` : 'Not out yet.',
  past: `${m.year}. Not in theaters, but you can still rate it.`,
})[m.status]

// Set like the credit block at the bottom of a film poster. Every name opens that person's films.
function Credits({ movie }) {
  const lines = [['starring', movie.cast], ['music by', movie.music], ['edited by', movie.editor], ['director of photography', movie.camera], ['directed by', movie.director]].filter(l => l[1].length)
  return <p className="bill">{lines.map(([label, people]) => (
    <span key={label}><small>{label}</small> {people.map((p, n) => <span key={p.id}>{n > 0 && ' '}<Link href={`/search?person=${p.id}`}>{p.name}</Link></span>)} </span>
  ))}</p>
}

export default function MoviePage({ params, searchParams }) {
  const { id } = use(params)
  const { group, plan } = use(searchParams)
  const { user, ready } = useAuth()
  const film = useData(`film-${id}`, () => api('movie', { id }))
  const reviews = useData(`reviews-${id}`, async () => latest(await run(supabase.from('reviews').select(REVIEW).eq('tmdb_id', Number(id)).order('created_at', { ascending: false }))))
  const list = useWatchlist()
  const [sending, setSending] = useState(false)
  const [planning, setPlanning] = useState(!!plan)

  if (film.loading || reviews.loading) return <Loading />
  if (!film.data) return <div className="g"><Problem>{film.error}</Problem></div>
  const movie = film.data
  const all = reviews.data ?? []
  const mine = user && all.find(r => r.author_id === user.id)

  return (
    <>
      <Img className="mh" path={movie.backdrop ?? movie.poster} size="w1280" loading="eager" />
      <div className="g">
        <div className="mp">
          <div>
            <h1 className="ti">{movie.title}</h1>
            <p className="sub" style={{ marginTop: 14 }}>{where(movie)} {length(movie.runtime)}</p>
            <p style={{ marginTop: 18, maxWidth: '62ch' }}>{movie.overview}</p>
            <Credits movie={movie} />
            <div className="acts" style={{ marginTop: 22 }}>
              {inTheaters(movie) && <button className="btn" onClick={() => setPlanning(true)}>Plan a night</button>}
              <WantButton movie={movie} list={list} />
              {user && ready && <button className="btn s" onClick={() => setSending(true)}>Send to a group</button>}
            </div>
          </div>
          <section className="plan"><RatePanel key={mine?.id ?? user?.id ?? 'none'} movie={movie} mine={mine} onSaved={reviews.reload} /></section>
        </div>
        <h2>Reviews</h2>
        <Problem>{reviews.error}</Problem>
        <Reviews all={all} id={Number(id)} />
      </div>
      {planning && inTheaters(movie) && <PlanForm movie={movie} group={group} onClose={() => setPlanning(false)} />}
      {sending && <SendToGroup movie={movie} onClose={() => setSending(false)} />}
    </>
  )
}
