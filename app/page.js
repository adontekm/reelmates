'use client'

import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { REVIEW, latest, run, upcoming } from '@/lib/db'
import { api } from '@/lib/movies'
import { genresOf } from '@/lib/taste'
import { Loading, Poster, Problem } from '@/components/ui'
import { BackStrip, SoonStrip } from '@/components/theaters'
import { OutingRows, OutingTile } from '@/components/outings'
import HowWasIt from '@/components/HowWasIt'
import ReviewCard from '@/components/ReviewCard'

async function feed(user) {
  const follows = await run(supabase.from('follows').select('following_id').eq('follower_id', user.id))
  const ids = [user.id, ...follows.map(f => f.following_id)]
  return latest(await run(supabase.from('reviews').select(REVIEW).in('author_id', ids).order('created_at', { ascending: false }).limit(50)))
}

export default function HomePage() {
  const { user, loading } = useAuth()
  const films = useData('theaters', () => api('theaters'))
  const reviews = useData(user ? `feed-${user.id}` : null, () => feed(user))
  const outings = useData(user ? `out-${user.id}` : null, () => upcoming(6))

  if (loading || (films.loading && !films.data)) return <Loading />
  const { now = [], back = [], soon = [] } = films.data ?? {}
  const said = (reviews.data ?? []).filter(r => r.content)
  const plans = outings.data ?? []
  const wall = [
    ...now.slice(0, 3).map((m, i) => <Poster key={m.id} movie={m} big={i === 0}>{i === 0 && m.title}</Poster>),
    plans[0] && <OutingTile key="p0" outing={plans[0]} onChange={outings.reload} red />,
    said[0] && <ReviewCard key={said[0].id} review={said[0]} />,
    ...now.slice(3, 7).map(m => <Poster key={m.id} movie={m} />),
    <Link key="night" className="nt" href="/night"><span>Can’t pick?</span><b>Movie night</b><span>Give it a mood and it picks one for you.</span></Link>,
    said[1] && <ReviewCard key={said[1].id} review={said[1]} blue />,
    ...now.slice(7, 20).map(m => <Poster key={m.id} movie={m} />),
  ]

  return (
    <>
      <HowWasIt />
      <div className="hd g">
        <h1>In theaters now</h1>
        {user ? !genresOf(user).length && <Link className="lnk" href="/welcome">Pick your genres to make this yours</Link>
          : <div className="acts"><Link className="btn" href="/signup">Create an account</Link><Link className="btn s" href="/login">Log in</Link></div>}
      </div>
      <div className="g"><Problem>{films.error}</Problem></div>
      <div className="wall">{wall}</div>
      <div className="g">
        {user && <>
          <h2>Coming up</h2>
          <Problem>{outings.error}</Problem>
          {outings.data && <OutingRows outings={plans} onChange={outings.reload} />}
        </>}
        <BackStrip movies={back} />
        {said.length > 0 && <><h2>From you and people you follow</h2><div className="qs">{said.slice(0, 9).map(r => <ReviewCard key={r.id} review={r} />)}</div></>}
        <Problem>{reviews.error}</Problem>
        <SoonStrip movies={soon} />
      </div>
    </>
  )
}
