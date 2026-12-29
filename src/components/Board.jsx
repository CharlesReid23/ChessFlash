import { useEffect, useRef } from 'react'
import { Chessground } from '@lichess-org/chessground'
import { Chess } from 'chess.js'

import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.brown.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'
import './Board.css'

// For a castling move, the square of the rook. Otherwise null.
function castlingRook(move) {
  if (move.isKingsideCastle()) return `h${move.from[1]}`
  if (move.isQueensideCastle()) return `a${move.from[1]}`
  return null
}

// Build a map of "from square" -> [legal "to" squares]. While the king is `held`, it can
// also castle by being dropped on the rook, so that square is marked too. Not after only
// clicking the king: then a click on the rook has to select the rook.
function getLegalMoves(chess, held) {
  const dests = new Map()
  for (const move of chess.moves({ verbose: true })) {
    if (!dests.has(move.from)) dests.set(move.from, [])
    dests.get(move.from).push(move.to)
    const rook = move.from === held && castlingRook(move)
    if (rook) dests.get(move.from).push(rook)
  }
  return dests
}

// A round ✓ or ✗ on the top right corner of a square, like in Lichess puzzles
function markShape({ square, correct }, orientation) {
  // At the edge of the board, keep it inside so it isn't cut off
  const [rightFile, topRank] = orientation === 'white' ? 'h8' : 'a1'
  const x = square[0] === rightFile ? 78 : 95 // in percent of the square
  const y = square[1] === topRank ? 22 : 5
  const symbol = correct ? 'M-9 1 L-3 7 L9 -6' : 'M-7 -7 L7 7 M7 -7 L-7 7'
  return {
    orig: square,
    customSvg: {
      html: `<g class="move-mark ${correct ? 'correct' : 'wrong'}" transform="translate(${x} ${y})">
        <circle r="20" /><path d="${symbol}" />
      </g>`,
    },
  }
}

export default function Board({
  fen,
  orientation = 'white',
  lastMove,
  wrongMove, // a rejected move, whose squares are marked red
  mark, // { square, correct }: a square to show a ✓ or ✗ on
  onMove,
  interactive = true,
  arrows = [],
}) {
  const elementRef = useRef(null) // the <div> on the page
  const groundRef = useRef(null) // the chessground instance
  const heldRef = useRef(null) // the square where the mouse or finger went down

  // 1. Create the board once, and clean it up when removed
  useEffect(() => {
    // Without animation at first, so the pieces don't fly in from the starting position
    groundRef.current = Chessground(elementRef.current, { animation: { enabled: false } })
    return () => groundRef.current.destroy()
  }, [])

  // 2. Update the board whenever the props change. Chessground has already moved
  // the piece by the time onMove runs, so setting the fen also undoes wrong moves.
  useEffect(() => {
    const chess = new Chess(fen)
    const turn = chess.turn() === 'w' ? 'white' : 'black'

    groundRef.current.set({
      fen,
      orientation,
      lastMove,
      turnColor: turn,
      check: chess.inCheck(),
      highlight: {
        custom: new Map(
          wrongMove ? [[wrongMove.from, 'wrong-move'], [wrongMove.to, 'wrong-move']] : [],
        ),
      },
      movable: {
        free: false, // only allow the moves listed in dests
        color: interactive ? turn : undefined, // undefined locks the board
        dests: getLegalMoves(chess, heldRef.current),
        events: {
          after: (from, to) => {
            // Dropping it on the rook is the same move as the usual two squares
            const castling = chess
              .moves({ square: from, verbose: true })
              .find((move) => castlingRook(move) === to)
            onMove(from, castling ? castling.to : to)
          },
        },
      },
      drawable: {
        autoShapes: mark ? [...arrows, markShape(mark, orientation)] : arrows,
      },
    })
    groundRef.current.set({ animation: { enabled: true } })
  }, [fen, orientation, lastMove, wrongMove, mark, onMove, interactive, arrows])

  // 3. Keep track of the held piece, for castling
  useEffect(() => {
    const element = elementRef.current
    const chess = new Chess(fen)

    function hold(square) {
      heldRef.current = square
      const ground = groundRef.current
      // There are no moves right after one was played, until the board is updated
      if (ground.state.movable.dests) {
        ground.set({ movable: { dests: getLegalMoves(chess, square) } })
      }
    }
    function press(event) {
      if (event.button > 0) return // only left click or touch
      const { clientX, clientY } = event.touches?.[0] ?? event
      hold(groundRef.current.getKeyAtDomPos([clientX, clientY]) ?? null)
    }
    const release = () => heldRef.current && hold(null)

    // Chessground listens on the element and the document. Press has to run before it,
    // and release after it.
    const options = { capture: true, passive: true }
    element.addEventListener('mousedown', press, options)
    element.addEventListener('touchstart', press, options)
    window.addEventListener('mouseup', release)
    window.addEventListener('touchend', release)
    return () => {
      element.removeEventListener('mousedown', press, options)
      element.removeEventListener('touchstart', press, options)
      window.removeEventListener('mouseup', release)
      window.removeEventListener('touchend', release)
    }
  }, [fen])

  return <div ref={elementRef} className="board" />
}
