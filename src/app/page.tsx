import type { Metadata } from 'next'
import GameClient from '@/features/game/GameClient'

export const metadata: Metadata = {
  title: 'Bulls & Cows',
  description: 'Race to crack the code in this classic game of logic.',
}

export default function Home() {
  return (
    <main className="app-shell">
      <GameClient />
    </main>
  )
}
