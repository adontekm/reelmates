'use client'

import { useState } from 'react'
import { Problem } from './ui'

// Remembered on this device only, so planning the next outing takes one tap.
const KEY = 'rmTheater'
export function savedTheater() {
  try { return JSON.parse(localStorage[KEY]) } catch { return null }
}

function remember(t) {
  try { localStorage.setItem(KEY, JSON.stringify(t)) } catch { /* Private windows can refuse. */ }
}

// What we store for an outing or a group. The name comes first so it can be read at a glance.
export const theaterText = t => [t.name, t.address].filter(Boolean).join(', ')

export default function TheaterPicker({ value, onChange }) {
  const [text, setText] = useState('')
  const [state, setState] = useState({})
  const [all, setAll] = useState(false)

  async function find(params) {
    setState({ busy: 'Finding theaters' }); setAll(false)
    try {
      const res = await fetch(`/api/places?${new URLSearchParams(params)}`)
      const data = await res.json()
      setState(res.ok ? data : { error: data.error })
    } catch { setState({ error: 'You seem to be offline. Try again in a moment.' }) }
  }
  function locate() {
    if (!navigator.geolocation) return setState({ error: 'This browser can’t share your location. Type your city instead.' })
    setState({ busy: 'Finding you' })
    navigator.geolocation.getCurrentPosition(
      // Rounded to about half a mile: enough to find theaters without knowing where someone lives.
      p => find({ lat: p.coords.latitude.toFixed(2), lon: p.coords.longitude.toFixed(2) }),
      () => setState({ error: 'We couldn’t get your location. Type your city or ZIP code instead.' }),
      { timeout: 10000, maximumAge: 6e5 }
    )
  }
  function pick(t) {
    remember(t)
    setState({}); onChange(t)
  }
  const search = () => text.trim() && find({ q: text.trim() })

  if (value) return (
    <div className="th-on"><span><b>{value.name}</b>{value.address && <small>{value.address}</small>}</span><button type="button" className="lnk" onClick={() => onChange(null)}>Change</button></div>
  )
  const list = state.theaters ?? []
  return (
    <div>
      <button type="button" className="btn s" style={{ width: '100%' }} disabled={!!state.busy} onClick={locate}>Use my location</button>
      <div className="th-q">
        <input aria-label="City, ZIP code or theater" placeholder="Or type a city, ZIP or theater" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); search() } }} />
        <button type="button" className="btn s" disabled={!!state.busy} onClick={search}>Find</button>
      </div>
      <p role="status" className="sub">{state.busy ?? (state.theaters && (list.length ? `${list.length} ${list.length === 1 ? 'theater' : 'theaters'} within 25 miles of ${state.near}` : `No theaters within 25 miles of ${state.near}. Try a bigger city nearby.`))}</p>
      <Problem>{state.error}</Problem>
      {list.length > 0 && <>
        <div className="th-l">{(all ? list : list.slice(0, 6)).map(t => (
          <button type="button" key={t.id} onClick={() => pick(t)}><span><b>{t.name}</b>{t.address && <small>{t.address}</small>}</span><small>{t.miles} mi</small></button>
        ))}</div>
        <div className="row">
          {!all && list.length > 6 ? <button type="button" className="lnk" onClick={() => setAll(true)}>Show all {list.length}</button> : <span />}
          <a className="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
        </div>
      </>}
    </div>
  )
}
