'use client'

import { use, useState } from 'react'
import Link from 'next/link'
import { useData } from '@/lib/useData'
import { api, shortDate } from '@/lib/movies'
import PersonFilms from '@/components/PersonFilms'
import { Img, Loading, Problem, Strip, Tile, useSearch } from '@/components/ui'

// The next pages of a search, 20 films at a time.
function MoreFilms({ q, seen, sub }) {
  const [state, setState] = useState({ films: [], page: 1, more: true })
  async function load() {
    setState(s => ({ ...s, busy: true, error: '' }))
    try {
      const r = await api('search', { q, page: state.page + 1 })
      setState(s => ({ films: [...s.films, ...r.films.filter(m => !seen.has(m.id) && !s.films.some(f => f.id === m.id))], page: s.page + 1, more: r.more }))
    } catch (e) { setState(s => ({ ...s, busy: false, error: e.message })) }
  }
  return (
    <>
      {state.films.length > 0 && <div style={{ marginTop: 22 }}><Strip>{state.films.map(m => <Tile key={m.id} movie={m} sub={sub(m)} />)}</Strip></div>}
      <Problem>{state.error}</Problem>
      {state.more && <button className="btn s" style={{ marginTop: 18 }} disabled={state.busy} onClick={load}>{state.busy ? 'Loading' : 'Show more movies'}</button>}
    </>
  )
}

export default function SearchPage({ searchParams }) {
  const { person } = use(searchParams)
  const [text, setText] = useState('')
  const { films, people, lead, more, error, searching } = useSearch(text)
  const maker = useData(person ? `person-${person}` : null, () => api('person', { id: person }))
  const out = useData('theaters', () => api('theaters'))
  const status = new Map(out.data ? [...out.data.now, ...out.data.back, ...out.data.soon].map(m => [m.id, m]) : [])
  const sub = m => { const s = status.get(m.id); return s?.status === 'now' ? 'In theaters now' : s?.status === 'back' ? 'Back in theaters' : s?.status === 'soon' ? `Opens ${shortDate(s.opens)}` : m.year }
  const showPerson = !films && person

  return (
    <div className="g" style={{ paddingTop: 20 }}>
      <input className="sr" type="search" autoComplete="off" placeholder="Movie, director, composer" aria-label="Search movies, directors and composers" value={text} onChange={e => setText(e.target.value)} />
      {people.length > 0 && <div className="ppl">{people.map(p => (
        <Link key={p.id} href={`/search?person=${p.id}`} onClick={() => setText('')}>
          {p.photo ? <Img path={p.photo} size="w185" /> : <span className="av">{p.name[0]}</span>}<span><b>{p.name}</b><small>{p.known}</small></span>
        </Link>
      ))}</div>}
      <Problem>{error ?? maker.error ?? (!films && !person ? out.error : null)}</Problem>
      {lead?.films.length > 0 && <><h2>{lead.name}</h2><Strip>{lead.films.slice(0, 28).map(m => <Tile key={m.id} movie={m} sub={sub(m)} />)}</Strip>{lead.total > Math.min(lead.films.length, 28) && <Link className="btn s" style={{ marginTop: 18 }} href={`/search?person=${lead.id}`} onClick={() => setText('')}>See all {lead.total} movies</Link>}</>}
      {!(lead && !films?.length) && <h2>{films ? (lead ? 'Titles that match' : 'Movies') : showPerson ? maker.data?.name ?? 'Loading' : 'In theaters now'}</h2>}
      {(searching || (showPerson && maker.loading) || (!films && !person && out.loading)) && !films && <Loading />}
      {showPerson ? maker.data && <PersonFilms key={person} person={maker.data} sub={sub} /> : <Strip>{(films ?? out.data?.now ?? []).map(m => <Tile key={m.id} movie={m} sub={sub(m)} />)}</Strip>}
      {films && more && <MoreFilms key={text.trim()} q={text.trim()} seen={new Set(films.map(m => m.id))} sub={sub} />}
      {films?.length === 0 && !lead && !searching && !error && <p className="sub">No movies by that title. People with that name are listed above if there are any.</p>}
    </div>
  )
}
