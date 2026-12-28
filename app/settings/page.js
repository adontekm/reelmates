'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { changeEmail, checkPassword, deleteAccount, enterCode, setPassword, startTwoStep, stopTwoStep, twoStep } from '@/lib/auth'
import { useData } from '@/lib/useData'
import ProfileForm from '@/components/ProfileForm'
import { CodeField } from '@/components/TwoStep'
import { Loading, Problem } from '@/components/ui'

const Row = ({ title, value, children }) => (
  <details name="settings"><summary><b>{title}</b><span>{value}</span></summary><div>{children}</div></details>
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

export default function SettingsPage() {
  const { user, profile, loading, refreshProfile } = useAuth()
  const router = useRouter()
  const step = useData(user ? `two-step-${user.id}` : null, twoStep)
  if (loading || (user && !profile)) return <Loading />
  if (!user) return <div className="auth"><h1>Settings</h1><Link className="btn" href="/login">Log in first</Link></div>

  return (
    <div className="auth set">
      <h1>Settings</h1>
      <Row title="Profile" value={profile.username}>
        <ProfileForm name={profile.full_name} username={profile.username} bio={profile.bio ?? ''} onSaved={async username => { await refreshProfile(); router.push(`/profile/${username}`) }} />
      </Row>
      <Link className="row-l" href="/welcome"><b>Genres and favorites</b></Link>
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
        <Form bad button="Delete my account forever" save={async f => { await checkPassword(user.email, f.password); await deleteAccount() }}>
          <p>This deletes your profile, reviews, messages and points right away. It can’t be undone. Groups and outings you started pass to someone else in them.</p><Password />
        </Form>
      </Row>
    </div>
  )
}
