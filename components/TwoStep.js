'use client'

import { useState } from 'react'
import { enterCode, leave, twoStep } from '@/lib/auth'
import { NAME } from '@/lib/brand'
import { Problem } from './ui'

export function CodeField({ value, onChange }) {
  return <input id="code" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} value={value} onChange={e => onChange(e.target.value)} />
}

// Shown in place of every page until the code is entered.
export default function TwoStep() {
  const [code, setCode] = useState('')
  const [state, setState] = useState({})
  async function submit(e) {
    e.preventDefault()
    setState({ busy: true })
    try { await enterCode((await twoStep()).id, code) } catch (err) { setState({ error: err.message }); setCode('') }
  }
  return (
    <div className="auth">
      <h1>Enter your code</h1>
      <p className="sub" style={{ marginTop: 14 }}>Open your authenticator app and type the 6-digit code for {NAME}.</p>
      <form onSubmit={submit}>
        <label htmlFor="code">Code</label><CodeField value={code} onChange={setCode} />
        <Problem>{state.error}</Problem>
        <button className="btn" disabled={state.busy}>Continue</button>
      </form>
      <button className="lnk" onClick={leave}>Sign out</button>
    </div>
  )
}
