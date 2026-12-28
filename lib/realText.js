// Stops gibberish and spam before a review is saved. It is on purpose forgiving: names, slang,
// "sooooo good" and other languages must get through, so one odd word never blocks a real review.

// Letter pairs that almost never appear in real words, grouped by first letter ("jb" is in the j group).
const RARE = new Map('bkqxz cbdfgjpvwxz dqxz fbcdgjkmnpqvxz gcjkqvxz hjkqvxz jbcdfghklmnpqrstvwxyz kgjqvxz ljqxz mgjkqxz pjqvxz qabcdefghijklmnoprstvwxyz rx sxz tqx uqw vbcdfghjklmnpqstwxz wjqvxz xbdgjkmnqrvwz yjqv zbcdfghjkmnpqrstvwx'.split(' ').map(s => [s[0], s.slice(1)]))
const MASH = /asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|wert|rtyu|tyui|yuio|zxcv|xcvb|cvbn|vbnm|lkjh|kjhg|jhgf|hgfd|gfds|fdsa|poiu|oiuy|trewq|mnbv/

function odd(word) {
  if (word.length < 4) return false
  // "hmmmm" and "sooooo" are fine, so repeated letters count once.
  const w = word.replace(/(.)\1+/g, '$1')
  if (w.length < 4) return false
  if (MASH.test(w)) return true
  if (w.length > 4 && !/[aeiouy]/.test(w)) return true
  if (w.length > 28 || /[^aeiouy]{7}/.test(w)) return true
  let rare = 0
  for (let i = 1; i < w.length; i++) if (RARE.get(w[i - 1])?.includes(w[i])) rare++
  return rare >= 2 || (rare === 1 && /[^aeiouy]{5}/.test(w))
}

// Returns what is wrong in plain words, or null when the text is fine. No text at all is fine too.
export function textProblem(text) {
  const t = text.trim()
  if (!t) return null
  if (/https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|ru|xyz|shop|top|info|link|site|online)\b/i.test(t)) return 'Reviews can’t have links in them.'
  if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(t)) return 'Add a few words about the movie.'
  if (/(\S)\1{14}/u.test(t)) return 'That has one character over and over. Try a few real words.'

  const words = t.toLowerCase().normalize('NFC').replace(/['’]/g, '').match(/\p{L}+/gu) ?? []
  if (words.length >= 8 && new Set(words).size / words.length <= .25) return 'That repeats itself a lot. Try saying it once.'
  // Accented words are left alone, since the letter pairs above only describe English.
  const latin = words.filter(w => /^[a-z]+$/.test(w))
  const letters = list => list.reduce((n, w) => n + w.length, 0)
  if (letters(latin.filter(odd)) > letters(words) * .4) return 'That doesn’t read like real words. Even one short sentence works.'
  return null
}
