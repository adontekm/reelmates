import { useCallback, useEffect, useState } from 'react'

// Loads something when `key` changes. Pass a null key to wait. `reload` fetches again without clearing the screen.
// `keep` remembers the last answer while the site is open, so coming back to a page shows it right away. Only use it
// with a key that has the person's id in it, or for things everyone sees the same.
const kept = new Map()
export function useData(key, load, keep = false) {
  const [state, setState] = useState(() => (keep && kept.has(key) ? { key, data: kept.get(key) } : { key: null }))
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (key === null) return
    let live = true
    load().then(
      data => { if (keep) kept.set(key, data); if (live) setState({ key, data }) },
      e => live && setState(s => ({ key, data: s.key === key ? s.data : undefined, error: e.message }))
    )
    return () => { live = false }
    // `load` is recreated on every render, so `key` decides when to run it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, turn])
  const reload = useCallback(() => setTurn(t => t + 1), [])
  const fresh = key !== null && state.key === key
  return { data: fresh ? state.data : undefined, error: fresh ? state.error : undefined, loading: !fresh, reload }
}
