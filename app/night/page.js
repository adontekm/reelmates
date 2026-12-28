'use client'

import Link from 'next/link'
import { use, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { sendMessage } from '@/lib/db'
import { api, inTheaters, length } from '@/lib/movies'
import { Chips, Img, MoviePicker, Problem } from '@/components/ui'
import SendToGroup from '@/components/SendToGroup'

const MOODS = [['laughs', 'Laughs'], ['scares', 'Scares'], ['big', 'Go big'], ['crime', 'Crime and heists'], ['feel', 'Feel something'], ['light', 'Keep it light']]

export default function NightPage({ searchParams }) {
  const { group } = use(searchParams)
  const { user, ready } = useAuth()
  const router = useRouter()
  const [where, setWhere] = useState('home')
  const [moods, setMoods] = useState([])
  const [max, setMax] = useState(0)
  const [hat, setHat] = useState([])
  const [shown, setShown] = useState(null) // the poster on screen
  const [picked, setPicked] = useState(null) // the final pick, with full details
  const [spinning, setSpinning] = useState(false)
  const [open, setOpen] = useState(null)
  const [error, setError] = useState('')
  const run = useRef(0)
  useEffect(() => () => { run.current++ }, [])

  const useHat = hat.length > 1
  const key = `${where}|${moods}|${max}`
  const matches = useData(key, () => api('night', { where, moods: moods.join(','), max }))
  const pool = useHat ? hat : matches.data ?? []

  const change = set => value => { run.current++; setSpinning(false); setShown(null); setPicked(null); setError(''); set(value) }
  const toggleMood = m => change(setMoods)(moods.includes(m) ? moods.filter(x => x !== m) : [...moods, m])

  async function spin() {
    const turn = ++run.current
    const others = pool.length > 1 ? pool.filter(m => m.id !== picked?.id) : pool
    const winner = others[Math.floor(Math.random() * others.length)]
    const details = api('movie', { id: winner.id }).catch(() => null)
    setPicked(null); setError('')
    if (pool.length > 2 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setSpinning(true)
      const start = Math.floor(Math.random() * pool.length)
      for (let i = 0; i < 14; i++) {
        setShown(pool[(start + i) % pool.length])
        await new Promise(r => setTimeout(r, 60 + i * i * 1.4))
        if (turn !== run.current) return
      }
    }
    setSpinning(false); setShown(winner)
    const full = await details
    if (turn !== run.current) return
    if (full) setPicked(full)
    else setError('The details for this one didn’t load. Pick again.')
  }

  async function sendHere() {
    try { await sendMessage({ user, group, movie: picked, body: 'Movie night picked this one.' }); router.push(`/groups/${group}`) } catch (e) { setError(e.message) }
  }

  const face = shown ?? pool[0]
  return (
    <div className="g ng">
      <div>
        <h1>Movie night</h1>
        <p className="fs">Where are you watching?</p>
        <Chips options={[['theater', 'At a theater'], ['home', 'At home']]} value={where} onChange={change(setWhere)} />
        <p className="fs">What are you in the mood for?</p>
        <Chips options={MOODS} value={moods} onChange={toggleMood} />
        <p className="fs">How long have you got?</p>
        <Chips options={[[0, 'Any length'], [125, 'About 2 hours max']]} value={max} onChange={change(setMax)} />
        <p className="fs">Or put your own picks in the hat</p>
        <div className="cs hat">
          {hat.map(m => <button key={m.id} data-hx aria-label={`Remove ${m.title}`} onClick={() => change(setHat)(hat.filter(x => x.id !== m.id))}>{m.title}</button>)}
          <button aria-pressed="true" onClick={() => setOpen('hat')}>Add a movie</button>
        </div>
        {hat.length === 1 && <p className="sub" style={{ marginTop: 8 }}>Add one more and it picks only from the hat.</p>}
      </div>
      <div className={`stage ${spinning ? 'spin' : shown ? '' : 'idle'}`}>
        {!useHat && matches.loading ? <h2>Looking</h2> : !pool.length ? <><h2>Nothing fits that</h2><p>{matches.error ?? 'Try another mood or a longer movie.'}</p></> : <>
          <Img path={face.poster} size="w500" loading="eager" />
          <h2 aria-live={spinning ? 'off' : 'polite'}>{shown ? shown.title : useHat ? `${pool.length} in the hat` : `${pool.length} ${pool.length === 1 ? 'movie fits' : 'movies fit'}`}</h2>
          {!shown && <button className="btn" onClick={spin}>Pick for us</button>}
          {shown && !spinning && <>
            {picked && <p>{[picked.genres.slice(0, 2).join(', '), length(picked.runtime)].filter(Boolean).join(', ')}.{picked.director.length > 0 && ` Directed by ${picked.director.map(d => d.name).join(' and ')}.`}</p>}
            <div className="acts">
              {picked && user && ready && <button className="btn" onClick={() => (group ? sendHere() : setOpen('send'))}>{group ? 'Send to the chat' : 'Send to a group'}</button>}
              {picked && <Link className="btn s" href={`/movie/${picked.id}${inTheaters(picked) ? `?plan=1${group ? `&group=${group}` : ''}` : ''}`}>{inTheaters(picked) ? 'Pick a night' : 'See the movie'}</Link>}
              <button className="btn s" onClick={spin}>Pick again</button>
            </div>
          </>}
        </>}
        <Problem>{error}</Problem>
      </div>
      {open === 'hat' && <MoviePicker title="Add to the hat" start={(matches.data ?? []).filter(m => !hat.some(x => x.id === m.id))} onClose={() => setOpen(null)} onPick={m => { change(setHat)(hat.some(x => x.id === m.id) ? hat : [...hat, m]); setOpen(null) }} />}
      {open === 'send' && picked && <SendToGroup movie={picked} onClose={() => setOpen(null)} />}
    </div>
  )
}
