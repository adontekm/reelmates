'use client'

import Link from 'next/link'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { isGoing, sameCity, upcoming } from '@/lib/db'
import { api } from '@/lib/movies'
import { Loading, Problem } from '@/components/ui'
import { BackStrip, NowStrip, SoonStrip } from '@/components/theaters'
import GroupsHead from '@/components/GroupsHead'
import { OutingRows } from '@/components/outings'

export default function OutingsPage() {
  const { user, profile } = useAuth()
  const films = useData('theaters', () => api('theaters'))
  const city = profile?.location?.split(',')[0].trim()
  const outings = useData(user && profile ? `out-${user.id}-${city}` : null, () => upcoming({ user, city }))
  const all = outings.data ?? []
  const mine = all.filter(o => isGoing(o, user.id)), others = all.filter(o => !isGoing(o, user.id))
  const near = others.filter(o => sameCity(o, city)), far = others.filter(o => !sameCity(o, city))
  const { now = [], back = [], soon = [] } = films.data ?? {}

  return (
    <>
      <GroupsHead on="/outings"><Link className="btn" href="/night">Can’t pick a movie?</Link></GroupsHead>
      <div className="g">
        <Problem>{outings.error}</Problem>
        {outings.data && <>
          {mine.length > 0 && <><h2 style={{ marginTop: 0 }}>You’re going</h2><OutingRows outings={mine} onChange={outings.reload} /></>}
          <h2 style={mine.length ? undefined : { marginTop: 0 }}>{city ? `Coming up in ${city}` : 'Coming up near you'}</h2>
          {!city ? <p className="sub">Add your city and outings near you show up here. <Link className="lnk" href="/settings">Add your city</Link></p>
            : near.length ? <OutingRows outings={near} onChange={outings.reload} /> : <p className="sub">Nothing in {city} yet. Pick a movie below and start one.</p>}
          {far.length > 0 && <details className="far" open={!city}><summary>Other places ({far.length})</summary><OutingRows outings={far} onChange={outings.reload} /></details>}
        </>}
        <h2>In theaters now</h2>
        <p className="sub">Only movies in theaters can be planned. Pick one, then a theater near you.</p>
        <Problem>{films.error}</Problem>
        {films.loading ? <Loading /> : <NowStrip movies={now} />}
        <BackStrip movies={back} />
        <SoonStrip movies={soon} />
      </div>
    </>
  )
}
