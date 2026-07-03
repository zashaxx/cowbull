import { isValidCode, scoreGuess, type CodeMode, type TileState } from '@/features/game/utils'
import { v4 as uuidv4 } from 'uuid'

export type MultiTurn = {
  guess: string
  bulls: number
  cows: number
  tiles: TileState[]
}

export type MultiplayerGame = {
  roomId: string
  length: number
  mode: CodeMode
  player1: { id: string; secret: string; turns: MultiTurn[] }
  player2: { id: string; secret: string; turns: MultiTurn[] } | null
  phase: 'waiting' | 'setup' | 'playing' | 'finished'
  winner: string | null
  createdAt: number
}

const games = new Map<string, MultiplayerGame>()

export function createMultiGame(
  length = 4,
  mode: CodeMode = 'letters',
  secret: string,
): { roomId: string; playerId: string } {
  const roomId = generateRoomCode()
  const playerId = uuidv4()
  games.set(roomId, {
    roomId,
    length,
    mode,
    player1: { id: playerId, secret, turns: [] },
    player2: null,
    phase: 'waiting',
    winner: null,
    createdAt: Date.now(),
  })
  return { roomId, playerId }
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return games.has(code) ? generateRoomCode() : code
}

export function getMultiGame(roomId: string): MultiplayerGame | undefined {
  return games.get(roomId)
}

export function joinMultiGame(
  roomId: string,
  secret: string,
  length: number,
  mode: CodeMode,
): { playerId: string } | null {
  const g = games.get(roomId)
  if (!g || g.player2) return null
  if (g.length !== length || g.mode !== mode) return null

  const playerId = uuidv4()
  g.player2 = { id: playerId, secret, turns: [] }
  g.phase = 'playing'
  return { playerId }
}

export function submitMultiGuess(
  roomId: string,
  playerId: string,
  guess: string,
): { bulls: number; cows: number; tiles: TileState[]; gameOver: boolean; winner: string | null } | null {
  const g = games.get(roomId)
  if (!g || g.phase === 'finished') return null

  const isP1 = g.player1.id === playerId
  const isP2 = g.player2?.id === playerId
  if (!isP1 && !isP2) return null

  const normalizedGuess = g.mode === 'letters' ? guess.toUpperCase().trim() : guess.trim()
  const allowed = new RegExp(`^[${g.mode === 'letters' ? 'ABCDEFGHIJ' : '0123456789'}]+$`)
  if (!allowed.test(normalizedGuess) || normalizedGuess.length !== g.length || !isValidCode(normalizedGuess)) return null

  const player = isP1 ? g.player1 : g.player2!
  const opponentSecret = isP1 ? g.player2!.secret : g.player1.secret

  const result = scoreGuess(opponentSecret, normalizedGuess)
  const tiles = evaluateMultiGuess(opponentSecret, normalizedGuess)

  player.turns.push({ guess: normalizedGuess, bulls: result.bulls, cows: result.cows, tiles })

  if (result.cows === g.length) {
    g.phase = 'finished'
    g.winner = playerId
    return { ...result, tiles, gameOver: true, winner: playerId }
  }

  return { ...result, tiles, gameOver: false, winner: null }
}

function evaluateMultiGuess(secret: string, guess: string): TileState[] {
  const s = secret.toUpperCase().split('')
  const g = guess.toUpperCase().split('')
  const tiles: TileState[] = Array.from({ length: g.length }, () => 'miss')
  const remaining = new Map<string, number>()

  // cow (green) = right place
  for (let i = 0; i < Math.min(s.length, g.length); i++) {
    if (s[i] === g[i]) {
      tiles[i] = 'cow'
      s[i] = ''
      g[i] = ''
    }
  }

  for (const symbol of s) {
    if (symbol) remaining.set(symbol, (remaining.get(symbol) || 0) + 1)
  }

  // bull (orange) = right symbol wrong place
  for (let i = 0; i < g.length; i++) {
    const symbol = g[i]
    if (!symbol) continue
    const count = remaining.get(symbol) || 0
    if (count > 0) {
      tiles[i] = 'bull'
      remaining.set(symbol, count - 1)
    }
  }

  return tiles
}

export function getMultiGameStatus(roomId: string, playerId: string) {
  const g = games.get(roomId)
  if (!g) return null

  const isP1 = g.player1.id === playerId
  const isP2 = g.player2?.id === playerId
  if (!isP1 && !isP2) return null

  const player = isP1 ? g.player1 : g.player2!
  const opponent = isP1 ? g.player2 : g.player1

  return {
    roomId: g.roomId,
    phase: g.phase,
    winner: g.winner,
    myTurns: player.turns,
    opponentTurns: opponent?.turns || [],
    gameStarted: g.phase === 'playing' || g.phase === 'finished',
    opponentPresent: !!g.player2,
  }
}

export function deleteMultiGame(roomId: string) {
  games.delete(roomId)
}
