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
// With `origins` (a map of square -> [earlier squares]), the position can't be changed.
// Instead, a piece can be moved back to where it came from, which calls `onTakeBack`.
export default function BoardEditor({
  fen,
  orientation = 'white',
  lastMove,
  onChange,
  origins,
  onTakeBack,
  children,
}) {
  const elementRef = useRef(null)
  const groundRef = useRef(null)
  const [brush, setBrush] = useState(null) // the piece (or eraser) that clicks put down
  const placement = fen.split(' ')[0]

  useEffect(() => {
    groundRef.current = Chessground(elementRef.current, {
      autoCastle: false,
      premovable: { enabled: false },
      movable: { color: 'both' },
    })
    return () => groundRef.current.destroy()
  }, [])

  useEffect(() => {
    const ground = groundRef.current
    ground.set({
      fen,
      orientation,
      lastMove,
      draggable: { deleteOnDropOff: !origins },
      movable: {
        free: !origins,
        dests: origins ?? undefined,
        showDests: Boolean(origins),
        events: { after: (to, from) => origins && onTakeBack([from, to]) },
      },
      events: {
        change: () => {
          if (!origins && ground.getFen() !== placement) onChange(ground.getFen())
        },
      },
    })
  }, [fen, orientation, lastMove, placement, onChange, origins, onTakeBack])

  // Don't keep a piece selected when switching between the two
  useEffect(() => groundRef.current.selectSquare(null), [origins])

  // With a brush, a click changes the square instead of moving its piece
  useEffect(() => {
    if (!brush || origins) return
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
  }, [brush, placement, onChange, origins])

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
            disabled={Boolean(origins)}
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
      disabled={Boolean(origins)}
      onClick={() => toggle(ERASER)}
    >
      ✕
    </button>
  )

  return children({ board, palette, eraser })
}
