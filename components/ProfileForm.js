'use client'

import { useRef, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { saveProfile } from '@/lib/auth'
import { MOST_LINKS, MOST_ROLES, ROLES, cleanLink, setPhoto } from '@/lib/people'
import { Avatar, Chips, Problem } from './ui'

// The photo saves as soon as it's picked.
function Photo({ profile }) {
  const { refreshProfile } = useAuth()
  const input = useRef(null)
  const [state, setState] = useState({})
  async function save(file) {
    setState({ busy: true })
    try { await setPhoto(profile, file); await refreshProfile(); setState({}) } catch (e) { setState({ error: e.message }) }
  }
  return (
    <>
      <div className="ph-e">
        <Avatar person={profile} />
        <button type="button" className="btn s" disabled={state.busy} onClick={() => input.current.click()}>{state.busy ? 'Saving' : profile.avatar_url ? 'Change photo' : 'Add a photo'}</button>
        {profile.avatar_url && !state.busy && <button type="button" className="lnk" onClick={() => save(null)}>Remove</button>}
        <input ref={input} type="file" accept="image/*" hidden aria-label="Your photo" onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) save(f) }} />
      </div>
      <Problem>{state.error}</Problem>
    </>
  )
}

export default function ProfileForm({ profile, onSaved }) {
  const { user } = useAuth()
  const [form, setForm] = useState({ name: profile.full_name ?? '', username: profile.username, city: profile.location ?? '', bio: profile.bio ?? '' })
  const [roles, setRoles] = useState(profile.roles ?? [])
  const [links, setLinks] = useState(profile.links?.length ? profile.links : [''])
  const [state, setState] = useState({})
  const field = key => ({ id: key, value: form[key], onChange: e => setForm(f => ({ ...f, [key]: e.target.value })) })

  function toggle(role) {
    if (!roles.includes(role) && roles.length === MOST_ROLES) return setState({ role: `That’s ${MOST_ROLES}. Tap one to take it off first.` })
    setState({})
    setRoles(roles.includes(role) ? roles.filter(r => r !== role) : [...roles, role])
  }
  async function save(e) {
    e.preventDefault()
    setState({ busy: true })
    try {
      const clean = [...new Set(links.map(cleanLink).filter(Boolean))]
      await onSaved(await saveProfile(user, form.username, form.name, { bio: form.bio.trim(), location: form.city.trim(), roles, links: clean }))
    } catch (err) { setState({ error: err.message }) }
  }

  return (
    <form onSubmit={save}>
      <Photo profile={profile} />
      <label htmlFor="name">Full name</label>
      <input required maxLength={60} autoComplete="name" {...field('name')} />
      <label htmlFor="username">Username</label>
      <input required maxLength={24} autoCapitalize="none" autoComplete="off" spellCheck={false} {...field('username')} />
      <label htmlFor="city">City</label>
      <input maxLength={60} autoComplete="address-level2" placeholder="Columbus" {...field('city')} />
      <label htmlFor="bio">About you</label><textarea rows={3} maxLength={200} {...field('bio')} />
      <p className="fs">Do you make films?</p>
      <p className="sub" style={{ marginBottom: 12 }}>Pick up to three, or skip this if you just love watching.</p>
      <Chips options={ROLES.map(r => [r, r])} value={roles} onChange={toggle} />
      <Problem>{state.role}</Problem>
      <label htmlFor="link0">Links to your work</label>
      {links.map((l, i) => <input key={i} id={`link${i}`} aria-label={`Link ${i + 1}`} style={{ marginBottom: 8 }} autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="vimeo.com/yourname" value={l} onChange={e => setLinks(links.map((x, n) => (n === i ? e.target.value : x)))} />)}
      {links.length < MOST_LINKS && <button type="button" className="lnk" onClick={() => setLinks([...links, ''])}>Add another link</button>}
      <Problem>{state.error}</Problem>
      <button className="btn" disabled={state.busy}>Save</button>
    </form>
  )
}
