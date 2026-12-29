'use client'

import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { addBlock, feedFor, keepLikes } from '@/lib/feed'
import { fromRow } from '@/lib/movies'
import FriendNote from './FriendNote'
import ReviewCard from './ReviewCard'
import { FriendTicket } from './Ticket'
import { Poster, Problem } from './ui'

function Block({ block: b, reported, reload }) {
  const [lead, ...rest] = b.films
  const wide = b.wide.map(([kind, r]) => (kind === 'ticket' ? <FriendTicket key={r.id} review={r} /> : <ReviewCard key={r.id} review={r} onLikes={likes => keepLikes(r, likes)} />))
  const films = rest.map(m => <Poster key={m.id} movie={m} />)
  // The big one swaps sides from block to block.
  return (
    <div className={`wall ${b.id % 2 ? 'flip' : ''}`}>
      {lead && <Poster movie={lead} big>{lead.title}</Poster>}
      {films.slice(0, 2)}{wide[0]}{b.note && (reported.includes(b.note.id) ? <Poster movie={fromRow(b.note)} /> : <FriendNote review={b.note} movie={fromRow(b.note)} onReported={reload} />)}{films.slice(2, 5)}{wide[1]}{films.slice(5, 7)}{wide.slice(2)}{films.slice(7)}
    </div>
  )
}

// Loads another block shortly before they reach the bottom, for as long as they keep scrolling.
export default function Feed({ id, ctx, onReported }) {
  const store = feedFor(id)
  const [count, setCount] = useState(store.blocks.length)
  const [state, setState] = useState({})
  const end = useRef(null)
  const latest = useRef(ctx)
  const busy = useRef(false)
  useEffect(() => { latest.current = ctx })

  const more = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    try {
      const added = await addBlock(store, latest.current)
      setState(added ? {} : { done: true })
      setCount(store.blocks.length)
    } catch (e) { setState({ error: e.message }) } finally { busy.current = false }
  }, [store])

  // Watches again after every block, in case the new one didn't fill the screen.
  useEffect(() => {
    if (state.done || state.error) return
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) more() }, { rootMargin: '1400px' })
    seen.observe(end.current)
    return () => seen.disconnect()
  }, [more, count, state.done, state.error])

  return (
    <section className="feed" aria-label="More for you">
      {store.blocks.slice(0, count).map(b => <Fragment key={b.id}><Block block={b} reported={ctx.reported} reload={onReported} /></Fragment>)}
      <div ref={end} className="g">
        {state.error ? <><Problem>{state.error}</Problem><button className="btn s" onClick={() => setState({})}>Try again</button></> : state.done ? <p className="sub">That’s everything. Go watch something.</p> : <p className="load" role="status">Loading more</p>}
      </div>
    </section>
  )
}
