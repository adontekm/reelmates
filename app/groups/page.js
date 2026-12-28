'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { run } from '@/lib/db'
import { joinGroup, loadGroups, people } from '@/lib/groups'
import { genresOf } from '@/lib/taste'
import GroupList, { Faces } from '@/components/GroupList'
import { Dialog, Loading, Problem } from '@/components/ui'

function CreateGroup({ onClose }) {
  const { user, ready } = useAuth()
  const router = useRouter()
  const [name, setName] = useState('')
  const [open, setOpen] = useState(false)
  const [state, setState] = useState({})

  async function submit(e) {
    e.preventDefault()
    setState({ busy: true })
    try {
      const group = await run(supabase.from('groups').insert({ name: name.trim(), description: '', location: '', genre: '', admin_id: user.id, ...(ready ? { is_private: !open } : {}) }).select().single())
      await run(supabase.from('group_members').insert({ group_id: group.id, user_id: user.id }))
      router.push(`/groups/${group.id}`)
    } catch (err) { setState({ error: err.message }) }
  }
  return (
    <Dialog title="New group" onClose={onClose}>
      <form onSubmit={submit}>
        <label htmlFor="gn">Name</label><input id="gn" required autoFocus autoComplete="off" maxLength={40} pattern=".*\S.*" value={name} onChange={e => setName(e.target.value)} />
        {ready && <div className="two2" style={{ marginTop: 14 }}>
          <button type="button" aria-pressed={!open} onClick={() => setOpen(false)}><b>Friends</b>You choose who gets in</button>
          <button type="button" aria-pressed={open} onClick={() => setOpen(true)}><b>Open</b>Anyone can join</button>
        </div>}
        <Problem>{state.error}</Problem>
        <button className="btn" style={{ width: '100%', marginTop: 18 }} disabled={state.busy}>Create</button>
      </form>
    </Dialog>
  )
}

export default function GroupsPage() {
  const { user, loading, ready } = useAuth()
  const router = useRouter()
  const page = useData(user && ready !== null ? `groups-${user.id}-${ready}` : null, () => loadGroups(user, ready))
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  if (!loading && !user) return <div className="hd g"><h1>Groups</h1><Link className="btn" href="/login">Sign in to see groups</Link></div>
  if (page.loading) return <Loading />
  const { mine = [], others = [], asked = new Set() } = page.data ?? {}
  // Private groups are for people with the link, so they only show here once you've asked to join.
  // Groups that share your genres come first.
  const taste = genresOf(user)
  const shared = g => taste.filter(t => g.genre?.includes(t)).length
  const open = others.filter(g => !g.is_private || asked.has(g.id)).sort((a, b) => shared(b) - shared(a))

  async function join(g) {
    try {
      setError('')
      if (await joinGroup(g, user, asked.has(g.id))) router.push(`/groups/${g.id}`)
      else page.reload()
    } catch (e) { setError(e.message) }
  }
  return (
    <div className="gp">
      <div className="hd"><h1>Groups</h1><button className="btn" onClick={() => setCreating(true)}>New group</button></div>
      <Problem>{error || page.error}</Problem>
      {mine.length ? <GroupList groups={mine} me={user.id} /> : <p className="sub">Start a group with your friends, or join one below.</p>}
      {open.length > 0 && <>
        <h2>Open groups</h2>
        {open.map(g => (
          <div className="gj" key={g.id}><Faces group={g} me={user.id} />
            <span><b>{g.name}</b><small>{g.description || people(g.group_members.length)}</small></span>
            <button className="btn s" onClick={() => join(g)}>{asked.has(g.id) ? 'Cancel request' : 'Join'}</button></div>
        ))}
      </>}
      {creating && <CreateGroup onClose={() => setCreating(false)} />}
    </div>
  )
}
