'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { forgotPassword, setPassword } from '@/lib/auth'
import { Loading, Problem } from '@/components/ui'

// Forgot your password: ask for the email, then come back here from the link in it to choose a new one.
export default function ResetPage() {
  const { user, loading, recovering } = useAuth()
  const router = useRouter()
  const [value, setValue] = useState('')
  const [state, setState] = useState({})
  if (loading) return <Loading />
  const choosing = user && recovering

  async function submit(e) {
    e.preventDefault()
    setState({ busy: true })
    try {
      if (choosing) { await setPassword(value); return router.push('/') }
      await forgotPassword(value)
      setState({ sent: true })
    } catch (err) { setState({ error: err.message }) }
  }
  if (state.sent) return <div className="auth"><h1>Check your email</h1><p className="sub" style={{ marginTop: 14 }}>If {value} has an account, we sent a link to choose a new password. Open it in this browser.</p></div>
  return (
    <div className="auth">
      <h1>{choosing ? 'Choose a new password' : 'Reset your password'}</h1>
      <form onSubmit={submit}>
        {choosing
          ? <><label htmlFor="np">New password</label><input key="np" id="np" type="password" required minLength={8} autoComplete="new-password" value={value} onChange={e => setValue(e.target.value)} /></>
          : <><label htmlFor="em">Your email</label><input key="em" id="em" type="email" required autoComplete="email" value={value} onChange={e => setValue(e.target.value)} /></>}
        <Problem>{state.error}</Problem>
        <button className="btn" disabled={state.busy}>{choosing ? 'Save' : 'Email me a link'}</button>
      </form>
    </div>
  )
}
