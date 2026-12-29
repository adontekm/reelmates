import { NAME } from './brand'
import { ticketFacts } from './tickets'

// Splits a title into lines that fit, and shrinks the lettering until there are three or fewer.
function fit(c, text, width, font) {
  for (let size = 132; ; size -= 8) {
    c.font = `800 ${size}px ${font}`
    const lines = []
    for (const word of text.split(' ')) {
      const next = lines.length ? `${lines.at(-1)} ${word}` : word
      if (lines.length && c.measureText(next).width <= width) lines[lines.length - 1] = next
      else lines.push(word)
    }
    if (size <= 52 || (lines.length <= 3 && lines.every(l => c.measureText(l).width <= width))) return { size, lines: lines.slice(0, 5) }
  }
}

// Draws one ticket as a picture, then shares it on a phone or saves it on a computer.
export async function shareTicket(review, person) {
  const css = getComputedStyle(document.documentElement)
  const [disp, body, logo] = ['--disp', '--font', '--logo'].map(v => css.getPropertyValue(v).trim())
  await Promise.all([document.fonts.load(`800 90px ${disp}`), document.fonts.load(`600 30px ${body}`), document.fonts.load(`400 40px ${logo}`)])
  const { day, month, year, how } = ticketFacts(review)
  const canvas = document.createElement('canvas')
  canvas.width = 1200; canvas.height = 1200
  const c = canvas.getContext('2d')
  c.fillStyle = '#211814'; c.fillRect(0, 0, 1200, 1200)
  c.fillStyle = '#ef6c2e'; c.textAlign = 'center'; c.font = `400 64px ${logo}`; c.fillText(NAME.toLowerCase(), 600, 1080)

  const [x, y, w, h, tear] = [70, 300, 1060, 540, 840]
  c.fillStyle = '#fbf1e4'; c.beginPath(); c.roundRect(x, y, w, h, 10); c.fill()
  c.fillStyle = '#211814'
  for (const edge of [y, y + h]) { c.beginPath(); c.arc(tear, edge, 32, 0, 7); c.fill() }
  c.strokeStyle = '#21181455'; c.lineWidth = 6; c.setLineDash([16, 14]); c.beginPath(); c.moveTo(tear, y + 50); c.lineTo(tear, y + h - 50); c.stroke()

  c.textAlign = 'left'
  const { size, lines } = fit(c, review.movie_title, tear - x - 110, disp)
  lines.forEach((l, i) => c.fillText(l, x + 55, y + 60 + size * .78 + i * size * .95))
  c.font = '58px sans-serif'
  for (let i = 0; i < 5; i++) { c.globalAlpha = i < review.rating ? 1 : .25; c.fillText('★', x + 52 + i * 62, y + h - 112) }
  c.globalAlpha = 1; c.fillStyle = '#6b5648'; c.font = `600 34px ${body}`
  c.fillText([how, person.full_name || person.username].filter(Boolean).join(', '), x + 55, y + h - 50)

  c.textAlign = 'center'
  const mid = (tear + x + w) / 2
  c.fillText(month, mid, y + 180); c.fillText(year, mid, y + 400)
  c.fillStyle = '#211814'; c.font = `800 170px ${disp}`; c.fillText(day, mid, y + 335)

  const blob = await new Promise(done => canvas.toBlob(done, 'image/png'))
  const file = new File([blob], `${review.movie_title.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}-ticket.png`, { type: 'image/png' })
  if (matchMedia('(hover: none)').matches && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') throw e })
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
