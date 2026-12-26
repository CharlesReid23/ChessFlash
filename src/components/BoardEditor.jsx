import { useEffect, useRef, useState } from 'react'
import { Chessground } from '@lichess-org/chessground'

import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.brown.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'
import './Board.css'

const ROLES = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn']
const PIECES = ['white', 'black'].flatMap((color) => ROLES.map((role) => ({ color, role })))
const ERASER = 'eraser'

// A board where pieces can be put anywhere. `onChange` gets the new piece placement
// (the first part of a FEN). `children` is a function that gets the board, the palette
// of spare pieces and the eraser, and returns them laid out on the page.
export default function BoardEditor({ fen, lastMove, onChange, children }) {
  const elementRef = useRef(null)
  const groundRef = useRef(null)
  const [brush, setBrush] = useState(null) // the piece (or eraser) that clicks put down
  const placement = fen.split(' ')[0]

  useEffect(() => {
    groundRef.current = Chessground(elementRef.current, {
      autoCastle: false,
      premovable: { enabled: false },
      draggable: { deleteOnDropOff: true },
      movable: { free: true, color: 'both', showDests: false },
    })
    return () => groundRef.current.destroy()
  }, [])

  useEffect(() => {
    const ground = groundRef.current
    ground.set({
      fen,
      lastMove,
      events: {
        change: () => {
          if (ground.getFen() !== placement) onChange(ground.getFen())
        },
      },
    })
  }, [fen, lastMove, placement, onChange])

  // With a brush, a click changes the square instead of moving its piece
  useEffect(() => {
    if (!brush) return
    const element = elementRef.current

    function paint(event) {
      if (event.button > 0) return // only left click or touch
      event.preventDefault()
      event.stopPropagation() // keep it from chessground
      const { clientX, clientY } = event.touches?.[0] ?? event
      const square = groundRef.current.getKeyAtDomPos([clientX, clientY])
      if (!square) return
      groundRef.current.setPieces(new Map([[square, brush === ERASER ? undefined : brush]]))
      if (groundRef.current.getFen() !== placement) onChange(groundRef.current.getFen())
    }

    const options = { capture: true, passive: false }
    element.addEventListener('mousedown', paint, options)
    element.addEventListener('touchstart', paint, options)
    return () => {
      element.removeEventListener('mousedown', paint, options)
      element.removeEventListener('touchstart', paint, options)
    }
  }, [brush, placement, onChange])

  function toggle(next) {
    setBrush(brush === next ? null : next)
  }

  // Mouse only: with touch, chessground would cancel the tap that picks a brush
  function dragOut(piece, event) {
    // `true` lets it replace a piece that is already on the square
    groundRef.current.dragNewPiece(piece, event.nativeEvent, true)
  }

  const board = <div ref={elementRef} className="board" />
  const palette = (
    <div className="palette cg-wrap">
      {PIECES.map((piece) => {
        const name = `${piece.color} ${piece.role}`
        return (
          <button
            key={name}
            title={name}
            aria-label={name}
            aria-pressed={brush === piece}
            onClick={() => toggle(piece)}
            onMouseDown={(event) => dragOut(piece, event)}
            // Chessground's piece images only work on its own <piece> element
            dangerouslySetInnerHTML={{ __html: `<piece class="${name}"></piece>` }}
          />
        )
      })}
    </div>
  )
  const eraser = (
    <button
      title="Erase"
      aria-label="Erase"
      aria-pressed={brush === ERASER}
      onClick={() => toggle(ERASER)}
    >
      ✕
    </button>
  )

  return children({ board, palette, eraser })
}
