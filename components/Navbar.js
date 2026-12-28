'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { leave } from '@/lib/auth'
import { Avatar, Img } from './ui'

function flipTheme() {
  const root = document.documentElement
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
  try { localStorage.rmTheme = root.dataset.theme } catch {}
}

// Your picture and username, with everything about your account behind them.
function Account({ profile, path }) {
  const [openOn, setOpenOn] = useState(null)
  const box = useRef(null)
  const open = openOn === path // Going to another page closes it.
  useEffect(() => {
    if (!open) return
    const away = e => { if (!box.current.contains(e.target)) setOpenOn(null) }
    const esc = e => { if (e.key === 'Escape') { setOpenOn(null); box.current.querySelector('button').focus() } }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [open])
  const close = () => setOpenOn(null)

  return (
    <div className="acct" ref={box}>
      <button className="who" aria-expanded={open} aria-label={`Your account, ${profile.username}`} onClick={() => setOpenOn(open ? null : path)}>
        <Avatar person={profile} /><span>{profile.username}</span>
      </button>
      {open && (
        <div className="menu">
          <Link className="mine" href={`/profile/${profile.username}`} onClick={close}>
            <span>Your profile</span>
            {profile.favorites?.length > 0 && <span className="favs">{profile.favorites.map(f => <Img key={f.id} path={f.poster} size="w185" alt={f.title} />)}</span>}
          </Link>
          <Link href="/settings" onClick={close}>Settings</Link>
          <Link href="/leaderboard" onClick={close}>Leaderboard</Link>
          <button onClick={flipTheme}>Light or dark</button>
          <button className="out-b" onClick={leave}>Sign out</button>
        </div>
      )}
    </div>
  )
}

export default function Navbar() {
  const { user, profile, loading, needsProfile, ready, points } = useAuth()
  const path = usePathname()
  const router = useRouter()
  useEffect(() => { if (needsProfile && path !== '/welcome') router.replace('/welcome') }, [needsProfile, path, router])
  const me = profile ? `/profile/${profile.username}` : user ? '/welcome' : '/login'
  const here = href => (href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined
  const links = [['/for-you', 'For you'], ['/outings', 'Outings'], ['/groups', 'Groups'], ['/search', 'Search']]
  const tabs = [['/', 'Home'], ['/for-you', 'For you'], ['/outings', 'Outings'], ['/groups', 'Groups'], [me, user ? 'You' : 'Log in']]

  return (
    <>
      <header className="g">
        <Link className="logo" href="/">reelmates</Link>
        {links.map(([href, label]) => <Link key={label} className="nav" href={href} aria-current={here(href)}>{label}</Link>)}
        <span className="sp" />
        <Link className="th sm" href="/search" aria-label="Search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7" /><path d="m16 16 5.5 5.5" /></svg>
        </Link>
        {!user && (
          <button className="th" onClick={flipTheme} aria-label="Switch between light and dark mode" title="Light or dark">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 2.5a9.5 9.5 0 0 1 0 19z" fill="currentColor" /></svg>
          </button>
        )}
        {!loading && !user && <><Link className="nav in" href="/login">Log in</Link><Link className="btn" href="/signup">Sign up</Link></>}
        {profile && points !== null && <Link className="pts" href="/leaderboard" aria-label={`${points} points. See the leaderboard`}><b>{points}</b> <span>{points === 1 ? 'point' : 'points'}</span></Link>}
        {user && <Link className="btn rv" href="/search">Rate a movie</Link>}
        {profile && <Account profile={profile} path={path} />}
      </header>
      {ready === false && user && (
        <p className="setup">Chat, private groups, favorites and points turn on after the database update in <b>supabase/migrations</b> is run.</p>
      )}
      <nav className="tabs" aria-label="Main">
        {tabs.map(([href, label]) => <Link key={label} href={href} aria-current={here(href)}>{label}</Link>)}
      </nav>
    </>
  )
}
