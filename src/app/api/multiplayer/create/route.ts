import { NextResponse } from 'next/server'
import { createMultiGame } from '@/lib/serverMultiplayerGames'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { length = 4, mode = 'letters', secret } = body

    if (!secret || typeof secret !== 'string') {
      return NextResponse.json({ error: 'Secret code required' }, { status: 400 })
    }

    const { roomId, playerId } = createMultiGame(length, mode, secret)
    return NextResponse.json({ roomId, playerId })
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
