import { CODE_SETS, scoreGuess, type CodeMode } from './utils'

const candidateCache = new Map<string, string[]>()

function generateCandidates(length = 4, mode: CodeMode = 'letters') {
  const key = `${length}-${mode}`
  const cached = candidateCache.get(key)
  if (cached) return cached

  const symbols = CODE_SETS[mode].split('')

  const results: string[] = []
  const cur: string[] = []
  const counts = new Map<string, number>()
  const MAX = 50000

  function backtrack(repeatUsed: boolean) {
    if (results.length >= MAX) return
    if (cur.length === length) {
      results.push(cur.join(''))
      return
    }
    for (const symbol of symbols) {
      if (results.length >= MAX) return
      const count = counts.get(symbol) || 0
      if (count >= 2) continue
      if (count >= 1 && repeatUsed) continue

      counts.set(symbol, count + 1)
      cur.push(symbol)
      backtrack(repeatUsed || count >= 1)
      cur.pop()
      counts.set(symbol, count)
    }
  }

  backtrack(false)
  candidateCache.set(key, results)
  return results
}

function filterCandidates(candidates: string[], prev: { guess: string; bulls: number; cows: number }[]) {
  let filtered = candidates
  for (const p of prev) {
    filtered = filtered.filter((c) => {
      const s = scoreGuess(c, p.guess)
      return s.bulls === p.bulls && s.cows === p.cows
    })
  }
  return filtered
}

function safePick(candidates: string[], all: string[]): string {
  if (candidates.length > 0) return candidates[0]
  // Fallback: pick a random guess from the full set
  return all[Math.floor(Math.random() * all.length)]
}

function pickFirstGuess(length: number, mode: CodeMode): string {
  const symbols = CODE_SETS[mode].split('')
  const step = Math.max(1, Math.floor(symbols.length / (length + 1)))
  return Array.from({ length }, (_, i) => symbols[Math.min(step * (i + 1), symbols.length - 1)]).join('')
}

function minimaxSelect(
  candidates: string[],
  evalTarget: number,
  guessTarget: number,
): string {
  if (candidates.length <= 2) return candidates[0]

  // Full minimax when the set is small enough
  if (candidates.length <= evalTarget) {
    let best = candidates[0]
    let bestScore = Infinity
    for (const guess of candidates) {
      const partitions = new Map<string, number>()
      for (const secret of candidates) {
        const s = scoreGuess(secret, guess)
        const key = `${s.bulls}-${s.cows}`
        partitions.set(key, (partitions.get(key) || 0) + 1)
      }
      const worst = Math.max(...partitions.values())
      if (worst < bestScore) {
        bestScore = worst
        best = guess
      }
    }
    return best
  }

  // Sampled minimax for large sets
  const stepE = Math.max(1, Math.floor(candidates.length / evalTarget))
  const secrets = candidates.filter((_, i) => i % stepE === 0)

  const stepG = Math.max(1, Math.floor(candidates.length / guessTarget))
  const guesses = candidates.filter((_, i) => i % stepG === 0)

  let best = guesses[0]
  let bestScore = Infinity
  for (const guess of guesses) {
    const partitions = new Map<string, number>()
    for (const secret of secrets) {
      const s = scoreGuess(secret, guess)
      const key = `${s.bulls}-${s.cows}`
      partitions.set(key, (partitions.get(key) || 0) + 1)
    }
    const worst = Math.max(...partitions.values())
    if (worst < bestScore) {
      bestScore = worst
      best = guess
    }
  }
  return best
}

export function botEasy(prev: { guess: string; bulls: number; cows: number }[], length = 4, mode: CodeMode = 'letters'): string {
  const all = generateCandidates(length, mode)

  if (prev.length === 0) {
    return pickFirstGuess(length, mode)
  }

  const candidates = filterCandidates(all, prev)

  if (candidates.length === 0) return safePick(candidates, all)
  if (candidates.length <= 2) return candidates[0]

  const guess = minimaxSelect(candidates, 500, 400)

  // Add slight randomness to stay beatable — pick from top 3
  const idx = candidates.indexOf(guess)
  const topN = Math.max(1, Math.min(3, Math.ceil(candidates.length * 0.05)))
  const start = Math.max(0, idx - Math.floor(topN / 2))
  const pool = candidates.slice(start, start + topN)
  return pool[Math.floor(Math.random() * pool.length)]
}

export function botMedium(prev: { guess: string; bulls: number; cows: number }[], length = 4, mode: CodeMode = 'letters'): string {
  const all = generateCandidates(length, mode)

  if (prev.length === 0) {
    return pickFirstGuess(length, mode)
  }

  const candidates = filterCandidates(all, prev)

  if (candidates.length === 0) return safePick(candidates, all)
  if (candidates.length <= 2) return candidates[0]

  return minimaxSelect(candidates, 900, 600)
}

export function botHard(prev: { guess: string; bulls: number; cows: number }[], length = 4, mode: CodeMode = 'letters'): string {
  const all = generateCandidates(length, mode)

  if (prev.length === 0) {
    return pickFirstGuess(length, mode)
  }

  const candidates = filterCandidates(all, prev)

  if (candidates.length === 0) return safePick(candidates, all)
  if (candidates.length <= 2) return candidates[0]

  return minimaxSelect(candidates, 1400, 900)
}
