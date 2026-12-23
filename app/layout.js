import { Geist } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";

const geist = Geist({ subsets: ["latin"] });

export const metadata = {
  title: "ReelMates",
  description: "Share movie reviews and find friends to watch with",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${geist.className} min-h-screen`} style={{ background: '#0a0608', color: '#f5e6c8' }}>
        <AuthProvider>
          <Navbar />
          <main className="max-w-2xl mx-auto px-4 pt-24 pb-10">
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
