'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { signUp, usernameProblem } from '@/lib/auth'
import CheckEmail from '@/components/CheckEmail'
import { NAME } from '@/lib/brand'
import { Problem } from '@/components/ui'

export default function SignupPage() {
  const [form, setForm] = useState({ username: '', email: '', password: '' })
  const [checked, setChecked] = useState({})
  const [state, setState] = useState({})
  const router = useRouter()
  const field = key => ({ id: key, required: true, value: form[key], onChange: e => setForm(f => ({ ...f, [key]: e.target.value })) })
  const name = form.username.trim()

  // Says whether the username is free a moment after you stop typing.
  useEffect(() => {
    if (!name) return
    let live = true
    const timer = setTimeout(() => usernameProblem(name).then(problem => live && setChecked({ name, problem }), () => {}), 350)
    return () => { live = false; clearTimeout(timer) }
  }, [name])
  const known = name && checked.name === name

  async function submit(e) {
    e.preventDefault()
    setState({ busy: true })
    try {
      if (await signUp(form.email.trim(), form.password, name)) setState({ sent: true })
      else router.push('/welcome')
    } catch (err) { setState({ error: err.message }) }
  }
  if (state.sent) return <CheckEmail email={form.email.trim()} />
  return (
    <div className="auth">
      <h1>Join {NAME}</h1>
      <p className="sub" style={{ marginTop: 14 }}>Rate films, plan nights out and find your movie people.</p>
      <form onSubmit={submit}>
        <label htmlFor="username">Username</label>
        <input maxLength={24} autoCapitalize="none" autoComplete="username" spellCheck={false} aria-describedby="free" {...field('username')} />
        <p id="free" className={`free ${known && checked.problem ? 'no' : ''}`} role="status">{known ? checked.problem ?? `${name} is yours if you want it.` : ''}</p>
        <label htmlFor="email">Email</label>
        <input type="email" autoComplete="email" {...field('email')} />
        <label htmlFor="password">Password, at least 8 characters</label>
        <input type="password" minLength={8} autoComplete="new-password" {...field('password')} />
        <Problem>{state.error}</Problem>
        <button className="btn" disabled={state.busy}>Create account</button>
      </form>
      <p style={{ marginTop: 20 }}>Already have an account? <Link href="/login" style={{ textDecoration: 'underline' }}>Log in</Link></p>
    </div>
  )
}
