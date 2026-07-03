import { NextResponse } from 'next/server'
import { getGame, recordAttempt } from '@/lib/serverGames'
import { CODE_SETS, evaluateGuess, isValidCode } from '@/features/game/utils'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { gameId, guess } = body as { gameId: string; guess: string }
    if (!gameId || !guess) return NextResponse.json({ error: 'missing' }, { status: 400 })

    const g = getGame(gameId)
    if (!g) return NextResponse.json({ error: 'not_found' }, { status: 404 })

    const normalizedGuess = g.mode === 'letters' ? guess.toUpperCase().trim() : guess.trim()
    const allowed = new RegExp(`^[${CODE_SETS[g.mode]}]+$`)

    if (!allowed.test(normalizedGuess)) {
      return NextResponse.json({ error: 'invalid_symbols' }, { status: 400 })
    }

    if (normalizedGuess.length !== g.secret.length) {
      return NextResponse.json({ error: 'invalid_length' }, { status: 400 })
    }

    if (!isValidCode(normalizedGuess)) {
      return NextResponse.json({ error: 'invalid_code' }, { status: 400 })
    }

    // server-side scoring to avoid client tampering
    const { bulls, cows, tiles } = evaluateGuess(g.secret, normalizedGuess)
    recordAttempt(gameId, normalizedGuess, bulls, cows)

    const gameOver = cows === g.secret.length
    return NextResponse.json({ bulls, cows, tiles, attempts: g.attempts.length, gameOver })
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
