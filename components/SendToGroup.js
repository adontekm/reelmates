'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { myGroups, sendMessage } from '@/lib/db'
import { Dialog, Loading, Problem } from './ui'

export default function SendToGroup({ movie, onClose }) {
  const { user } = useAuth()
  const router = useRouter()
  const groups = useData(`mine-${user.id}`, () => myGroups(user))
  const [body, setBody] = useState('Anybody thinking about this?')
  const [state, setState] = useState({})

  async function send(id) {
    setState({ busy: true })
    try { await sendMessage({ user, group: id, movie, body: body.trim() }); router.push(`/groups/${id}`) } catch (e) { setState({ error: e.message }) }
  }

  return (
    <Dialog title={`Send ${movie.title}`} onClose={onClose}>
      <form onSubmit={e => e.preventDefault()}><label htmlFor="note">Add a message</label><input id="note" maxLength={300} value={body} onChange={e => setBody(e.target.value)} /></form>
      <p className="fs">Send to</p>
      {groups.loading && <Loading />}
      {groups.data?.map(g => <button className="to" key={g.id} disabled={state.busy} onClick={() => send(g.id)}><b>{g.name}</b><span>Send</span></button>)}
      {groups.data?.length === 0 && <p className="sub"><Link href="/groups" style={{ textDecoration: 'underline' }}>Join or create a group</Link> first.</p>}
      <Problem>{state.error ?? groups.error}</Problem>
    </Dialog>
  )
}
