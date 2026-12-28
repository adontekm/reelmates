'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { saveProfile } from '@/lib/auth'
import { run } from '@/lib/db'
import { api } from '@/lib/movies'
import { GENRES, genreIds, genresOf } from '@/lib/taste'
import { takeInvite } from '@/lib/groups'
import { Chips, Loading, MoviePicker, Poster, Problem } from '@/components/ui'

// They picked a username at signup, so only ask again if it's missing or someone else got it.
function FinishProfile() {
  const { user, refreshProfile } = useAuth()
  const [name, setName] = useState(user.user_metadata?.full_name ?? '')
  const [username, setUsername] = useState(user.user_metadata?.username ?? '')
  const [ask, setAsk] = useState(!username)
  const [state, setState] = useState({})
  async function save(e) {
    e.preventDefault()
    setState({ busy: true })
    try { await saveProfile(user, username, name); await refreshProfile() } catch (err) {
      if (/username/i.test(err.message)) setAsk(true)
      setState({ error: err.message })
    }
  }
  return (
    <div className="auth">
      <h1>What’s your name?</h1>
      <p className="sub" style={{ marginTop: 14 }}>{ask ? 'This is how people will see you.' : <>You’re in as <b>{username}</b>. Your name shows next to it.</>}</p>
      <form onSubmit={save}>
        <label htmlFor="name">Full name</label><input id="name" required autoFocus maxLength={60} autoComplete="name" value={name} onChange={e => setName(e.target.value)} />
        {ask && <><label htmlFor="username">Username</label><input id="username" required maxLength={24} autoCapitalize="none" spellCheck={false} value={username} onChange={e => setUsername(e.target.value)} /></>}
        <Problem>{state.error}</Problem>
        <button className="btn" disabled={state.busy}>Next</button>
      </form>
    </div>
  )
}

// Signed out here usually means the email link was opened in another browser: it confirms them but can't sign them in.
function SignedOut() {
  const params = typeof window === 'undefined' ? '' : window.location.search + window.location.hash
  const [title, text] = /error/.test(params) ? ['That link has expired', 'If you already confirmed, just log in. If not, logging in lets you send a new link.']
    : /code=/.test(params) ? ['Your email is confirmed', 'Log in to finish setting up.'] : ['Log in to finish', 'Then we’ll ask what you like to watch.']
  return <div className="auth"><h1>{title}</h1><p style={{ marginTop: 14 }}>{text}</p><Link className="btn" href="/login">Log in</Link><Link className="lnk" href="/signup">Make an account</Link></div>
}

export default function WelcomePage() {
  const { user, profile, loading, needsProfile, ready, refreshProfile } = useAuth()
  const router = useRouter()
  const [picked, setPicked] = useState(null)
  const [step, setStep] = useState(1)
  const [chosen, setChosen] = useState(null)
  const [searching, setSearching] = useState(false)
  const [state, setState] = useState({})
  const genres = picked ?? genresOf(user)
  const favorites = chosen ?? profile?.favorites ?? []
  const films = useData(step === 2 ? `welcome-${genres}` : null, () => api('genre', { ids: genreIds(genres) }))

  if (loading) return <Loading />
  if (!user) return <SignedOut />
  if (needsProfile) return <FinishProfile />
  if (!profile) return <Loading />

  async function saveGenres() {
    setState({ busy: true })
    const { error } = await supabase.auth.updateUser({ data: { genres } })
    if (error) return setState({ error: error.message })
    setState({})
    if (!ready) return router.push(takeInvite() ?? '/for-you')
    setStep(2); window.scrollTo(0, 0)
  }
  function toggle({ id, title, poster }) {
    const on = favorites.some(f => f.id === id)
    if (!on && favorites.length === 4) return setState({ error: 'That’s four. Tap one again to swap it out.' })
    setState({})
    setChosen(on ? favorites.filter(f => f.id !== id) : [...favorites, { id, title, poster }])
  }
  async function finish() {
    setState({ busy: true })
    try {
      const rows = await run(supabase.from('profiles').update({ favorites }).eq('id', user.id).select('id'))
      if (!rows.length) throw new Error('Your favorites could not be saved.')
      await refreshProfile()
      router.push(takeInvite() ?? '/for-you')
    } catch (e) { setState({ error: e.message }) }
  }

  const shown = [...favorites, ...(films.data ?? []).filter(m => !favorites.some(f => f.id === m.id))]
  return (
    <div className="wel g">
      {step === 1 ? <>
        <h1>What do you like to watch?</h1>
        <p className="sub" style={{ marginTop: 10 }}>Pick at least three. We use them for your picks, your questions and the groups you see first.</p>
        <Chips options={Object.keys(GENRES).map(g => [g, g])} value={genres} onChange={g => setPicked(p => { const now = p ?? genresOf(user); return now.includes(g) ? now.filter(x => x !== g) : [...now, g] })} />
        <Problem>{state.error}</Problem>
        <div className="go"><button className="btn" disabled={genres.length < 3 || state.busy} onClick={saveGenres}>Next</button><span className="sub">{genres.length < 3 ? `${3 - genres.length} more` : `${genres.length} picked`}</span></div>
      </> : <>
        <h1>Now your four favorites</h1>
        <p className="sub" style={{ marginTop: 10 }}>They go at the top of your profile. You can change them any time. <button className="lnk" onClick={() => setSearching(true)}>Search for a film</button></p>
        <Problem>{state.error ?? films.error}</Problem>
        {films.loading ? <Loading /> : <div className="pick">{shown.map(m => <div key={m.id} style={{ position: 'relative' }}><Poster movie={m} onPick={toggle} on={favorites.some(f => f.id === m.id)} /></div>)}</div>}
        <div className="go"><button className="btn" disabled={state.busy || !favorites.length} onClick={finish}>Done</button><span className="sub">{favorites.length} of 4</span><button className="lnk" onClick={() => router.push(takeInvite() ?? '/for-you')}>Skip</button></div>
        {searching && <MoviePicker title="Find a favorite" start={films.data} onPick={m => { toggle(m); setSearching(false) }} onClose={() => setSearching(false)} />}
      </>}
    </div>
  )
}
