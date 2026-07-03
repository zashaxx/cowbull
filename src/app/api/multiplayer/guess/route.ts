import { NextResponse } from 'next/server'
import { submitMultiGuess } from '@/lib/serverMultiplayerGames'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { roomId, playerId, guess } = body

    if (!roomId || !playerId || !guess) {
      return NextResponse.json({ error: 'missing' }, { status: 400 })
    }

    const result = submitMultiGuess(roomId, playerId, guess)
    if (!result) {
      return NextResponse.json({ error: 'invalid' }, { status: 400 })
    }

    return NextResponse.json(result)
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
