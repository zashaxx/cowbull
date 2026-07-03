'use client'

import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Minus, Plus, Trash2, X } from 'lucide-react'

type NotePadProps = {
  onClose: () => void
}

export default function NotePad({ onClose }: NotePadProps) {
  const [text, setText] = useState('')
  const [fontSize, setFontSize] = useState(16)
  const [pos, setPos] = useState({ x: 100, y: 80 })
  const dragging = useRef(false)
  const dragOffset = useRef({ x: 0, y: 0 })
  const panelRef = useRef<HTMLDivElement>(null)

  function onMouseDown(e: React.MouseEvent) {
    dragging.current = true
    const rect = panelRef.current?.getBoundingClientRect()
    dragOffset.current = { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) }
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }

  function onMouseMove(e: MouseEvent) {
    if (!dragging.current) return
    setPos({ x: e.clientX - dragOffset.current.x, y: e.clientY - dragOffset.current.y })
  }

  function onMouseUp() {
    dragging.current = false
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }

  return (
    <motion.div
      ref={panelRef}
      className="notepad"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      style={{ left: pos.x, top: pos.y, position: 'fixed', zIndex: 1000 }}
    >
      <div className="notepad-titlebar" onMouseDown={onMouseDown}>
        <span>Notes</span>
        <div className="notepad-titlebar-actions">
          <button className="notepad-btn" onClick={() => setFontSize((s) => Math.max(10, s - 2))} title="Zoom out"><Minus size={14} /></button>
          <button className="notepad-btn" onClick={() => setFontSize((s) => Math.min(36, s + 2))} title="Zoom in"><Plus size={14} /></button>
          <button className="notepad-btn" onClick={() => setText('')} title="Clear"><Trash2 size={14} /></button>
          <button className="notepad-btn" onClick={onClose} title="Close"><X size={14} /></button>
        </div>
      </div>
      <textarea
        className="notepad-body"
        value={text}
        onChange={(e) => setText(e.target.value)}
        style={{ fontSize }}
        placeholder="Type here..."
        autoFocus
      />
    </motion.div>
  )
}
