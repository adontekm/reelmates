'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { run } from '@/lib/db'
import { nameOf } from '@/lib/groups'

// Follow, ask to follow a private page, or take either back. `state` is 'on', 'asked' or 'off'.
export default function FollowButton({ me, person, state: start, onChange, onError, small }) {
  const [state, setState] = useState(start)
  const [busy, setBusy] = useState(false)
  const label = { on: 'Following', asked: 'Requested', off: person.is_private ? 'Ask to follow' : 'Follow' }[state]

  async function press() {
    const next = state === 'off' ? (person.is_private ? 'asked' : 'on') : 'off'
    const table = supabase.from(state === 'asked' || next === 'asked' ? 'follow_requests' : 'follows')
    const row = { follower_id: me, following_id: person.id }
    setBusy(true); setState(next); onError?.('')
    try {
      await run(next === 'off' ? table.delete().match(row) : table.insert(row))
      onChange?.(next)
    } catch (e) {
      setState(state)
      onError?.(/row-level security/.test(e.message) ? `You can’t follow ${nameOf(person)} right now.` : e.message)
    } finally { setBusy(false) }
  }
  return <button type="button" className={`btn fb ${state === 'off' ? 'main' : 's'} ${small ? 'fb-s' : ''}`} disabled={busy} aria-label={`${label}, ${nameOf(person)}`} onClick={press}>{label}</button>
}
