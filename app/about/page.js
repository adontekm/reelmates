import Link from 'next/link'
import { LINE, NAME } from '@/lib/brand'

export const metadata = { title: `About ${NAME}` }

export default function AboutPage() {
  return (
    <div className="g abt">
      <h1>{LINE}</h1>
      <div>
        <p><b>If you make films,</b> post what you’re working on and who you need. People near you say they’re in, and you pick your crew.</p>
        <p><b>If you love films,</b> rate what you see, plan a night at the movies, and find people with your taste.</p>
        <p><b>Be decent.</b> Swear all you want. Slurs get blocked, and threats, harassment and hate get taken down. You can report or block anyone from their page or anything they post.</p>
      </div>
      <Link className="btn main" href="/crew">See who’s making something</Link>
    </div>
  )
}
