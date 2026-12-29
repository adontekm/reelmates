'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Name } from '@/context/OnlineContext'
import { nameOf } from '@/lib/groups'
import Safety from './Safety'
import { Dialog, Poster } from './ui'

// A poster with a friend's handwritten note stuck on it. Tapping the note opens it.
export default function FriendNote({ review: r, movie, big, onReported }) {
  const [open, setOpen] = useState(false)
  const name = nameOf(r.profiles)
  return (
    <div className={`np ${big ? 'big' : ''}`}>
      <Poster movie={movie}>{big && movie.title}</Poster>
      <button className="nb-n" aria-label={`Note from ${name} about ${movie.title}`} onClick={() => setOpen(true)}>{r.spoiler ? 'Spoiler! Tap to read' : r.note}<span>{name}</span></button>
      {open && (
        <Dialog title={movie.title} onClose={() => setOpen(false)}>
          <p className="sub"><Name person={r.profiles} /> left a note</p>
          <p className="big-n">{r.note}</p>
          <div className="acts"><Link className="btn" href={`/movie/${movie.id}`}>See the movie</Link><Safety label="Report or block" what="note" id={r.id} uid={r.author_id} person={r.profiles} onReported={onReported} /></div>
        </Dialog>
      )}
    </div>
  )
}
