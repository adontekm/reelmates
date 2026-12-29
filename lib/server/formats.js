import records from './formats.json'

// Which ways a film could really have been seen, so nobody can claim one that never happened.
// formats.json comes from Wikipedia's lists of IMAX and 70mm releases, matched to TMDB ids. Release notes on TMDB add to it.
const LIST_DATE = '2026-10-01' // Films newer than this may be missing from the lists.
const imax = new Set(records.imax), film70 = new Set(records.film70)

// `main` shows right away. `more` sits behind "Saw it in a different format".
export function formatsOf(m, first, today) {
  const all = (m.release_dates?.results ?? []).flatMap(r => r.release_dates).map(r => ({ type: r.type, note: r.note, date: r.release_date.slice(0, 10) })).filter(r => r.date <= today)
  const noted = word => all.some(r => r.type <= 3 && word.test(r.note))
  const theater = all.filter(r => r.type <= 3)
  const home = all.some(r => r.type > 3)
  const played = theater.length > 0 || !home // No records at all usually means an old film, which did play somewhere.
  const old = first && (new Date(today) - new Date(first)) / 864e5 > 120
  const isNew = first >= LIST_DATE
  const inImax = imax.has(m.id) || noted(/imax/i)
  return {
    main: [played && 'Regular theater', (home || old) && 'At home', inImax && 'IMAX'].filter(Boolean),
    more: [
      !inImax && isNew && played && 'IMAX',
      (film70.has(m.id) || noted(/70 ?mm/i)) && '70mm',
      played && (first < '2014' || noted(/35 ?mm/i)) && '35mm', // Theaters had moved to digital by 2014.
      theater.some(r => r.type > 1 && r.date >= '2015-05') && 'Dolby', // Dolby Cinema opened in the US in May 2015. Festivals (type 1) don't count.
    ].filter(Boolean),
  }
}
