'use client'

import Link from 'next/link'
import { useState } from 'react'
import { resendEmail } from '@/lib/auth'
import { Problem } from './ui'

export default function CheckEmail({ email, onLogin }) {
  const [state, setState] = useState({})
  async function resend() {
    setState({ busy: true })
    try { await resendEmail(email); setState({ done: 'Sent again. It can take a minute.' }) } catch (e) { setState({ error: e.message }) }
  }
  return (
    <div className="auth">
      <h1>Check your email</h1>
      <p style={{ marginTop: 14 }}>We sent a link to <b>{email}</b>. Open it to finish your account.</p>
      <p className="sub" style={{ marginTop: 10 }}>Not there? Look in spam.</p>
      <Problem>{state.error}</Problem>
      {state.done && <p role="status" style={{ marginTop: 14 }}>{state.done}</p>}
      {onLogin ? <button className="btn" onClick={onLogin}>Log in</button> : <Link className="btn" href="/login">Log in</Link>}
      <button className="lnk" disabled={state.busy} onClick={resend}>Send the email again</button>
    </div>
  )
}
