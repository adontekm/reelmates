'use client'

import Link from 'next/link'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { run } from '@/lib/db'
import { nameOf } from '@/lib/groups'
import { Dialog, Poster, Problem } from './ui'

// A poster with a friend's handwritten note stuck on it. Tapping the note opens it.
export default function FriendNote({ review: r, movie, big, onReported }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const name = nameOf(r.profiles)
  async function report() {
    try { await run(supabase.from('note_reports').insert({ review_id: r.id, reporter_id: user.id, note: r.note }).select('review_id')); onReported() } catch { setError('That report didn’t send. Try again.') }
  }
  return (
    <div className={`np ${big ? 'big' : ''}`}>
      <Poster movie={movie}>{big && movie.title}</Poster>
      <button className="nb-n" aria-label={`Note from ${name} about ${movie.title}`} onClick={() => setOpen(true)}>{r.spoiler ? 'Spoiler! Tap to read' : r.note}<span>{name}</span></button>
      {open && (
        <Dialog title={movie.title} onClose={() => setOpen(false)}>
          <p className="sub">{name} left a note</p>
          <p className="big-n">{r.note}</p>
          <Problem>{error}</Problem>
          <div className="acts"><Link className="btn" href={`/movie/${movie.id}`}>See the movie</Link><button className="btn s" onClick={report}>Report note</button></div>
        </Dialog>
      )}
    </div>
  )
}
