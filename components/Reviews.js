'use client'

import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import ReviewCard from './ReviewCard'
import { Chips } from './ui'

const FIRST = 6
const newest = (a, b) => b.created_at.localeCompare(a.created_at)
const ORDERS = {
  top: (a, b) => b.likes.length - a.likes.length || newest(a, b),
  new: newest,
  high: (a, b) => b.rating - a.rating || newest(a, b),
  low: (a, b) => a.rating - b.rating || newest(a, b),
}

// Everyone's reviews of one movie: the score, how it splits, then the best few with the rest a tap away.
export default function Reviews({ all }) {
  const { user } = useAuth()
  const [order, setOrder] = useState('top')
  const [count, setCount] = useState(FIRST)
  if (!all.length) return <p className="sub">No reviews yet. Yours would be the first.</p>

  const average = (all.reduce((n, r) => n + r.rating, 0) / all.length).toFixed(1)
  const said = all.filter(r => r.content && r.author_id !== user?.id).sort(ORDERS[order])
  const own = all.find(r => r.content && r.author_id === user?.id)
  const shown = [...(own ? [own] : []), ...said].slice(0, count)
  const total = said.length + (own ? 1 : 0)
  return (
    <>
      <div className="score">
        <p><b>{average}</b><span className="sub">{all.length} {all.length === 1 ? 'rating' : 'ratings'}</span></p>
        <div>{[5, 4, 3, 2, 1].map(n => {
          const c = all.filter(r => r.rating === n).length
          return <div key={n}><span>{n} ★</span><i><i style={{ width: `${c / all.length * 100}%` }} /></i><span>{c}</span></div>
        })}</div>
      </div>
      {total > 2 && <div style={{ margin: '0 0 14px' }}><Chips options={[['top', 'Most liked'], ['new', 'Newest'], ['high', 'Highest'], ['low', 'Lowest']]} value={order} onChange={setOrder} /></div>}
      <div className="qs">{shown.map(r => <ReviewCard key={`${r.id}${r.content}${r.rating}`} review={r} />)}</div>
      {!total && <p className="sub">People have rated it, but nobody has written about it yet.</p>}
      {total > count && <button className="btn s" style={{ marginTop: 14 }} onClick={() => setCount(c => c + 12)}>Show more reviews ({total - count} left)</button>}
    </>
  )
}
