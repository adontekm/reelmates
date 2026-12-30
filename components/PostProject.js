'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { ABOUT_MAX, DAYS, KINDS, MOST_ROLES, MOST_SCRIPTS, PARTS, PAYS, TITLE_MAX, addScript, agesOf, dropScript, inYears, saveProject, today } from '@/lib/crew'
import { checkFile } from '@/lib/crewFiles'
import { ROLES } from '@/lib/people'
import { GENRES } from '@/lib/taste'
import DatePicker from './DatePicker'
import { Chips, Dialog, Problem } from './ui'

const STEPS = ['The project', 'Who you need', 'Pay and extras']
const FRAMES = [['dates', 'I have dates'], ['rough', 'A rough time'], ['open', 'Not sure yet']]
const OPEN = 'Dates not set yet'
const blank = profile => ({ title: '', about: '', kind: '', genre: '', city: profile?.location ?? '', remote: false, frame: 'dates', happens_on: '', ends_on: '', rough: '', shoot_days: '', days: [], pay: '', pay_note: '', apply_by: '' })
const FIELDS = ['title', 'about', 'kind', 'genre', 'city', 'remote', 'happens_on', 'ends_on', 'rough', 'shoot_days', 'days', 'pay', 'pay_note', 'apply_by']
const NEED = ['id', 'role', 'people', 'about', 'experience', 'pay', 'gear', 'name', 'part', 'age_from', 'age_to', 'gender', 'skills', 'sides', 'video', 'filled']
// What's saved, as the form holds it: empty boxes are '' instead of null.
const plain = (row, keys) => Object.fromEntries(keys.map(k => [k, row[k] ?? '']))
const fromProject = p => ({ form: { ...plain(p, FIELDS), frame: p.happens_on ? 'dates' : p.rough === OPEN ? 'open' : 'rough', rough: p.rough === OPEN ? '' : p.rough ?? '' }, needs: p.needs.map((r, i) => ({ ...plain(r, NEED), key: i })) })

const Text = ({ id, label, hint, area, ...rest }) => <div><label htmlFor={id}>{label}</label>{area ? <textarea id={id} rows={3} {...rest} /> : <input id={id} autoComplete="off" {...rest} />}{hint && <p className="pj-t">{hint}</p>}</div>
const Pick = ({ id, label, none, options, value, onChange }) => <div><label htmlFor={id}>{label}</label><select id={id} className="pj-se" value={value} onChange={e => onChange(e.target.value)}><option value="">{none}</option>{options.map(o => <option key={o}>{o}</option>)}</select></div>

// Everything about one role. Acting and crew ask for different things, since only acting is about who someone looks like.
function Role({ need: r, n, open, onOpen, set, onRemove }) {
  const actor = r.role === 'Actor', id = `pj-r${r.key}`
  const text = k => ({ id: `${id}-${k}`, value: r[k], onChange: e => set({ [k]: e.target.value }) })
  const number = k => ({ ...text(k), inputMode: 'numeric', maxLength: 3, onChange: e => set({ [k]: e.target.value.replace(/\D/g, '') }) })
  const summary = [actor && r.part, actor && agesOf({ age_from: r.age_from || null, age_to: r.age_to || null }), r.people > 1 && `${r.people} people`, r.about].filter(Boolean).join(', ')
  return (
    <li className="pj-r">
      <div className="pj-rh">
        <button type="button" aria-expanded={open} onClick={onOpen}><b>{r.role}{r.name && `: ${r.name}`}</b><small>{summary || (open ? `Role ${n}` : 'Add details')}</small></button>
        <button type="button" className="lnk" aria-label={`Remove ${r.role}${r.name && `, ${r.name}`}`} onClick={onRemove}>Remove</button>
      </div>
      {open && <div className="pj-rb">
        {actor && <>
          <div className="pj-2"><Text label="Character’s name" maxLength={60} placeholder="Ray" {...text('name')} /><Text label="How many people" {...number('people')} /></div>
          <p className="fs">How big is the part?</p>
          <Chips options={PARTS.map(x => [x, x])} value={r.part} onChange={part => set({ part: part === r.part ? '' : part })} />
          <div className="pj-3">
            <Text label="Plays age from" placeholder="25" {...number('age_from')} /><Text label="To" placeholder="35" {...number('age_to')} />
            <Pick id={`${id}-gender`} label="Gender" none="Anyone" options={['Woman', 'Man', 'Non-binary']} value={r.gender} onChange={gender => set({ gender })} />
          </div>
          {r.age_from !== '' && +r.age_from < 18 && <p className="pj-t">For anyone under 18, a parent or guardian has to be the one who says they’re in.</p>}
        </>}
        <Text area label="What are you looking for?" maxLength={500} placeholder={actor ? 'Tired, funny when he doesn’t mean to be. Works nights and trusts nobody.' : 'What they’d be doing, and what you hope they’ve done before.'} {...text('about')} />
        {actor ? <>
          <Text label="Skills they need" maxLength={120} placeholder="Can drive, Southern accent" {...text('skills')} />
          <Text area label="A few lines for them to read" maxLength={800} placeholder={'RAY: You again. Third night in a row.\nCLERK: I never left.'} hint="Anyone can read these, so keep it to a small piece. Full pages go in the last step, and only your crew can open those." {...text('sides')} />
          <label className="swi">Ask for a video of them reading it<input type="checkbox" checked={!!r.video} onChange={e => set({ video: e.target.checked })} /></label>
        </> : <>
          <div className="pj-2"><Text label="How many people" {...number('people')} />
            <Pick id={`${id}-exp`} label="Experience" none="Any, new is fine" options={['Some', 'A lot']} value={r.experience} onChange={experience => set({ experience })} /></div>
          <p className="fs">Gear</p>
          <Chips options={[['own', 'Bring your own'], ['provided', 'We have it']]} value={r.gear} onChange={gear => set({ gear: gear === r.gear ? '' : gear })} />
        </>}
        <Text label="Pay for this role, if it’s different" maxLength={60} placeholder="$150 a day" {...text('pay')} />
      </div>}
    </li>
  )
}

function wrong(step, form, needs) {
  if (step === 0) {
    if (!form.title.trim()) return 'Give it a title first.'
    if (!form.about.trim()) return 'Say what it is first.'
    if (!form.kind) return 'Pick what kind of project it is.'
    if (form.frame === 'dates' && !form.happens_on) return 'Pick the first day, or choose “A rough time”.'
    if (form.ends_on && form.frame === 'dates' && form.ends_on < form.happens_on) return 'The last day has to come after the first.'
    if (form.frame === 'rough' && !form.rough.trim()) return 'Say roughly when, like “Spring 2027”.'
    if (!form.city.trim()) return 'Add the city.'
    if (form.shoot_days !== '' && !(+form.shoot_days >= 1 && +form.shoot_days <= 365)) return 'Shoot days should be between 1 and 365.'
  }
  if (step === 1) {
    if (!needs.length) return 'Add at least one role you need.'
    for (const r of needs) {
      const who = r.name || r.role
      if (r.people !== '' && !(+r.people >= 1 && +r.people <= 50)) return `${who}: how many people should be between 1 and 50.`
      if (+r.age_from > 100 || +r.age_to > 100) return `${who}: ages go up to 100.`
      if (r.age_from !== '' && r.age_to !== '' && +r.age_to < +r.age_from) return `${who}: the second age should be the higher one.`
    }
  }
  if (step === 2 && !form.pay) return 'Say if it’s paid or not.'
  return ''
}

// Posts a project, or changes one when `project` is given. What you typed is kept until you post it, in case the window gets closed.
export default function PostProject({ project, onClose, onSaved }) {
  const { user, profile } = useAuth()
  const draft = `rm-project-${user.id}`
  const [{ form, needs }, setAll] = useState(() => {
    if (project) return fromProject(project)
    try { const d = JSON.parse(sessionStorage.getItem(draft)); if (d?.form && d.needs) return d } catch {}
    return { form: blank(profile), needs: [] }
  })
  const [step, setStep] = useState(0)
  const [open, setOpen] = useState(null)
  const [pdfs, setPdfs] = useState([])
  const [scripts, setScripts] = useState(project?.scripts ?? [])
  const [pid, setPid] = useState(project?.id ?? null)
  const [state, setState] = useState({})
  const top = useRef(null)
  const setForm = v => setAll(a => ({ ...a, form: { ...a.form, ...v } }))
  const setNeed = (key, v) => setAll(a => ({ ...a, needs: a.needs.map(r => (r.key === key ? { ...r, ...v } : r)) }))
  const text = key => ({ id: `pj-${key}`, value: form[key], onChange: e => setForm({ [key]: e.target.value }) })
  useEffect(() => { if (!project && !pid) try { sessionStorage.setItem(draft, JSON.stringify({ form, needs })) } catch {} }, [project, pid, draft, form, needs])

  function go(to) {
    for (let s = step; s < to; s++) { const error = wrong(s, form, needs); if (error) return setState({ error }) }
    setState({}); setStep(to)
    top.current?.closest('dialog')?.scrollTo({ top: 0 })
  }
  function addRole(role) {
    const key = Math.max(-1, ...needs.map(r => r.key)) + 1
    setAll(a => ({ ...a, needs: [...a.needs, { ...plain({}, NEED), role, people: '1', key }] }))
    setOpen(key); setState({})
  }
  async function addPdfs(files) {
    setState({})
    try {
      if (pdfs.length + scripts.length + files.length > MOST_SCRIPTS) throw new Error(`${MOST_SCRIPTS} PDFs is the most.`)
      for (const f of files) await checkFile('scripts', f)
      setPdfs(p => [...p, ...files])
    } catch (e) { setState({ error: e.message }) }
  }
  async function takeOff(script) {
    try { await dropScript(script); setScripts(s => s.filter(x => x.id !== script.id)) } catch (e) { setState({ error: e.message }) }
  }
  async function submit(e) {
    e.preventDefault()
    if (step < 2) return go(step + 1)
    const s = [0, 1, 2].find(i => wrong(i, form, needs))
    if (s !== undefined) { setStep(s); return setState({ error: wrong(s, form, needs) }) }
    setState({ busy: true })
    let id = pid
    try {
      const { frame, ...rest } = form
      const dates = frame === 'dates' ? { rough: '' } : { happens_on: '', ends_on: '', rough: frame === 'open' ? OPEN : rest.rough }
      id = await saveProject(pid, { ...rest, ...dates, remote: !!rest.remote }, needs.map(({ key, ...r }) => ({ ...r, video: !!r.video, filled: !!r.filled })))
      setPid(id)
      try { sessionStorage.removeItem(draft) } catch {}
    } catch (err) { return setState({ error: err.message }) }
    // It's posted by now, so a PDF that fails can be tried again without posting twice.
    for (const f of pdfs) {
      try { await addScript(user, id, f); setPdfs(p => p.filter(x => x !== f)) } catch (err) { return setState({ error: `${project ? 'Your changes are saved' : 'Your project is up'}, but “${f.name}” didn’t go with it. ${err.message}`, half: id }) }
    }
    onSaved(id); onClose()
  }

  return (
    <Dialog title={project ? 'Change your project' : 'Post a project'} onClose={() => { if (state.half) onSaved(state.half); onClose() }}>
      <form onSubmit={submit} noValidate>
        <ol className="pj-s" ref={top}>{STEPS.map((s, i) => <li key={s}><button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}><i>{i + 1}</i>{s}</button></li>)}</ol>

        {step === 0 && <>
          <Text label="Title" autoFocus maxLength={TITLE_MAX} placeholder="Night Shift" {...text('title')} />
          <Text area label="What is it?" maxLength={ABOUT_MAX} placeholder="A short about a gas station clerk who sees the same car every night. Say what it’s about, the feel you want, and what’s already done." hint="Leave out home addresses and phone numbers. Share those in the chat." {...text('about')} />
          <p className="fs">What kind?</p>
          <Chips options={KINDS.map(k => [k, k])} value={form.kind} onChange={kind => setForm({ kind })} />
          <p className="fs">When?</p>
          <Chips options={FRAMES} value={form.frame} onChange={frame => setForm({ frame })} />
          {form.frame === 'dates' && <div className="pj-2 pj-d">
            <DatePicker id="pj-date" label="First day" min={project && form.happens_on && form.happens_on < today() ? form.happens_on : today()} max={inYears(2)} value={form.happens_on} onChange={d => setForm({ happens_on: d, ...(form.ends_on && form.ends_on < d && { ends_on: '' }) })} />
            <DatePicker key={form.happens_on} optional id="pj-end" label="Last day, if it’s longer" min={form.happens_on || today()} max={inYears(3)} value={form.ends_on} onChange={d => setForm({ ends_on: d })} />
          </div>}
          {form.frame === 'rough' && <Text label="Roughly when?" maxLength={40} placeholder="Spring 2027, a few weekends" {...text('rough')} />}
          <div className="pj-2">
            <Text label="About how many shoot days" placeholder="3" {...text('shoot_days')} inputMode="numeric" maxLength={3} onChange={e => setForm({ shoot_days: e.target.value.replace(/\D/g, '') })} />
            <Pick id="pj-genre" label="Genre" none="Skip it" options={Object.keys(GENRES)} value={form.genre} onChange={genre => setForm({ genre })} />
          </div>
          <p className="fs">Mostly on</p>
          <Chips options={DAYS.map(d => [d, d])} value={form.days} onChange={d => setForm({ days: form.days.includes(d) ? form.days.filter(x => x !== d) : [...form.days, d] })} />
          <div className="pj-2 pj-e">
            <Text label="City" maxLength={60} placeholder="Columbus" {...text('city')} />
            <label className="swi">Some of it can be done from home<input type="checkbox" checked={!!form.remote} onChange={e => setForm({ remote: e.target.checked })} /></label>
          </div>
        </>}

        {step === 1 && <>
          <p className="sub">Add each person you need. Add Actor once for every character.</p>
          {needs.length > 0 && <ul className="pj-rs">{needs.map((r, i) => <Role key={r.key} need={r} n={i + 1} open={open === r.key} onOpen={() => setOpen(open === r.key ? null : r.key)} set={v => setNeed(r.key, v)} onRemove={() => setAll(a => ({ ...a, needs: a.needs.filter(x => x.key !== r.key) }))} />)}</ul>}
          {needs.length < MOST_ROLES ? <><p className="fs">{needs.length ? 'Add another' : 'Who do you need?'}</p><div className="cs">{ROLES.map(r => <button type="button" key={r} onClick={() => addRole(r)}>+ {r}</button>)}</div></> : <p className="pj-t">That’s the most roles one project can have.</p>}
        </>}

        {step === 2 && <>
          <p className="fs">Is it paid?</p>
          <Chips options={PAYS} value={form.pay} onChange={pay => setForm({ pay })} />
          {form.pay && form.pay !== 'unpaid' && <Text label={form.pay === 'later' ? 'When and how much?' : 'How much?'} maxLength={60} placeholder={form.pay === 'later' ? 'If it sells or wins a grant' : '$150 a day'} {...text('pay_note')} />}
          <div className="pj-d"><DatePicker optional id="pj-by" label="Stop taking people after" min={today()} max={inYears(2)} value={form.apply_by} onChange={d => setForm({ apply_by: d })} /></div>
          <p className="fs">Script pages for your crew</p>
          <p className="pj-t">Up to {MOST_SCRIPTS} PDFs. Only people you say yes to can open them.</p>
          {(scripts.length > 0 || pdfs.length > 0) && <ul className="pj-f">
            {scripts.map(f => <li key={f.id}><b>{f.name}</b><button type="button" className="lnk" onClick={() => takeOff(f)}>Remove</button></li>)}
            {pdfs.map((f, i) => <li key={`${f.name}${i}`}><b>{f.name}</b><button type="button" className="lnk" onClick={() => setPdfs(p => p.filter(x => x !== f))}>Remove</button></li>)}
          </ul>}
          {scripts.length + pdfs.length < MOST_SCRIPTS && <label className="btn s pj-u">Add a PDF<input type="file" accept="application/pdf,.pdf" multiple onChange={e => { addPdfs([...e.target.files]); e.target.value = '' }} /></label>}
        </>}

        <Problem>{state.error}</Problem>
        <div className="pj-n">
          {step > 0 && <button type="button" className="btn s" onClick={() => go(step - 1)}>Back</button>}
          <button className="btn main" disabled={state.busy}>{step < 2 ? 'Next' : state.busy ? 'Saving' : project || pid ? 'Save it' : 'Post it'}</button>
        </div>
      </form>
    </Dialog>
  )
}
