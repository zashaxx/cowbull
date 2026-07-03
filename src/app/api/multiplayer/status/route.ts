import { NextResponse } from 'next/server'
import { getMultiGameStatus } from '@/lib/serverMultiplayerGames'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const roomId = searchParams.get('roomId')
    const playerId = searchParams.get('playerId')

    if (!roomId || !playerId) {
      return NextResponse.json({ error: 'missing' }, { status: 400 })
    }

    const status = getMultiGameStatus(roomId, playerId)
    if (!status) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 })
    }

    return NextResponse.json(status)
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
