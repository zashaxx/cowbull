import { create } from 'zustand'
import type { TileState } from './utils'

export type Turn = { id: string; guess: string; bulls: number; cows: number; tiles: TileState[]; source: 'player' | 'bot' }

type GameState = {
  gameId?: string
  turns: Turn[]
  difficulty?: 'easy' | 'medium' | 'hard'
  mode?: 'letters' | 'numbers'
  codeLength: number
  playerSecret: string
  loading: boolean
  setDifficulty: (d: NonNullable<GameState['difficulty']>) => void
  setMode: (mode: NonNullable<GameState['mode']>) => void
  setCodeLength: (length: number) => void
  setPlayerSecret: (s: string) => void
  addTurn: (turn: Turn) => void
  updateTurn: (id: string, data: Partial<Turn>) => void
  resetRound: () => void
  resetAll: () => void
  setGameId: (id?: string) => void
}

export const useGameStore = create<GameState>((set) => ({
  gameId: undefined,
  turns: [],
  difficulty: undefined,
  mode: undefined,
  codeLength: 5,
  playerSecret: '',
  loading: false,
  setDifficulty: (d) => set({ difficulty: d }),
  setMode: (mode) => set({ mode }),
  setCodeLength: (length) => set({ codeLength: Math.min(7, Math.max(4, Math.floor(length))) }),
  setPlayerSecret: (s) => set({ playerSecret: s }),
  addTurn: (turn) => set((state) => ({ turns: [...state.turns, turn] })),
  updateTurn: (id, data) => set((state) => ({ turns: state.turns.map((t) => t.id === id ? { ...t, ...data } : t) })),
  resetRound: () => set({ turns: [], gameId: undefined }),
  resetAll: () => set({ turns: [], gameId: undefined, difficulty: undefined, mode: undefined, codeLength: 5, playerSecret: '' }),
  setGameId: (id) => set({ gameId: id }),
}))
