'use client'

import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { saveProfile } from '@/lib/auth'
import { Problem } from './ui'

// `bio` is only asked for when it is passed in.
export default function ProfileForm({ name = '', username = '', bio, onSaved }) {
  const { user } = useAuth()
  const [form, setForm] = useState({ name, username, bio })
  const [state, setState] = useState({})
  const field = key => ({ id: key, value: form[key], onChange: e => setForm(f => ({ ...f, [key]: e.target.value })) })

  async function save(e) {
    e.preventDefault()
    setState({ busy: true })
    try {
      await onSaved(await saveProfile(user, form.username, form.name, bio === undefined ? {} : { bio: form.bio.trim() }))
    } catch (err) { setState({ error: err.message }) }
  }

  return (
    <form onSubmit={save}>
      <label htmlFor="name">Full name</label>
      <input required maxLength={60} autoComplete="name" {...field('name')} />
      <label htmlFor="username">Username</label>
      <input required maxLength={24} autoCapitalize="none" autoComplete="off" spellCheck={false} {...field('username')} />
      {bio !== undefined && <><label htmlFor="bio">About you</label><textarea rows={3} maxLength={200} {...field('bio')} /></>}
      <Problem>{state.error}</Problem>
      <button className="btn" disabled={state.busy}>Save</button>
    </form>
  )
}
