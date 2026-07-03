'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Volume2, VolumeX, Play, RotateCcw, ChevronRight, HelpCircle, X, Copy, Check, UserPlus, Users, FileText } from 'lucide-react'
import { useAudio } from '@/hooks/useAudio'
import { botEasy, botHard, botMedium } from './bot'
import { useGameStore } from './store'
import { evaluateGuess, isValidCode } from './utils'
import type { TileState } from './utils'
import NotePad from './NotePad'

type Phase = 'setup' | 'multiplayer' | 'game'
type Side = 'player' | 'bot'
type MultiView = 'lobby' | 'waiting' | 'playing'

const difficultyOptions = [
  { id: 'easy' as const, label: 'Easy' },
  { id: 'medium' as const, label: 'Medium' },
  { id: 'hard' as const, label: 'Hard' },
]

const modeOptions = [
  { id: 'letters' as const, label: 'Letters' },
  { id: 'numbers' as const, label: 'Numbers' },
]

const lengthOptions = [4, 5, 6, 7]

const ease = [0.645, 0.045, 0.355, 1] as const

function BotFlipTile({ char, state, delay }: { char: string; state?: TileState; delay?: number }) {
  const tileClass = state
    ? `tile tile--sm-bot tile--filled tile--${state}`
    : 'tile tile--sm-bot tile--filled'

  return (
    <motion.div
      className={tileClass}
      initial={{ rotateX: -90, opacity: 0 }}
      animate={{ rotateX: 0, opacity: 1 }}
      transition={{ duration: 0.2, delay: delay ?? 0, ease }}
      style={{ transformStyle: 'preserve-3d' }}
    >
      {char}
    </motion.div>
  )
}

function PlayerFlipTile({ char, state, delay }: { char: string; state?: TileState; delay?: number }) {
  const tileClass = state
    ? `tile tile--filled tile--${state}`
    : 'tile tile--player-submitted'
  return (
    <motion.div
      className={tileClass}
      initial={{ rotateX: -90, opacity: 0 }}
      animate={{ rotateX: 0, opacity: 1 }}
      transition={{ duration: 0.2, delay: delay ?? 0, ease }}
      style={{ transformStyle: 'preserve-3d' }}
    >
      {char}
    </motion.div>
  )
}

function EmptyTile({ isNext }: { isNext?: boolean }) {
  return (
    <div className={`tile ${isNext ? 'tile--next' : ''}`} />
  )
}

function DraftTile({ char }: { char: string }) {
  return (
    <div className="tile tile--filled tile--draft">
      {char}
    </div>
  )
}

function ScoreDisplay({ bulls, cows }: { bulls: number; cows: number }) {
  return (
    <div className="guess-score">
      <span className="bulls">{bulls}B</span> <span className="cows">{cows}C</span>
    </div>
  )
}

function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <motion.div
      className="help-modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="help-modal"
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.2, ease }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3>How to Play</h3>
        <p>Guess the secret code before your opponent.</p>
        <p>
Each guess gives you <strong style={{ color: 'var(--cow-color)' }}>C</strong> (cows) — correct in the right spot — and{' '}
<strong style={{ color: 'var(--bull-color)' }}>B</strong> (bulls) — correct in the wrong spot.
        </p>
        <p>Just start typing. Enter submits. Backspace deletes.</p>
        <div className="help-close">
          <button className="button button--sm" type="button" onClick={onClose}>Got it</button>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function GameClient() {
  const {
    turns, addTurn, updateTurn, setGameId, gameId, difficulty, setDifficulty,
    mode, setMode, codeLength, setCodeLength,
    playerSecret, resetRound, resetAll,
  } = useGameStore()

  const [phase, setPhase] = useState<Phase>('setup')
  const [multiView, setMultiView] = useState<MultiView>('lobby')
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const [muted, setMuted] = useState(false)
  const [winner, setWinner] = useState<Side | null>(null)
  const [showHelp, setShowHelp] = useState(false)
  const [showNotes, setShowNotes] = useState(false)
  const { playClick, playBlip, playSuccess, playError, playKeypress } = useAudio(muted)

  // Multiplayer state
  const [roomId, setRoomId] = useState('')
  const [playerId, setPlayerId] = useState('')
  const [joinRoomInput, setJoinRoomInput] = useState('')
  const [copied, setCopied] = useState(false)
  const [opponentTurns, setOpponentTurns] = useState<{ guess: string; bulls: number; cows: number }[]>([])
  const [gameStarted, setGameStarted] = useState(false)
  const [multiWinner, setMultiWinner] = useState<'player' | 'opponent' | null>(null)

  const guessesRef = useRef<HTMLDivElement | null>(null)

  const playerTurns = useMemo(() => turns.filter((t) => t.source === 'player'), [turns])
  const botTurns = useMemo(() => turns.filter((t) => t.source === 'bot'), [turns])
  const activeMode = mode ?? 'letters'
  const canStart = Boolean(difficulty && mode && playerSecret.length === codeLength)

  // Auto-scroll when any new turn appears
  useEffect(() => {
    if (guessesRef.current) {
      guessesRef.current.scrollTop = guessesRef.current.scrollHeight
    }
  }, [turns.length])

  function pickBotGuess(previousTurns: Array<{ guess: string; bulls: number; cows: number }>) {
    if (difficulty === 'easy') return botEasy(previousTurns, codeLength, activeMode)
    if (difficulty === 'hard') return botHard(previousTurns, codeLength, activeMode)
    return botMedium(previousTurns, codeLength, activeMode)
  }

  async function addBotTurn() {
    // Yield to let browser paint player's animation before blocking on bot computation
    await new Promise((r) => setTimeout(r, 0))
    const botHistory = botTurns.map((t) => ({ guess: t.guess, bulls: t.bulls, cows: t.cows }))
    const botGuess = pickBotGuess(botHistory)
    if (!botGuess) return false
    const { bulls, cows, tiles } = evaluateGuess(playerSecret, botGuess)
    addTurn({ id: `${Date.now()}-bot`, guess: botGuess, bulls, cows, tiles, source: 'bot' })
    if (cows === codeLength) {
      setWinner('bot'); setStatus('Bot cracked your code!'); await playSuccess()
      return true
    }
    setStatus(`${bulls}B ${cows}C`); await playBlip()
    return false
  }

  async function startGame() {
    if (!canStart) { setStatus('Complete all settings.'); return }
    setLoading(true); setStatus('')
    try {
      const res = await fetch('/api/game/new', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ length: codeLength, difficulty, mode: activeMode }),
      })
      if (!res.ok) throw new Error('Could not start game')
      const data = await res.json()
      resetRound(); setGameId(data.gameId); setDraft(''); setWinner(null); setPhase('game')
      await playSuccess()
    } catch { setStatus('Could not start game') }
    finally { setLoading(false) }
  }

  async function submitGuess() {
    if (!gameId || loading || winner || draft.length !== codeLength) return
    setLoading(true); setStatus('')
    const playerGuess = draft
    const turnId = `${Date.now()}-player`
    // Optimistic: show the guess immediately so the user sees it animate in
    addTurn({ id: turnId, guess: playerGuess, bulls: 0, cows: 0, tiles: [], source: 'player' })
    setDraft('')
    try {
      await playClick()
      const res = await fetch('/api/game/guess', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId, guess: playerGuess }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        setStatus(data.error === 'invalid_length' ? `Use ${codeLength} chars.` : 'Invalid guess.')
        await playError(); return
      }
      // Update the optimistic turn with real results
      updateTurn(turnId, { bulls: data.bulls, cows: data.cows, tiles: data.tiles })
      if (data.gameOver) { setWinner('player'); setStatus('You cracked it!'); await playSuccess(); return }
      // Yield to browser so the player's row animation plays before bot computation
      await new Promise((r) => setTimeout(r, 0))
      const botSolved = await addBotTurn()
      if (!botSolved) setStatus(`${data.bulls}B ${data.cows}C`)
    } catch { setStatus('Guess failed'); await playError() }
    finally { setLoading(false) }
  }

  async function submitMultiGuess() {
    if (!roomId || !playerId || loading || multiWinner || draft.length !== codeLength) return
    setLoading(true); setStatus('')
    const playerGuess = draft
    const turnId = `${Date.now()}-player`
    addTurn({ id: turnId, guess: playerGuess, bulls: 0, cows: 0, tiles: [], source: 'player' })
    setDraft('')
    try {
      await playClick()
      const res = await fetch('/api/multiplayer/guess', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId, playerId, guess: playerGuess }),
      })
      const data = await res.json()
      if (!res.ok) { setStatus('Invalid guess.'); await playError(); return }
      updateTurn(turnId, { bulls: data.bulls, cows: data.cows, tiles: data.tiles })
      if (data.gameOver) { setMultiWinner('player'); setStatus('You cracked it!'); await playSuccess(); return }
      setStatus(`${data.bulls}B ${data.cows}C`); await playBlip()
    } catch { setStatus('Guess failed'); await playError() }
    finally { setLoading(false) }
  }

  // Key handler refs
  const submitGuessRef = useRef(submitGuess)
  const submitMultiGuessRef = useRef(submitMultiGuess)
  const playKeypressRef = useRef(playKeypress)
  const phaseRef = useRef(phase)
  const loadingRef = useRef(loading)
  const winnerRef = useRef(winner)
  const multiWinnerRef = useRef(multiWinner)
  const multiViewRef = useRef(multiView)
  const draftLenRef = useRef(draft.length)
  const activeModeRef = useRef(activeMode)
  const codeLengthRef = useRef(codeLength)
  const roomIdRef = useRef(roomId)
  const playerIdRef = useRef(playerId)

  useEffect(() => { submitGuessRef.current = submitGuess })
  useEffect(() => { submitMultiGuessRef.current = submitMultiGuess })
  useEffect(() => { playKeypressRef.current = playKeypress })
  useEffect(() => { phaseRef.current = phase }, [phase])
  useEffect(() => { loadingRef.current = loading }, [loading])
  useEffect(() => { winnerRef.current = winner }, [winner])
  useEffect(() => { multiWinnerRef.current = multiWinner }, [multiWinner])
  useEffect(() => { multiViewRef.current = multiView }, [multiView])
  useEffect(() => { draftLenRef.current = draft.length }, [draft])
  useEffect(() => { activeModeRef.current = activeMode }, [activeMode])
  useEffect(() => { codeLengthRef.current = codeLength }, [codeLength])
  useEffect(() => { roomIdRef.current = roomId }, [roomId])
  useEffect(() => { playerIdRef.current = playerId }, [playerId])

  useEffect(() => {
    function handleKeyInput(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return

      const isSetup = phaseRef.current === 'setup' || (phaseRef.current === 'multiplayer' && multiViewRef.current === 'lobby')
      const isPlaying = phaseRef.current === 'game' || (phaseRef.current === 'multiplayer' && multiViewRef.current === 'playing')

      // Secret code entry during setup / multiplayer lobby
      if (isSetup && !loadingRef.current) {
        const store = useGameStore.getState()
        if (e.key === 'Backspace') {
          e.preventDefault()
          store.setPlayerSecret(store.playerSecret.slice(0, -1))
          return
        }
        const key = e.key.toUpperCase()
        if (activeModeRef.current === 'numbers' && /^[0-9]$/.test(key) && store.playerSecret.length < codeLengthRef.current) {
          const next = store.playerSecret + key
          if (!isValidCode(next)) return
          e.preventDefault()
          store.setPlayerSecret(next)
          playKeypressRef.current()
          return
        }
        if (activeModeRef.current === 'letters' && /^[A-J]$/.test(key) && store.playerSecret.length < codeLengthRef.current) {
          const next = store.playerSecret + key
          if (!isValidCode(next)) return
          e.preventDefault()
          store.setPlayerSecret(next)
          playKeypressRef.current()
          return
        }
        return // Don't fall through to game logic during setup
      }

      // Guess entry during game / multiplayer playing
      if (!isPlaying || loadingRef.current || winnerRef.current || multiWinnerRef.current) return
      if (e.key === 'Enter') {
        e.preventDefault()
        if (phaseRef.current === 'multiplayer') submitMultiGuessRef.current()
        else submitGuessRef.current()
        return
      }
      if (e.key === 'Backspace') { e.preventDefault(); setDraft((prev) => prev.slice(0, -1)); return }
      const key = e.key.toUpperCase()
      if (activeModeRef.current === 'numbers' && /^[0-9]$/.test(key)) {
        e.preventDefault()
        if (draftLenRef.current < codeLengthRef.current) {
          setDraft((prev) => {
            const next = prev + key
            if (!isValidCode(next)) return prev
            playKeypressRef.current()
            return next
          })
        }
        return
      }
      if (activeModeRef.current === 'letters' && /^[A-J]$/.test(key)) {
        e.preventDefault()
        if (draftLenRef.current < codeLengthRef.current) {
          setDraft((prev) => {
            const next = prev + key
            if (!isValidCode(next)) return prev
            playKeypressRef.current()
            return next
          })
        }
      }
    }
    window.addEventListener('keydown', handleKeyInput)
    return () => window.removeEventListener('keydown', handleKeyInput)
  }, [])

  function resetGame() {
    resetAll(); setGameId(undefined); setDraft(''); setWinner(null); setStatus(''); setPhase('setup')
  }

  // --- Multiplayer ---
  async function createRoom() {
    if (playerSecret.length !== codeLength) { setStatus('Set your secret code first.'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/multiplayer/create', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ length: codeLength, mode: activeMode, secret: playerSecret }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setRoomId(data.roomId); setPlayerId(data.playerId); setMultiView('waiting'); setStatus('')
      pollRoom(data.roomId, data.playerId)
    } catch { setStatus('Could not create room') }
    finally { setLoading(false) }
  }

  async function joinRoom() {
    if (!joinRoomInput.trim()) { setStatus('Enter a room code.'); return }
    if (playerSecret.length !== codeLength) { setStatus('Set your secret code first.'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/multiplayer/join', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: joinRoomInput.trim().toUpperCase(), length: codeLength, mode: activeMode, secret: playerSecret }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setRoomId(data.roomId); setPlayerId(data.playerId); setMultiView('waiting'); setStatus('')
      pollRoom(data.roomId, data.playerId)
    } catch (e: unknown) { setStatus(e instanceof Error ? e.message : 'Could not join room') }
    finally { setLoading(false) }
  }

  async function pollRoom(rId: string, pId: string) {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/multiplayer/status?roomId=${rId}&playerId=${pId}`)
        const data = await res.json()
        if (!res.ok) { clearInterval(interval); return }
        if (data.opponentTurns) setOpponentTurns(data.opponentTurns)
        if (data.gameStarted && !gameStarted) setGameStarted(true)
        if (data.myTurns) {
          // Sync turns from server
        }
        if (data.phase === 'finished') {
          clearInterval(interval)
          if (data.winner === pId) setMultiWinner('player')
          else setMultiWinner('opponent')
        }
        if (data.phase === 'setup') {
          setMultiView('playing')
          setPhase('multiplayer')
        }
      } catch { /* ignore polling errors */ }
    }, 1500)
    // Store interval ref for cleanup
    ;(window as unknown as { __pollInterval: ReturnType<typeof setInterval> }).__pollInterval = interval
  }

  // Check for join link on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const joinCode = params.get('join')
    if (joinCode) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setJoinRoomInput(joinCode.toUpperCase())
      setPhase('multiplayer')
    }
  }, [])

  useEffect(() => {
    return () => {
      const interval = (window as unknown as { __pollInterval: ReturnType<typeof setInterval> }).__pollInterval
      if (interval) clearInterval(interval)
    }
  }, [])

  const inviteLink = roomId ? `${window.location.origin}?join=${roomId}` : ''

  function copyLink() {
    navigator.clipboard.writeText(inviteLink).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }

  // --- Render Helpers ---

  function renderDifficultyChip(opt: { id: string; label: string }) {
    const colorClass = opt.id === 'easy' ? 'chip--easy' : opt.id === 'medium' ? 'chip--medium' : 'chip--hard'
    return (
      <button key={opt.id} type="button"
        className={`chip ${colorClass} ${difficulty === opt.id ? 'active' : ''}`}
        onClick={() => setDifficulty(opt.id as 'easy' | 'medium' | 'hard')}>
        {opt.label}
      </button>
    )
  }

  function renderSecretTiles() {
    return (
      <div className="secret-tiles">
        {Array.from({ length: codeLength }, (_, i) => {
          const char = playerSecret[i]
          return (
            <div key={i} className={`secret-tile ${char ? 'secret-tile--filled' : i === playerSecret.length ? 'secret-tile--next' : ''}`}>
              {char || ''}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className={phase === 'game' ? 'page page--game' : 'page page--setup'}>
      <AnimatePresence mode="wait">
        {phase === 'setup' && multiView === 'lobby' ? (
          <motion.section key="setup" className="home-shell"
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.4, ease }}>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.4 }}>
              <h1 className="home-title">Bulls<br />&amp; Cows</h1>
            </motion.div>

            <motion.div className="home-settings" initial="hidden" animate="visible"
              variants={{ visible: { transition: { staggerChildren: 0.07 } } }}>
              <motion.div className="setting-row" custom={0}
                variants={{ hidden: { opacity: 0, y: 20 }, visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.3, ease } }) }}>
                <span className="setting-label">Difficulty</span>
                {difficultyOptions.map(renderDifficultyChip)}
              </motion.div>
              <motion.div className="setting-row" custom={1}
                variants={{ hidden: { opacity: 0, y: 20 }, visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.3, ease } }) }}>
                <span className="setting-label">Mode</span>
                {modeOptions.map((opt) => (
                  <button key={opt.id} type="button" className={`chip ${mode === opt.id ? 'active' : ''}`}
                    onClick={() => setMode(opt.id)}>{opt.label}</button>
                ))}
              </motion.div>
              <motion.div className="setting-row" custom={2}
                variants={{ hidden: { opacity: 0, y: 20 }, visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.3, ease } }) }}>
                <span className="setting-label">Length</span>
                {lengthOptions.map((len) => (
                  <button key={len} type="button" className={`chip chip--sq ${codeLength === len ? 'active chip--medium' : ''}`}
                    onClick={() => setCodeLength(len)}>{len}</button>
                ))}
              </motion.div>
              <motion.div className="input-row" custom={3}
                variants={{ hidden: { opacity: 0, y: 20 }, visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.3, ease } }) }}>
                <label className="input-label">Your secret code</label>
                {renderSecretTiles()}
              </motion.div>
            </motion.div>

            <motion.div className="home-actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4, duration: 0.3 }}>
              <div className="home-actions-row">
                <button className="button button--play" type="button" onClick={startGame} disabled={loading || !canStart}>
                  {loading ? <motion.span animate={{ opacity: [1, 0.3] }} transition={{ duration: 0.6, repeat: Infinity }}>...</motion.span>
                    : <><Play size={16} /> Play</>}
                </button>
              </div>
              <button className="button button--ghost" type="button" onClick={() => setPhase('multiplayer')} disabled={!canStart}>
                <Users size={14} /> Play vs Player
              </button>
            </motion.div>

            <AnimatePresence>{status && <motion.p className="status status--error"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{status}</motion.p>}</AnimatePresence>

            <motion.div className="topbar-actions" style={{ position: 'fixed', top: 16, right: 16 }}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
              <button className="button button--icon" onClick={() => setShowHelp(true)} title="How to play"><HelpCircle size={20} /></button>
              <button className="button button--icon" onClick={() => setMuted((v) => !v)} title={muted ? 'Unmute' : 'Mute'}>
                {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>
            </motion.div>
          </motion.section>
        ) : phase === 'multiplayer' && multiView === 'lobby' ? (
          <motion.section key="multi-lobby" className="home-shell"
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }} transition={{ duration: 0.4, ease }}>
            <h2 className="home-title" style={{ fontSize: 'clamp(1.8rem, 5vw, 2.5rem)' }}>Multiplayer</h2>

            <div className="home-settings">
              <div className="input-row">
                <label className="input-label">Your secret code</label>
                {renderSecretTiles()}
              </div>

              <div className="setting-row">
                <button className="button button--play" type="button" onClick={createRoom} disabled={loading || playerSecret.length !== codeLength}>
                  <Users size={15} /> Create Room
                </button>
              </div>

              <div className="setting-row" style={{ gap: 8, flexDirection: 'column', alignItems: 'center', marginTop: 8 }}>
                <span className="setting-label">Or join existing</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="secret-input" type="text" value={joinRoomInput} onChange={(e) => setJoinRoomInput(e.target.value.toUpperCase())}
                    placeholder="Room code" maxLength={6} autoComplete="off" style={{ width: 160, textTransform: 'uppercase' }} />
                  <button className="button" type="button" onClick={joinRoom} disabled={loading || !joinRoomInput.trim() || playerSecret.length !== codeLength}>
                    <UserPlus size={14} /> Join
                  </button>
                </div>
              </div>
            </div>

            <AnimatePresence>{status && <motion.p className="status status--error"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{status}</motion.p>}</AnimatePresence>

            <button className="button button--ghost" type="button" onClick={() => { setPhase('setup'); setStatus('') }}>
              Back to single player
            </button>
          </motion.section>
        ) : phase === 'multiplayer' && (multiView === 'waiting' || multiView === 'playing') ? (
          <motion.section key="multi-game" className="multi-shell"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12, ease }}>
            <div className="topbar" style={{ maxWidth: 520 }}>
              <h2 className="topbar-title">Room: {roomId}</h2>
              <div className="topbar-actions">
                <button className="button button--icon" onClick={() => setShowNotes(true)} title="Notes"><FileText size={18} /></button>
                <button className="button button--icon" onClick={() => setMuted((v) => !v)}>
                  {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
                <button className="button button--icon" onClick={() => { resetGame(); setMultiView('lobby'); setRoomId(''); setPlayerId(''); setOpponentTurns([]); setGameStarted(false); setMultiWinner(null) }}>
                  <X size={18} /></button>
              </div>
            </div>

            {multiView === 'waiting' && (
              <>
                <div className="multi-status" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
                  <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>Share this code with a friend:</p>
                  <div className="multi-room-code">{roomId}</div>
                  <button className="button" type="button" onClick={copyLink}>
                    {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy Invite Link</>}
                  </button>
                  <div className="multi-player-badge">
                    <span className="dot waiting" /> Waiting for opponent...
                  </div>
                </div>
              </>
            )}

            {multiView === 'playing' && (
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'center' }}>
                <div className="multi-player-badge" style={{ alignSelf: 'center' }}>
                  <span className="dot" /> Opponent connected
                </div>

                <div style={{ width: '100%' }}>
                  <div className="player-header">Your guesses</div>
                  <div className="guesses-list" ref={guessesRef} style={{ maxHeight: '40vh' }}>
                    {playerTurns.map((turn) => (
                      <motion.div key={turn.id} className="guess-row"
                        initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.12, ease }}>
                        <div className="row-tiles" style={{ '--cols': codeLength } as React.CSSProperties}>
                          {Array.from({ length: codeLength }, (_, i) => (
                            <PlayerFlipTile key={i} char={turn.guess[i]} state={multiWinner ? turn.tiles?.[i] : undefined} delay={i * 0.04} />
                          ))}
                        </div>
                        <ScoreDisplay bulls={turn.bulls} cows={turn.cows} />
                      </motion.div>
                    ))}
                    {!multiWinner && (
                      <div className="guess-row">
                        <div className="row-tiles" style={{ '--cols': codeLength } as React.CSSProperties}>
                          {Array.from({ length: codeLength }, (_, i) => {
                            const char = draft[i]
                            if (char) return <DraftTile key={i} char={char} />
                            return <EmptyTile key={i} isNext={i === draft.length} />
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="game-actions">
                    <button className="button button--play" type="button" onClick={submitMultiGuess}
                      disabled={loading || draft.length !== codeLength || Boolean(multiWinner)}>
                      <ChevronRight size={15} /> Enter
                    </button>
                  </div>
                  <AnimatePresence>
                    {multiWinner && (
                      <motion.div className={`winner-banner ${multiWinner === 'opponent' ? 'winner-banner--bot' : ''}`}
                        initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 15 }}>
                        {multiWinner === 'player' ? 'You cracked it!' : 'Opponent won!'}
                      </motion.div>
                    )}
                    {status && <motion.p className="status" initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{status}</motion.p>}
                  </AnimatePresence>
                </div>

                <div className="feed-section">
                  <h3 className="feed-title">Opponent guesses</h3>
                  <div className="multi-opponent-turns">
                    {opponentTurns.length ? opponentTurns.map((t, i) => (
                      <div key={i} className="multi-opponent-turn">
                        <span>{t.guess}</span>
                        <ScoreDisplay bulls={t.bulls} cows={t.cows} />
                      </div>
                    )) : <p className="feed-empty">Waiting for opponent...</p>}
                  </div>
                </div>
              </div>
            )}
          </motion.section>
        ) : (
          <motion.section key="game" className="game-shell"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.12, ease }}
            style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <header className="topbar">
              <button className="button button--icon" onClick={() => setShowHelp(true)} title="How to play"><HelpCircle size={18} /></button>
              <h2 className="topbar-title">Bulls &amp; Cows</h2>
              <div className="topbar-actions">
                <button className="button button--icon" onClick={() => setShowNotes(true)} title="Notes"><FileText size={18} /></button>
                <button className="button button--icon" onClick={() => setMuted((v) => !v)}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
                <button className="button button--icon" onClick={resetGame} title="Menu"><X size={18} /></button>
              </div>
            </header>

            <div className="game-layout">
              <div className="board-section">
                <div className="player-header">Your guesses</div>
                  <div className="guesses-list" ref={guessesRef}>
                    {playerTurns.map((turn) => (
                      <motion.div key={turn.id} className="guess-row"
                        initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.12, ease }}>
                        <div className="row-tiles" style={{ '--cols': codeLength } as React.CSSProperties}>
                          {Array.from({ length: codeLength }, (_, i) => (
                            <PlayerFlipTile key={i} char={turn.guess[i]} state={winner ? turn.tiles?.[i] : undefined} delay={i * 0.04} />
                          ))}
                        </div>
                        <ScoreDisplay bulls={turn.bulls} cows={turn.cows} />
                      </motion.div>
                    ))}
                    {!winner && (
                      <div className="guess-row">
                        <div className="row-tiles" style={{ '--cols': codeLength } as React.CSSProperties}>
                          {Array.from({ length: codeLength }, (_, i) => {
                            const char = draft[i]
                            if (char) return <DraftTile key={i} char={char} />
                            return <EmptyTile key={i} isNext={i === draft.length} />
                          })}
                        </div>
                      </div>
                    )}
                </div>

                <div className="game-actions">
                  <button className="button button--play" type="button" onClick={submitGuess}
                    disabled={loading || draft.length !== codeLength || Boolean(winner)}>
                    <ChevronRight size={15} /> Enter
                  </button>
                  <button className="button" type="button" onClick={startGame} disabled={loading}>
                    <RotateCcw size={14} /> New
                  </button>
                </div>

                <AnimatePresence>
                  {winner && (
                    <motion.div className={`winner-banner ${winner === 'bot' ? 'winner-banner--bot' : ''}`}
                      initial={{ opacity: 0, scale: 0.9, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }} transition={{ type: 'spring', stiffness: 200, damping: 15 }}>
                      {winner === 'player' ? 'You cracked it!' : 'Bot wins!'}
                    </motion.div>
                  )}
                  {status && (
                    <motion.p className={`status ${status.includes('Bot cracked') ? 'status--error' : status.includes('cracked') ? 'status--success' : ''}`}
                      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{status}</motion.p>
                  )}
                </AnimatePresence>
              </div>

              <aside className="feed-section">
                <h3 className="feed-title">Bot guesses</h3>
                <div className="feed-list">
                  {botTurns.length ? botTurns.map((t) => (
                    <motion.div key={t.id} className="feed-item"
                      initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.12, ease }}>
                      <div className="guess-row guess-row--bot">
                        <div className="row-tiles" style={{ '--cols': codeLength } as React.CSSProperties}>
                          {Array.from({ length: codeLength }, (_, i) => (
                            <BotFlipTile key={i} char={t.guess[i]} state={t.tiles?.[i]} delay={i * 0.02} />
                          ))}
                        </div>
                        <ScoreDisplay bulls={t.bulls} cows={t.cows} />
                      </div>
                    </motion.div>
                  )) : <motion.p className="feed-empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>Waiting...</motion.p>}
                </div>
              </aside>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>{showHelp && <HelpModal onClose={() => setShowHelp(false)} />}</AnimatePresence>
      <AnimatePresence>{showNotes && <NotePad onClose={() => setShowNotes(false)} />}</AnimatePresence>
    </div>
  )
}
