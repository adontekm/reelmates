'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { nameOf } from '@/lib/groups'
import { useAuth } from './AuthContext'

const OnlineContext = createContext(null)
const EVERY = 60e3 // The database counts someone as gone after two and a half minutes without a word.

// Tells the database you're here once a minute, and learns who else is. Someone who turned it off, blocked you, or has
// a private page you don't follow is never in the answer, so they look like everyone else who's away.
export function OnlineProvider({ children }) {
  const { user, profile } = useAuth()
  const [here, setHere] = useState(null)
  const id = profile && user?.id
  useEffect(() => {
    if (!id) return
    let live = true
    const ask = () => { if (!document.hidden) supabase.rpc('im_here').then(({ data, error }) => live && setHere(error ? null : new Set(data))) }
    ask()
    const timer = setInterval(ask, EVERY)
    document.addEventListener('visibilitychange', ask)
    window.addEventListener('rm-online', ask)
    return () => { live = false; clearInterval(timer); document.removeEventListener('visibilitychange', ask); window.removeEventListener('rm-online', ask) }
  }, [id])
  return <OnlineContext.Provider value={id ? here : null}>{children}</OnlineContext.Provider>
}

// Green when they're on the site, dull when they're not. Nothing at all if you're signed out.
export function Dot({ person }) {
  const here = useContext(OnlineContext)
  if (!here || !person?.username) return null
  const on = here.has(person.username)
  return <span className={`dot-o ${on ? 'on' : ''}`} role="img" aria-label={on ? 'Online' : 'Offline'} title={on ? 'Online now' : 'Offline'} />
}
export const Name = ({ person }) => <span className="nm">{nameOf(person)}<Dot person={person} /></span>
