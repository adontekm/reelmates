'use client'

import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { saveGenres } from '@/lib/people'
import { GENRES, genresOf } from '@/lib/taste'
import { Chips, Problem } from './ui'

// Changes your genres right where you are. `onSaved` runs after it saves.
export default function GenreForm({ onSaved }) {
  const { user, refreshProfile } = useAuth()
  const [picked, setPicked] = useState(genresOf(user))
  const [state, setState] = useState({})
  const toggle = g => { setState({}); setPicked(picked.includes(g) ? picked.filter(x => x !== g) : [...picked, g]) }
  async function save() {
    setState({ busy: true })
    try { await saveGenres(user, picked); await refreshProfile(); setState({ done: true }); onSaved?.() } catch (e) { setState({ error: e.message }) }
  }
  return (
    <>
      <p className="sub" style={{ marginBottom: 14 }}>Pick at least three. They shape what you see. The first four you pick show on your profile.</p>
      <Chips options={Object.keys(GENRES).map(g => [g, g])} value={picked} onChange={toggle} />
      <Problem>{state.error}</Problem>
      {state.done && <p role="status" style={{ marginTop: 14 }}><b>Saved.</b></p>}
      <button type="button" className="btn" style={{ marginTop: 18 }} disabled={picked.length < 3 || state.busy} onClick={save}>{picked.length < 3 ? `Pick ${3 - picked.length} more` : 'Save genres'}</button>
    </>
  )
}
