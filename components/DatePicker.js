'use client'

import { useEffect, useRef, useState } from 'react'

const pad = n => String(n).padStart(2, '0')
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const from = day => new Date(`${day}T12:00`)
const move = (day, days) => { const d = from(day); d.setDate(d.getDate() + days); return iso(d) }
// Same day next month, or the last day of it when that month is shorter.
const moveMonth = (day, by) => { const d = from(day), last = new Date(d.getFullYear(), d.getMonth() + by + 1, 0); return iso(new Date(last.getFullYear(), last.getMonth(), Math.min(d.getDate(), last.getDate()))) }
const KEYS = { ArrowLeft: d => move(d, -1), ArrowRight: d => move(d, 1), ArrowUp: d => move(d, -7), ArrowDown: d => move(d, 7), PageUp: d => moveMonth(d, -1), PageDown: d => moveMonth(d, 1) }
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// The site's own calendar, for every date. The value is '2027-01-16', or '2027-01-16T19:00' with `time`. `optional` adds a way to clear it.
// It opens under the field instead of floating, so a window never cuts it off.
export default function DatePicker({ id, label, value, onChange, min, max, time, optional }) {
  const [open, setOpen] = useState(false)
  const [day, clock = '19:00'] = value ? value.split('T') : ['']
  const now = iso(new Date())
  const [at, setAt] = useState(day || min || now) // The day the arrow keys are on. Its month is the one showing.
  const grid = useRef(null), field = useRef(null), panel = useRef(null)
  const keyed = useRef(false)
  const clamp = d => (min && d < min ? min : max && d > max ? max : d)
  const first = from(`${at.slice(0, 7)}-01`)
  const days = Array.from({ length: new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate() }, (_, i) => `${at.slice(0, 7)}-${pad(i + 1)}`)

  useEffect(() => { if (keyed.current) { keyed.current = false; grid.current?.querySelector('[tabindex="0"]')?.focus() } }, [at])
  useEffect(() => { if (open) panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [open])

  const put = (d, c = clock) => onChange(time ? `${d}T${c}` : d)
  function show() { setAt(clamp(day || now)); setOpen(o => !o) }
  function close() { setOpen(false); field.current?.focus() }
  function pick(d) { put(d); setAt(d); if (!time) close() }
  function key(e) {
    if (!KEYS[e.key]) return
    e.preventDefault(); keyed.current = true
    setAt(clamp(KEYS[e.key](at)))
  }
  const [h, m] = clock.split(':').map(Number)
  const setClock = (hour, minute) => put(day || at, `${pad(hour)}:${pad(minute)}`)
  const minutes = [...new Set([...Array.from({ length: 12 }, (_, i) => i * 5), m])].sort((a, b) => a - b)
  const said = day && from(day).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', ...(day.slice(0, 4) !== now.slice(0, 4) && { year: 'numeric' }) })
  const saidTime = new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  return (
    <>
      <div>
        <label htmlFor={id}>{label}</label>
        <button ref={field} id={id} type="button" className="dp" aria-expanded={open} onClick={show}><span className={day ? '' : 'sub'}>{day ? said + (time ? `, ${saidTime}` : '') : 'Pick a day'}</span><svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M2.5 4.5h15v13h-15zM2.5 8.5h15M6.5 2v4M13.5 2v4" /></svg></button>
      </div>
      {open && (
        <div className="dp-p" ref={panel} role="group" aria-label="Calendar" onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } }}>
          <div className="dp-h">
            {optional && day && <button type="button" className="lnk dp-c" onClick={() => { onChange(''); close() }}>Clear</button>}
            <b aria-live="polite">{first.toLocaleDateString([], { month: 'long' })} <span>{first.getFullYear()}</span></b>
            <button type="button" aria-label="Month before" disabled={!!min && at.slice(0, 7) <= min.slice(0, 7)} onClick={() => setAt(clamp(moveMonth(at, -1)))}>‹</button>
            <button type="button" aria-label="Next month" disabled={!!max && at.slice(0, 7) >= max.slice(0, 7)} onClick={() => setAt(clamp(moveMonth(at, 1)))}>›</button>
          </div>
          <div className="dp-g" ref={grid} onKeyDown={key}>
            {DAYS.map(d => <abbr key={d} title={d}>{d.slice(0, 3)}</abbr>)}
            {days.map((d, i) => <button type="button" key={d} style={i ? undefined : { gridColumnStart: first.getDay() + 1 }} tabIndex={d === at ? 0 : -1} disabled={(!!min && d < min) || (!!max && d > max)} aria-pressed={d === day} aria-current={d === now ? 'date' : undefined} aria-label={from(d).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })} onClick={() => pick(d)}>{i + 1}</button>)}
          </div>
          {time && <div className="dp-t">
            <select aria-label="Hour" value={h % 12 || 12} onChange={e => setClock(e.target.value % 12 + (h >= 12 ? 12 : 0), m)}>{Array.from({ length: 12 }, (_, i) => i + 1).map(n => <option key={n}>{n}</option>)}</select>
            <select aria-label="Minutes" value={m} onChange={e => setClock(h, +e.target.value)}>{minutes.map(n => <option key={n} value={n}>{pad(n)}</option>)}</select>
            <div className="cs">{['AM', 'PM'].map((x, i) => <button type="button" key={x} aria-pressed={h >= 12 === !!i} onClick={() => setClock(h % 12 + i * 12, m)}>{x}</button>)}</div>
            <button type="button" className="btn" onClick={close}>Done</button>
          </div>}
        </div>
      )}
    </>
  )
}
