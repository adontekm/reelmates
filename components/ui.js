'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { api, image } from '@/lib/movies'
import { photoUrl } from '@/lib/people'
import { useData } from '@/lib/useData'

// TMDB already serves every size we need, so next/image would only add a second resize.
export function Img({ path, size, alt = '', ...rest }) {
  if (!path) return null
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={image(path, size)} alt={alt} loading="lazy" {...rest} />
}

// A wide still from a movie. Shows nothing until it's found, and the poster if there isn't one.
export function Still({ movie, size = 'w780' }) {
  const full = useData(`movie-${movie.id}`, () => api('movie', { id: movie.id }), true)
  if (full.loading) return null
  return <Img path={full.data?.backdrop ?? movie.poster} size={full.data?.backdrop ? size : 'w780'} loading="eager" />
}

export function Poster({ movie, big, onPick, on, children }) {
  const inside = <>
    {movie.poster ? <Img path={movie.poster} size={big ? 'w780' : 'w500'} /> : <span className="none">{movie.title}</span>}
    {children && <span className="cap">{children}</span>}
  </>
  const props = { className: `po ${big ? 'big' : ''}`, 'aria-label': movie.title }
  return onPick
    ? <button type="button" {...props} aria-pressed={on} data-on={on} onClick={() => onPick(movie)}>{inside}</button>
    : <Link {...props} href={`/movie/${movie.id}`}>{inside}</Link>
}

export const Stars = ({ n }) => (
  <span className="st" role="img" aria-label={`${n} out of 5 stars`}>{'★'.repeat(n)}<i>{'★'.repeat(5 - n)}</i></span>
)

const COLORS = ['#f2b59a', '#e9cf8e', '#c9cfa6', '#ddb7c4', '#bfd0cc', '#e3c4a4']
export const colorOf = person => COLORS[[...(person?.username ?? '')].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length]
export function Avatar({ person }) {
  const name = person?.full_name || person?.username || '?'
  const color = colorOf(person)
  return <span className="av" title={name} style={{ background: color }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {person?.avatar_url ? <img src={photoUrl(person.avatar_url)} alt="" loading="lazy" /> : name[0].toUpperCase()}
  </span>
}
export const Avatars = ({ people }) => <span className="avs">{people.slice(0, 5).map((p, i) => <Avatar key={p?.username ?? i} person={p} />)}</span>

export function Spoiler({ children }) {
  const [open, setOpen] = useState(false)
  if (open) return children
  return <button type="button" className="spo" onClick={() => setOpen(true)} aria-label="Spoiler. Tap to show"><span aria-hidden="true">{children}</span></button>
}

export const Strip = ({ children }) => <div className="strip">{children}</div>
export const Tile = ({ movie, sub, children }) => <div><Poster movie={movie} /><h3>{movie.title}</h3>{sub && <p className="sub">{sub}</p>}{children}</div>
export const Problem = ({ children }) => children ? <p className="err" role="alert">{children}</p> : null
export const Loading = () => <p className="load g" role="status">Loading</p>

export function Chips({ options, value, onChange }) {
  const on = v => (Array.isArray(value) ? value.includes(v) : value === v)
  return <div className="cs">{options.map(([v, label]) => <button type="button" key={v} aria-pressed={on(v)} onClick={() => onChange(v)}>{label}</button>)}</div>
}

export function Dialog({ title, onClose, children, sheet }) {
  const ref = useRef(null)
  // Lets it slide away before it closes.
  function shut() {
    const d = ref.current
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return d.close()
    d.classList.add('bye')
    setTimeout(() => d.close(), 190)
  }
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal() }, [])
  return (
    <dialog ref={ref} className={sheet ? 'sheet' : undefined} aria-label={title} onClose={onClose} onCancel={e => { if (e.target === ref.current) { e.preventDefault(); shut() } }} onClick={e => e.target === ref.current && shut()}>
      <button className="x" type="button" aria-label="Close" onClick={shut}>×</button>
      <div className="dt"><h2 style={{ paddingRight: 50 }}>{title}</h2>{children}</div>
    </dialog>
  )
}

// Runs a search a moment after typing stops, and ignores answers that arrive late.
export function useSearch(text) {
  const [state, setState] = useState({ q: '' })
  const q = text.trim()
  useEffect(() => {
    if (q.length < 2) return
    let live = true
    const timer = setTimeout(() => api('search', { q }).then(
      r => live && setState({ q, ...r }),
      e => live && setState({ q, films: [], people: [], error: e.message })
    ), 250)
    return () => { live = false; clearTimeout(timer) }
  }, [q])
  return q.length < 2 ? { films: null, people: [], lead: null } : { films: state.films ?? null, people: state.people ?? [], lead: state.lead ?? null, more: state.more && state.q === q, error: state.error, searching: state.q !== q }
}

export function MoviePicker({ title, start = [], onPick, onClose }) {
  const [text, setText] = useState('')
  const { films, lead, error } = useSearch(text)
  // Typing someone's name brings up their films first.
  const list = films ? [...new Map([...(lead?.films ?? []), ...films].map(m => [m.id, m])).values()] : start
  return (
    <Dialog title={title} onClose={onClose}>
      <input className="sr" style={{ fontSize: 28 }} type="search" autoFocus aria-label="Find a movie" placeholder="Find a movie" value={text} onChange={e => setText(e.target.value)} />
      <Problem>{error}</Problem>
      {!films && !list.length && !text && <p className="load" role="status">Finding some to start with</p>}
      <div className="pick">{list.slice(0, 24).map(m => <Poster key={m.id} movie={m} onPick={onPick} />)}</div>
      {films && !list.length && !error && <p className="sub">No match.</p>}
    </Dialog>
  )
}
