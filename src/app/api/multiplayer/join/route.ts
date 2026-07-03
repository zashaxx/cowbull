import { NextResponse } from 'next/server'
import { getMultiGame, joinMultiGame } from '@/lib/serverMultiplayerGames'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { roomId, length = 4, mode = 'letters', secret } = body

    if (!roomId || !secret) {
      return NextResponse.json({ error: 'Room ID and secret required' }, { status: 400 })
    }

    const game = getMultiGame(roomId)
    if (!game) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 })
    }
    if (game.player2) {
      return NextResponse.json({ error: 'Room is full' }, { status: 400 })
    }

    const result = joinMultiGame(roomId, secret, length, mode)
    if (!result) {
      return NextResponse.json({ error: 'Could not join room' }, { status: 400 })
    }

    return NextResponse.json({ roomId, playerId: result.playerId })
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
