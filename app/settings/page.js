'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { changeEmail, checkPassword, deleteAccount, enterCode, setPassword, startTwoStep, stopTwoStep, twoStep } from '@/lib/auth'
import { useData } from '@/lib/useData'
import { run } from '@/lib/db'
import { supabase } from '@/lib/supabase'
import { nameOf } from '@/lib/groups'
import { myBlocks, unblock } from '@/lib/safety'
import Favorites from '@/components/Favorites'
import GenreForm from '@/components/GenreForm'
import ProfileForm from '@/components/ProfileForm'
import { CodeField } from '@/components/TwoStep'
import { Avatar, Loading, Problem } from '@/components/ui'

const Row = ({ title, value, children, open }) => (
  <details name="settings" open={open}><summary><b>{title}</b><span>{value}</span></summary><div>{children}</div></details>
)

// A small form that runs `save`, then shows what happened.
function Form({ button, save, children, bad }) {
  const [state, setState] = useState({})
  async function submit(e) {
    e.preventDefault()
    const form = e.currentTarget
    setState({ busy: true })
    try { const done = await save(Object.fromEntries(new FormData(form))); form.reset(); setState({ done }) } catch (err) { setState({ error: err.message }) }
  }
  return (
    <form onSubmit={submit}>
      {children}
      <Problem>{state.error}</Problem>{state.done && <p role="status" style={{ marginTop: 14 }}><b>{state.done}</b></p>}
      <button className={`btn ${bad ? 'bad' : ''}`} disabled={state.busy}>{button}</button>
    </form>
  )
}
const Password = ({ name = 'password', label = 'Current password', fresh }) => <label>{label}<input name={name} type="password" required minLength={fresh ? 8 : undefined} autoComplete={fresh ? 'new-password' : 'current-password'} /></label>

function TwoStepSetup({ user, factor, reload }) {
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  if (factor) return (
    <Form key="off" button="Turn off" save={async f => { await checkPassword(user.email, f.password); await stopTwoStep(factor.id); reload() }}>
      <p className="sub">You enter a code from your phone each time you log in. Turning this off means your password alone gets someone in.</p><Password />
    </Form>
  )
  if (!setup) return (
    <Form key="on" button="Turn on" save={async f => { await checkPassword(user.email, f.password); setSetup(await startTwoStep()) }}>
      <p className="sub">Even if someone learns your password, they can’t get in without your phone. You’ll need an authenticator app, like Google Authenticator or the iPhone’s Passwords app.</p><Password />
    </Form>
  )
  return (
    <Form key="code" button="Finish" save={async () => { await enterCode(setup.id, code); reload() }}>
      <p>1. Scan this with your authenticator app.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="qr" src={setup.picture} alt="Code to scan with your authenticator app" />
      <p>On your phone already? Type this key into the app instead: <code>{setup.key}</code></p>
      <p style={{ marginTop: 10 }}><b>Save that key somewhere safe.</b> If you lose your phone, it’s how you get back in.</p>
      <label htmlFor="code">2. Type the 6-digit code it shows</label><CodeField value={code} onChange={setCode} />
    </Form>
  )
}

// Saves as soon as it's switched.
function Privacy({ user, profile, refreshProfile }) {
  const [state, setState] = useState({})
  async function flip(e) {
    const on = e.target.checked
    setState({ busy: true })
    try { await run(supabase.from('profiles').update({ is_private: on }).eq('id', user.id).select('id').single()); await refreshProfile(); setState({}) } catch (err) { setState({ error: err.message }) }
  }
  return (
    <>
      <label className="swi"><span><b>Private page</b></span><input type="checkbox" role="switch" checked={!!profile.is_private} disabled={state.busy} onChange={flip} /></label>
      <p className="sub">{profile.is_private ? 'People have to ask before they can follow you. Only your followers see your tickets, reviews and notes.' : 'Anyone can follow you and see your tickets and reviews.'} Your pass and four favorites always show.</p>
      <p className="sub" style={{ marginTop: 10 }}>Either way, only friends can open your followers and following. You’re friends when you follow each other.</p>
      <Problem>{state.error}</Problem>
    </>
  )
}

// The green dot by your name.
function Online({ user }) {
  const row = useData(`online-${user.id}`, () => run(supabase.from('presence').select('hidden').eq('user_id', user.id).maybeSingle()))
  const [state, setState] = useState({})
  const on = state.on ?? !row.data?.hidden
  async function flip(e) {
    const yes = e.target.checked
    setState({ on: yes, busy: true })
    try { await run(supabase.rpc('show_online', { yes })); setState({ on: yes }); window.dispatchEvent(new Event('rm-online')) } catch (err) { setState({ on: !yes, error: err.message }) }
  }
  return <>
    <label className="swi"><span><b>Show when I’m online</b></span><input type="checkbox" role="switch" checked={on} disabled={row.loading || state.busy} onChange={flip} /></label>
    <p className="sub">Puts a green dot by your name while you’re here. Nobody can see when you were last on.</p>
    <Problem>{state.error}</Problem>
  </>
}

function Blocked({ user }) {
  const list = useData(`blocked-${user.id}`, myBlocks)
  const [error, setError] = useState('')
  async function undo(p) { try { setError(''); await unblock(user.id, p.id); list.reload() } catch (e) { setError(e.message) } }
  return <>
    <h3 className="ih">People you blocked</h3>
    <Problem>{error || list.error}</Problem>
    {list.data?.length ? <ul className="gm">{list.data.map(p => <li key={p.id}><div><Avatar person={p} /><span style={{ flex: 1 }}><b>{nameOf(p)}</b><small>@{p.username}</small></span><button className="btn s bl-u" onClick={() => undo(p)}>Unblock</button></div></li>)}</ul> : !list.loading && <p className="sub">Nobody. You can block someone from their page or anything they post.</p>}
  </>
}

export default function SettingsPage() {
  const { user, profile, loading, refreshProfile } = useAuth()
  const router = useRouter()
  const step = useData(user ? `two-step-${user.id}` : null, twoStep)
  if (loading || (user && !profile)) return <Loading />
  if (!user) return <div className="auth"><h1>Settings</h1><Link className="btn" href="/login">Log in first</Link></div>

  return (
    <div className="auth set">
      <h1>Settings</h1>
      <Row title="Profile" value={profile.username} open>
        <ProfileForm profile={profile} onSaved={async username => { await refreshProfile(); router.push(`/profile/${username}`) }} />
      </Row>
      <Row title="Genres" value={profile.genres?.join(', ')}><GenreForm /></Row>
      <Row title="Four favorites" value={`${profile.favorites?.length ?? 0} of 4`}><Favorites profile={profile} own /></Row>
      <Row title="Privacy" value={profile.is_private ? 'Private' : 'Open'}><Privacy user={user} profile={profile} refreshProfile={refreshProfile} /><Online user={user} /><Blocked user={user} /></Row>
      <Row title="Email" value={user.email}>
        <Form button="Change email" save={async f => { await checkPassword(user.email, f.password); await changeEmail(f.email); return `Check ${f.email} and ${user.email}, and tap the link in each. Your email changes after that.` }}>
          <label>New email<input name="email" type="email" required autoComplete="email" /></label><Password />
        </Form>
      </Row>
      <Row title="Password">
        <Form button="Change password" save={async f => { await checkPassword(user.email, f.password); await setPassword(f.next); return 'Your password is changed.' }}>
          <Password /><Password name="next" label="New password, at least 8 characters" fresh />
        </Form>
      </Row>
      <Row title="2-step sign-in" value={step.data ? 'On' : step.loading ? '' : 'Off'}>
        {step.error ? <Problem>{step.error}</Problem> : !step.loading && <TwoStepSetup user={user} factor={step.data} reload={step.reload} />}
      </Row>
      <Row title="Delete account">
        <Form bad button="Delete my account forever" save={async f => { await checkPassword(user.email, f.password); await deleteAccount(profile.avatar_url) }}>
          <p>This deletes your profile, reviews, messages and points right away. It can’t be undone. Groups and outings you started pass to someone else in them.</p><Password />
        </Form>
      </Row>
    </div>
  )
}
