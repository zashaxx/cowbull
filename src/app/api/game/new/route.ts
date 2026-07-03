import { NextResponse } from 'next/server'
import { v4 as uuidv4 } from 'uuid'
import type { CodeMode } from '@/features/game/utils'
import { createGame } from '@/lib/serverGames'

export async function POST(request: Request) {
  let length = 4
  let difficulty: 'easy' | 'medium' | 'hard' = 'medium'
  let mode: CodeMode = 'letters'

  try {
    const body = await request.json()
    if (typeof body?.length === 'number') {
      length = Math.min(7, Math.max(4, Math.floor(body.length)))
    }
    if (body?.difficulty === 'easy' || body?.difficulty === 'medium' || body?.difficulty === 'hard') {
      difficulty = body.difficulty
    }
    if (body?.mode === 'letters' || body?.mode === 'numbers') {
      mode = body.mode
    }
  } catch {
    // fall back to defaults when the request has no JSON body
  }

  const id = uuidv4()
  createGame(id, length, difficulty, mode)
  return NextResponse.json({ gameId: id, length, difficulty, mode })
}
