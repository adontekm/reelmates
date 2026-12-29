'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { NOTE_MAX, saveReview } from '@/lib/db'
import { addMeme, dropMeme, memeUrl } from '@/lib/memes'
import { Chips, Problem } from './ui'

// What the box asks, by how many stars they gave.
const SAY = { 1: 'What went wrong?', 2: 'What didn’t work?', 3: 'What held it back?', 4: 'What did you love?', 5: 'Go on, tell everyone why.' }

export default function RatePanel({ movie, mine, onSaved }) {
  const { user, ready } = useAuth()
  const [text, setText] = useState(mine?.content ?? '')
  const [note, setNote] = useState(mine?.note ?? '')
  const [spoiler, setSpoiler] = useState(mine?.spoiler ?? false)
  const [meme, setMeme] = useState(mine?.meme ? { url: memeUrl(mine.meme) } : null) // { url, file } while it's still only here
  const pick = useRef(null)
  const [state, setState] = useState({})
  useEffect(() => () => { if (meme?.file) URL.revokeObjectURL(meme.url) }, [meme])
  const [more, setMore] = useState(false)

  if (!movie.canRate) return <p className="lab">You can rate it once it’s out.</p>
  if (!user) return <p className="lab"><Link href="/login" style={{ textDecoration: 'underline' }}>Sign in</Link> to rate it.</p>

  // Only formats this film really came out in. One they saved earlier always stays visible.
  const { main, more: rare } = movie.formats
  const seen = mine?.seen_format
  const shown = more ? [...main, ...rare] : main
  const formats = seen && !shown.includes(seen) ? [...shown, seen] : shown

  const changed = text.trim() !== (mine?.content ?? '') || spoiler !== (mine?.spoiler ?? false) || note.trim() !== (mine?.note ?? '') || !!meme?.file || (!meme && !!mine?.meme)

  async function save(changes, done) {
    if (state.busy) return
    setState({ busy: true })
    try {
      await saveReview({ user, movie, mine, changes, ready })
      setState({ done })
      onSaved()
    } catch (e) { setState({ error: e.message }) }
  }

  function add(file) {
    if (!file?.type.startsWith('image/')) return
    setState({}); setMeme({ file, url: URL.createObjectURL(file) })
  }
  async function post(e) {
    e.preventDefault()
    if (state.busy) return
    setState({ busy: true })
    let path
    try {
      if (meme?.file) path = await addMeme(user, meme.file)
      const old = mine.meme
      await saveReview({ user, movie, mine, ready, changes: { content: text.trim(), spoiler, ...(note.trim() !== (mine.note ?? '') ? { note: note.trim() || null } : {}), ...(path ? { meme: path } : !meme && old ? { meme: null } : {}) } })
      if (old && (path || !meme)) dropMeme(old)
      if (path) setMeme({ url: memeUrl(path) })
      setState({ done: text.trim() || meme ? 'Posted. It’s first on the wall below.' : 'Saved.' })
      onSaved()
    } catch (err) { if (path) dropMeme(path); setState({ error: err.message }) }
  }

  return (
    <div>
      <p className="lab">{mine ? 'Your rating. Tap to change it.' : 'Rate it'}</p>
      <div className="rate">
        {[1, 2, 3, 4, 5].map(i => <button key={i} type="button" className={i <= (mine?.rating ?? 0) ? 'on' : ''} disabled={state.busy} aria-label={`${i} ${i === 1 ? 'star' : 'stars'}`} onClick={() => save({ rating: i })}>★</button>)}
      </div>
      {mine && <form className="say" onSubmit={post}>
        <textarea aria-label="Your review" rows={3} placeholder={SAY[mine.rating]} value={text} onChange={e => setText(e.target.value)} onPaste={e => { const f = [...e.clipboardData.files].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); add(f) } }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {meme && <div className="mm-p"><img src={meme.url} alt="The picture on your review" /><button type="button" aria-label="Take the picture off" onClick={() => setMeme(null)}>×</button></div>}
        <input ref={pick} type="file" accept="image/*" hidden onChange={e => { add(e.target.files[0]); e.target.value = '' }} />
        {(text.trim() || meme) && <label className="ck"><input type="checkbox" checked={spoiler} onChange={e => setSpoiler(e.target.checked)} />This gives something away, so blur it</label>}
        <div className="say-b">
          <button className="btn" disabled={state.busy || !changed}>{state.busy ? 'Posting' : mine.said ? 'Update' : 'Post'}</button>
          <button type="button" className="btn s" disabled={state.busy} onClick={() => pick.current.click()}>{meme ? 'Swap the meme' : 'Add a meme'}</button>
        </div>
        <details className="det">
          <summary>How you saw it, and a note for friends</summary>
          {ready && <>
            <Chips options={formats.map(f => [f, f])} value={seen} onChange={f => save({ seen_format: f === seen ? null : f })} />
            {!more && rare.some(f => !formats.includes(f)) && <button type="button" className="lnk" onClick={() => setMore(true)}>Saw it in a different format</button>}
            <label className="ck"><input type="checkbox" checked={!!mine.rewatch} onChange={e => save({ rewatch: e.target.checked })} />This was a rewatch</label>
          </>}
          <label htmlFor="note">Leave a note for your friends</label>
          <input id="note" className="pen" maxLength={NOTE_MAX} autoComplete="off" placeholder="Sit near the back. Trust me." value={note} onChange={e => setNote(e.target.value)} />
          <p className="ct"><span>Your followers see it on the poster.</span><span>{NOTE_MAX - note.length} left</span></p>
          {note.trim() !== (mine.note ?? '') && <button className="btn s" disabled={state.busy}>Save note</button>}
        </details>
      </form>}
      {state.done && <p role="status" style={{ marginTop: 12 }}>{state.done}</p>}
      <Problem>{state.error}</Problem>
    </div>
  )
}
