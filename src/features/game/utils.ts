/**
 * Pure game logic utilities for Bulls and Cows.
 */

export type CodeMode = 'letters' | 'numbers'

export type TileState = 'bull' | 'cow' | 'miss'

export const CODE_SETS: Record<CodeMode, string> = {
  letters: 'ABCDEFGHIJ',
  numbers: '0123456789',
}

/** Check if a code follows the one-repeat rule: at most one symbol appears twice, none more than twice. */
export function isValidCode(code: string): boolean {
  const counts = new Map<string, number>()
  let hasRepeat = false
  for (const ch of code) {
    const c = (counts.get(ch) || 0) + 1
    if (c > 2) return false
    if (c === 2) {
      if (hasRepeat) return false
      hasRepeat = true
    }
    counts.set(ch, c)
  }
  return true
}

/** Generate a secret code of given length. When allowRepeat=true, at most one letter can appear twice. */
export function generateSecret(length = 4, allowRepeat = false, mode: CodeMode = 'letters'): string {
  const symbols = CODE_SETS[mode].split('')
  const out: string[] = []
  const used = new Set<string>()
  let repeatSymbol: string | null = null
  while (out.length < length) {
    const idx = Math.floor(Math.random() * symbols.length)
    const symbol = symbols[idx]
    if (!allowRepeat) {
      if (used.has(symbol)) continue
      used.add(symbol)
      out.push(symbol)
    } else {
      if (repeatSymbol !== null && symbol === repeatSymbol) {
        const count = out.filter(s => s === symbol).length
        if (count >= 2) continue
      } else if (used.has(symbol)) {
        if (repeatSymbol !== null) continue
        repeatSymbol = symbol
      }
      used.add(symbol)
      out.push(symbol)
    }
  }
  return out.join('')
}

/** Score a guess against a secret. Returns cows (right place) and bulls (wrong place). */
export function scoreGuess(secret: string, guess: string): { bulls: number; cows: number } {
  const evaluation = evaluateGuess(secret, guess)
  return {
    bulls: evaluation.bulls,
    cows: evaluation.cows,
  }
}

/** Evaluate a guess and return tile states for each position.
 *  cow (green) = right place, bull (orange) = right symbol wrong place. */
export function evaluateGuess(secret: string, guess: string): { bulls: number; cows: number; tiles: TileState[] } {
  let bulls = 0
  let cows = 0
  const s = secret.toUpperCase().split('')
  const g = guess.toUpperCase().split('')
  const tiles: TileState[] = Array.from({ length: g.length }, () => 'miss')
  const remainingCounts = new Map<string, number>()

  // First pass: mark correct positions as cows (green, right place)
  for (let i = 0; i < Math.min(s.length, g.length); i++) {
    if (s[i] === g[i]) {
      cows++
      tiles[i] = 'cow'
      s[i] = ''
      g[i] = ''
    }
  }

  for (const symbol of s) {
    if (!symbol) continue
    remainingCounts.set(symbol, (remainingCounts.get(symbol) || 0) + 1)
  }

  // Second pass: mark wrong positions as bulls (orange, right symbol wrong place)
  for (let i = 0; i < g.length; i++) {
    const symbol = g[i]
    if (!symbol) continue
    const count = remainingCounts.get(symbol) || 0
    if (count > 0) {
      bulls++
      tiles[i] = 'bull'
      remainingCounts.set(symbol, count - 1)
    }
  }

  return { bulls, cows, tiles }
}
