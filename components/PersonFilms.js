'use client'

import { useState } from 'react'
import { Chips, Strip, Tile } from './ui'

const STEP = 42
// Everything someone worked on, split by what they did. Their main job comes first.
export default function PersonFilms({ person, sub }) {
  const [part, setPart] = useState(person.parts[0]?.name)
  const [order, setOrder] = useState('known')
  const [count, setCount] = useState(STEP)
  const films = person.parts.find(p => p.name === part)?.films ?? []
  // Films with no date yet are still being made, so they go first when newest is picked.
  const list = order === 'known' ? films : [...films].sort((a, b) => (b.date || '9').localeCompare(a.date || '9'))
  const pick = set => v => { set(v); setCount(STEP) }
  if (!films.length) return <p className="sub">No movies listed for {person.name}.</p>
  return (
    <>
      <div className="pf-c">
        {person.parts.length > 1 && <Chips options={person.parts.map(p => [p.name, `${p.name} ${p.films.length}`])} value={part} onChange={pick(setPart)} />}
        <Chips options={[['known', 'Best known'], ['new', 'Newest']]} value={order} onChange={pick(setOrder)} />
      </div>
      <Strip>{list.slice(0, count).map(m => <Tile key={m.id} movie={m} sub={sub(m)} />)}</Strip>
      {list.length > count && <button className="btn s" style={{ marginTop: 18 }} onClick={() => setCount(c => c + STEP)}>Show more ({list.length - count} left)</button>}
    </>
  )
}
