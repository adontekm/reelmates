import { useCallback, useEffect, useState } from 'react'

// Loads something when `key` changes. Pass a null key to wait. `reload` fetches again without clearing the screen.
export function useData(key, load) {
  const [state, setState] = useState({ key: null })
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (key === null) return
    let live = true
    load().then(
      data => live && setState({ key, data }),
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
