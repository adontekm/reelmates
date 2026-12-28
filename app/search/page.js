'use client'

import { use, useState } from 'react'
import Link from 'next/link'
import { useData } from '@/lib/useData'
import { api, shortDate } from '@/lib/movies'
import { Img, Loading, Problem, Strip, Tile, useSearch } from '@/components/ui'

export default function SearchPage({ searchParams }) {
  const { person } = use(searchParams)
  const [text, setText] = useState('')
  const { films, people, lead, error, searching } = useSearch(text)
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
      {lead?.films.length > 0 && <><h2>{lead.name}</h2><Strip>{lead.films.slice(0, 21).map(m => <Tile key={m.id} movie={m} sub={sub(m)} />)}</Strip></>}
      {!(lead && !films?.length) && <h2>{films ? (lead ? 'Titles that match' : 'Movies') : showPerson ? maker.data?.name ?? 'Loading' : 'In theaters now'}</h2>}
      {(searching || (showPerson && maker.loading) || (!films && !person && out.loading)) && !films && <Loading />}
      <Strip>{(films ?? (showPerson ? maker.data?.films : out.data?.now) ?? []).map(m => <Tile key={m.id} movie={m} sub={sub(m)} />)}</Strip>
      {films?.length === 0 && !lead && !searching && !error && <p className="sub">No movies by that title. People with that name are listed above if there are any.</p>}
    </div>
  )
}
