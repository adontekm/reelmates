import { Dela_Gothic_One, Familjen_Grotesk, Nanum_Pen_Script, Sofia_Sans_Extra_Condensed } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '@/context/AuthContext'
import Navbar from '@/components/Navbar'
import { NAME } from '@/lib/brand'

const font = Familjen_Grotesk({ subsets: ['latin'], variable: '--font' })
// The tall, narrow lettering of a poster's credit block.
const display = Sofia_Sans_Extra_Condensed({ subsets: ['latin'], variable: '--disp' })
// Only for the logo, and only for handwritten notes.
const logo = Dela_Gothic_One({ weight: '400', subsets: ['latin'], variable: '--logo' })
const pen = Nanum_Pen_Script({ weight: '400', subsets: ['latin'], variable: '--pen' })

export const metadata = {
  title: NAME,
  description: 'Rate films, plan nights at the movies and find your movie people.',
}

// Runs before the page paints, so the saved theme never flashes.
const theme = `try{document.documentElement.dataset.theme=localStorage.rmTheme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')}catch{}`

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${font.variable} ${display.variable} ${logo.variable} ${pen.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: theme }} /></head>
      <body>
        <AuthProvider>
          <Navbar />
          <main>{children}</main>
          <footer className="note g">Movie data and images from TMDB. {NAME} is not endorsed or certified by TMDB.</footer>
        </AuthProvider>
      </body>
    </html>
  )
}
