import { generateSecret, type CodeMode } from '@/features/game/utils'

type StoredGame = {
  secret: string
  length: number
  difficulty: 'easy' | 'medium' | 'hard'
  mode: CodeMode
  createdAt: number
  attempts: { guess: string; bulls: number; cows: number }[]
}

const games = new Map<string, StoredGame>()

export function createGame(
  id: string,
  length = 4,
  difficulty: StoredGame['difficulty'] = 'medium',
  mode: CodeMode = 'letters',
) {
  const secret = generateSecret(length, true, mode)
  games.set(id, { secret, length, difficulty, mode, createdAt: Date.now(), attempts: [] })
  return secret
}

export function getGame(id: string) {
  return games.get(id)
}

export function recordAttempt(id: string, guess: string, bulls: number, cows: number) {
  const g = games.get(id)
  if (!g) return
  g.attempts.push({ guess, bulls, cows })
}

export function deleteGame(id: string) {
  games.delete(id)
}
