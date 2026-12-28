'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { FORMATS, saveReview } from '@/lib/db'
import { Chips, Problem } from './ui'

export default function RatePanel({ movie, mine, onSaved }) {
  const { user, ready } = useAuth()
  const [text, setText] = useState(mine?.content ?? '')
  const [spoiler, setSpoiler] = useState(mine?.spoiler ?? false)
  const [state, setState] = useState({})

  if (!movie.canRate) return <p className="lab">You can rate it once it’s out.</p>
  if (!user) return <p className="lab"><Link href="/login" style={{ textDecoration: 'underline' }}>Sign in</Link> to rate it.</p>

  async function save(changes, done) {
    if (state.busy) return
    setState({ busy: true })
    try {
      await saveReview({ user, movie, mine, changes, ready })
      setState({ done })
      onSaved()
    } catch (e) { setState({ error: e.message }) }
  }

  return (
    <div>
      <p className="lab">{mine ? 'Your rating. Tap to change it.' : 'Rate it'}</p>
      <div className="rate">
        {[1, 2, 3, 4, 5].map(i => <button key={i} type="button" className={i <= (mine?.rating ?? 0) ? 'on' : ''} disabled={state.busy} aria-label={`${i} ${i === 1 ? 'star' : 'stars'}`} onClick={() => save({ rating: i })}>★</button>)}
      </div>
      {mine && <>
        {ready && <>
          <p className="lab" style={{ marginBottom: 8 }}>How did you see it?</p>
          <Chips options={FORMATS.map(f => [f, f])} value={mine.seen_format} onChange={f => save({ seen_format: f === mine.seen_format ? null : f })} />
          <label className="ck"><input type="checkbox" checked={!!mine.rewatch} onChange={e => save({ rewatch: e.target.checked })} />This was a rewatch</label>
        </>}
        <form onSubmit={e => { e.preventDefault(); save({ content: text.trim(), spoiler }, 'Saved.') }}>
          <label htmlFor="review">What did you think?</label>
          <textarea id="review" rows={4} value={text} onChange={e => setText(e.target.value)} />
          <label className="ck"><input type="checkbox" checked={spoiler} onChange={e => setSpoiler(e.target.checked)} />This gives something away, so blur it</label>
          <button className="btn" disabled={state.busy}>Save review</button>
        </form>
      </>}
      {state.done && <p role="status" style={{ marginTop: 12 }}>{state.done}</p>}
      <Problem>{state.error}</Problem>
    </div>
  )
}
