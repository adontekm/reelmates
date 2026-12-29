'use client'

import { useState } from 'react'
import { memeUrl } from '@/lib/memes'
import { nameOf } from '@/lib/groups'
import { Dialog } from './ui'

// The picture or GIF on a review. Tapping it opens it full size, unless it's hidden as a spoiler.
export default function Meme({ review: r }) {
  const [open, setOpen] = useState(false)
  const src = memeUrl(r.meme), alt = `Picture ${nameOf(r.profiles)} added about ${r.movie_title}`
  const tap = r.spoiler ? {} : { role: 'button', tabIndex: 0, onClick: () => setOpen(true), onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(true) } } }
  /* eslint-disable @next/next/no-img-element */
  return <>
    <img className="mm" src={src} alt={alt} loading="lazy" {...tap} />
    {open && <Dialog title={r.movie_title} onClose={() => setOpen(false)}><img className="mm-x" src={src} alt={alt} /></Dialog>}
  </>
}
