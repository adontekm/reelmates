'use client'

import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { upcoming } from '@/lib/db'
import { api } from '@/lib/movies'
import { Loading, Problem } from '@/components/ui'
import { BackStrip, NowStrip, SoonStrip } from '@/components/theaters'
import { OutingRows } from '@/components/outings'

export default function OutingsPage() {
  const { user } = useAuth()
  const films = useData('theaters', () => api('theaters'))
  const outings = useData(user ? `out-${user.id}` : null, () => upcoming())
  const { now = [], back = [], soon = [] } = films.data ?? {}

  return (
    <>
      <div className="hd g"><h1>Outings</h1></div>
      <div className="g">
        {user && <><h2 style={{ marginTop: 20 }}>Coming up</h2><Problem>{outings.error}</Problem>{outings.data && <OutingRows outings={outings.data} onChange={outings.reload} />}</>}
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
