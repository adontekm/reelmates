'use client'

import Link from 'next/link'
import { use, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { sendMessage } from '@/lib/db'
import { api, inTheaters, length } from '@/lib/movies'
import { draw, ERAS, KNOWN, LENGTHS, loadTaste, MOODS, MOST_MOODS } from '@/lib/night'
import { GENRES, genresOf } from '@/lib/taste'
import { useWatchlist, WantButton } from '@/components/theaters'
import { Chips, Dialog, Img, MoviePicker, Poster, Problem } from '@/components/ui'
import SendToGroup from '@/components/SendToGroup'

const FRESH = { where: 'home', moods: [], max: 0, era: 'any', known: 'mix', seen: false, hat: [], passed: [], lead: null }
let last = {} // what you picked, so opening a movie and coming back doesn't start you over

const Pick = ({ label, options, value, onChange }) => (
  <label className="sel"><span>{label}</span>
    <select value={value} data-on={value !== options[0][0]} onChange={e => onChange(options.find(([v]) => String(v) === e.target.value)[0])}>
      {options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
    </select>
  </label>
)

export default function NightPage({ searchParams }) {
  const { group } = use(searchParams)
  const { user, ready, loading } = useAuth()
  if (loading) return <div className="g"><h1 className="mn-h">Movie night</h1></div>
  const who = `${user?.id ?? ''}|${group ?? ''}`
  return <Night key={who} who={who} group={group} user={user} ready={ready} />
}

function Night({ who, group, user, ready }) {
  const router = useRouter()
  const [wants, setWants] = useState(() => (last.who === who ? last.wants : FRESH))
  const [flash, setFlash] = useState(null) // the poster going by while it shuffles
  const [open, setOpen] = useState(null)
  const [error, setError] = useState('')
  const turn = useRef(0)
  useEffect(() => () => { turn.current++ }, [])
  useEffect(() => { last = { who, wants } }, [who, wants])

  const { where, moods, max, era, known, seen, hat, passed } = wants
  const signedIn = !!(user && ready)
  const list = useWatchlist()
  const taste = useData(signedIn ? `taste-${who}` : null, () => loadTaste(user, group), true)
  const waiting = signedIn && taste.loading
  const loved = taste.data?.loved ?? []
  const params = { where, moods: moods.join(','), max, era, known, loved: loved.map(m => m.id).join(','), taste: genresOf(user).map(g => GENRES[g]).join(',') }
  const found = useData(waiting ? null : JSON.stringify(params), () => api('night', params), true)

  const useHat = hat.length > 1
  const hide = !seen && taste.data?.seen
  const fits = useHat ? hat : (found.data?.films ?? []).filter(m => !hide || !hide.has(m.id))
  const left = fits.filter(m => !passed.includes(m.id))
  const lead = left.find(m => m.id === wants.lead) ?? left[0]
  const more = left.filter(m => m !== lead).slice(0, 12)
  const busy = !useHat && (waiting || found.loading)
  const problem = !useHat && (found.error ?? null)

  // Changing what you want starts the picks over.
  const change = next => { turn.current++; setFlash(null); setError(''); setWants(w => ({ ...w, passed: [], lead: null, ...(typeof next === 'function' ? next(w) : next) })) }
  const toggle = id => change(w => ({ moods: w.moods.includes(id) ? w.moods.filter(m => m !== id) : [...w.moods, id].slice(-MOST_MOODS) }))

  async function another() {
    const mine = ++turn.current
    const rest = left.filter(m => m !== lead)
    const next = draw(rest)
    if (!next) return
    if (rest.length > 3 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let i = 0; i < 9; i++) {
        setFlash(rest[(i * 5 + 1) % rest.length])
        await new Promise(r => setTimeout(r, 55 + i * i * 2.2))
        if (mine !== turn.current) return
      }
    }
    setFlash(null)
    setWants(w => ({ ...w, lead: next.id, passed: [...w.passed, lead.id] }))
  }

  async function sendHere() {
    try { setError(''); await sendMessage({ user, group, movie: lead, body: 'Movie night picked this one.' }); router.push(`/groups/${group}`) } catch (e) { setError(e.message) }
  }

  const names = MOODS.filter(m => moods.includes(m.id)).map(m => m.name)
  const count = found.data?.total ?? 0
  return (
    <div className="g mn">
      <div className="hd">
        <div><h1>What are you in the mood for?</h1><p className="sub">{group ? 'Picks lean toward what your group loves, and skip what any of you have rated.' : `Pick up to ${MOST_MOODS}. Every movie has to fit all of them.`}</p></div>
        <Chips options={[['home', 'At home'], ['theater', 'At a theater']]} value={where} onChange={v => change({ where: v })} />
      </div>

      <div className="mds" role="group" aria-label="Moods">
        {MOODS.map(m => <button key={m.id} aria-pressed={moods.includes(m.id)} onClick={() => toggle(m.id)}><Img path={m.still} size="w780" loading="eager" /><b>{m.name}</b></button>)}
        <button className="any" aria-pressed={!moods.length} onClick={() => change({ moods: [] })}><b>Anything good</b></button>
      </div>

      <div className="flt">
        <Pick label="Time" options={LENGTHS} value={max} onChange={v => change({ max: v })} />
        {where === 'home' && <Pick label="From" options={ERAS} value={era} onChange={v => change({ era: v })} />}
        {where === 'home' && <Pick label="How known" options={KNOWN} value={known} onChange={v => change({ known: v })} />}
        {signedIn && <label className="tog"><input type="checkbox" checked={seen} onChange={e => change({ seen: e.target.checked })} /><span>Include movies {group ? 'we’ve' : 'I’ve'} seen</span></label>}
        <button className="lnk" onClick={() => setOpen('hat')}>{useHat ? `Choosing from your ${hat.length}` : 'Choose from my own list'}</button>
      </div>

      {busy ? <div className="tn wait" role="status"><span className="po" /><div className="tn-b"><h2>Finding something good</h2></div></div>
        : problem ? <div className="none-b"><h2>That didn’t load</h2><Problem>{problem}</Problem><button className="btn" onClick={found.reload}>Try again</button></div>
          : !lead ? (
            <div className="none-b">
              <h2>{passed.length ? 'That’s all of them' : 'Nothing fits all of that'}</h2>
              <p className="sub">{passed.length ? 'You’ve gone through every match.' : where === 'theater' ? 'Not much is playing that suits it right now.' : 'Take away a mood, or give it more time to work with.'}</p>
              {passed.length ? <button className="btn" onClick={() => change({})}>Start over</button> : <button className="btn" onClick={() => change({ ...FRESH, where })}>Clear everything</button>}
            </div>
          ) : <>
            {!useHat && !found.data.exact && <p className="near">{where === 'theater' ? 'Nothing playing fits all of that.' : 'No movie fits all of that.'} These come closest.</p>}
            <Lead movie={flash ?? lead} still={!flash} loved={loved} moods={names} hat={useHat} group={group}>
              {signedIn ? <button className="btn" onClick={() => (group ? sendHere() : setOpen('send'))}>{group ? 'Send to the chat' : 'Send to a group'}</button> : <Link className="btn" href={`/movie/${lead.id}`}>See the movie</Link>}
              <button className="btn s" disabled={!more.length || !!flash} onClick={another}>Not this one</button>
              <WantButton key={lead.id} movie={lead} list={list} quiet />
              <Problem>{error}</Problem>
            </Lead>
            {more.length > 0 && <>
              <div className="hd mn-m"><h2>{useHat ? 'Also in the running' : 'Also good for tonight'}</h2>{!useHat && found.data.exact && count > 13 && <p className="sub">{count.toLocaleString()} movies fit. These are the best matches.</p>}</div>
              <div className="mn-g">{more.map(m => <div key={m.id}><Poster movie={m} /><h3>{m.title}</h3><p className="sub">{useHat ? m.year : [m.year, m.why.slice(0, 2).join(', ')].filter(Boolean).join('. ')}</p></div>)}</div>
            </>}
          </>}

      {open === 'hat' && <Hat hat={hat} start={found.data?.films ?? []} onChange={next => change({ hat: next, lead: next[Math.floor(Math.random() * next.length)]?.id ?? null })} onClose={() => setOpen(null)} />}
      {open === 'send' && lead && <SendToGroup movie={lead} onClose={() => setOpen(null)} />}
    </div>
  )
}

// Tonight's pick. `still` is false while posters are going by.
function Lead({ movie, still, loved, moods, hat, group, children }) {
  const full = useData(still ? `movie-${movie.id}` : null, () => api('movie', { id: movie.id }), true)
  const watch = useData(still ? `watch-${movie.id}` : null, () => api('watch', { id: movie.id }), true)
  const m = full.data
  const from = loved.find(l => l.id === movie.because)
  const director = (movie.by ?? m?.director.map(d => d.name) ?? []).join(' and ')
  const facts = [movie.year ?? m?.year, length(movie.runtime ?? m?.runtime), movie.age && movie.age !== 'NR' && `Rated ${movie.age}`].filter(Boolean)
  return (
    <section className="tn" aria-live={still ? 'polite' : 'off'}>
      <Poster movie={movie} big />
      <div className="tn-b">
        <div>
          <p className="tn-k">{hat ? 'From your list' : 'Tonight’s pick'}</p>
          <h2>{movie.title}</h2>
          <p className="tn-f">{facts.join(', ')}{director && <>. Directed by {director}</>}</p>
        </div>
        {still && <>
          <p className="tn-o">{m?.overview}</p>
          <div className="tn-w">
            {movie.why?.length > 0 && <p><b>{moods.length ? 'Why it fits' : 'What it is'}</b>{movie.why.join(', ')}</p>}
            {from && <p><b>{group ? 'Your group loved' : 'You loved'}</b>{from.title}</p>}
            {movie.stars > 0 && <p><b>Audience score</b>{movie.stars} out of 10</p>}
            {m && inTheaters(m) ? <p><b>Where</b><Link href={`/movie/${movie.id}?plan=1`}>In theaters. Plan a night</Link></p>
              : watch.data && <p><b>Where</b>{watch.data.streaming.length ? <span className="on">{watch.data.streaming.map(s => <span key={s.name}><Img path={s.logo} size="w92" />{s.name}</span>)}</span> : watch.data.rent ? 'Rent or buy online' : 'Not streaming in the US right now'}<small>From JustWatch</small></p>}
          </div>
          <div className="acts">{children}</div>
        </>}
      </div>
    </section>
  )
}

// Your own list. With two or more in it, the pick only comes from here.
function Hat({ hat, start, onChange, onClose }) {
  const [adding, setAdding] = useState(false)
  if (adding) return <MoviePicker title="Add a movie" start={start.filter(m => !hat.some(x => x.id === m.id))} onClose={() => setAdding(false)} onPick={m => { onChange(hat.some(x => x.id === m.id) ? hat : [...hat, m]); setAdding(false) }} />
  return (
    <Dialog title="Choose from my own list" onClose={onClose}>
      <p className="sub">{hat.length === 1 ? 'Add one more and it picks between them.' : 'Can’t agree? Add everyone’s movie and let it pick one.'}</p>
      <div className="pick">{hat.map(m => <div key={m.id}><Poster movie={m} onPick={() => onChange(hat.filter(x => x.id !== m.id))} /><p className="sub">Click to remove</p></div>)}</div>
      <div className="acts" style={{ marginTop: 18 }}><button className="btn" onClick={() => setAdding(true)}>Add a movie</button>{hat.length > 0 && <button className="btn s" onClick={() => onChange([])}>Clear the list</button>}</div>
    </Dialog>
  )
}
