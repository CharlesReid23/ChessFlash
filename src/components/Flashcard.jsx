import { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import Board from './Board'
import MoveList from './MoveList'
import './Flashcard.css'

const REPLY_DELAY = 600 // ms before the opponent's response is played
const WHEEL_STEP = 50 // px of scrolling per move, less than one notch of a mouse wheel

// Combine answers and responses into one line: answer, response, answer, ...
function buildLine(game, card) {
  const line = []
  card.answer.forEach((san, i) => {
    line.push(game.move(san))
    const response = card.responses?.[i]
    if (response) line.push(game.move(response))
  })
  return line
}

// Move the viewed position by `delta` moves. null means the latest position.
function shiftView(viewed, delta, moveCount) {
  const next = (viewed ?? moveCount) + delta
  return next >= moveCount ? null : Math.max(0, next)
}

export default function Flashcard({ card, onNext }) {
  const [played, setPlayed] = useState(0) // how many moves of the line are on the board
  const [wrongMove, setWrongMove] = useState(null) // the last rejected move
  const [revealed, setRevealed] = useState(false)
  const [tries, setTries] = useState([])
  const frameRef = useRef(null) // the element around the board
  const [viewed, setViewed] = useState(null) // moves shown after stepping back, null = all

  const game = new Chess()
  game.loadPgn(card.pgn)
  const history = game.history({ verbose: true })
  const startFen = game.fen()
  const orientation = game.turn() === 'w' ? 'white' : 'black'
  const line = buildLine(game, card)

  // Every move so far. The rest of the line stays hidden from the user.
  const moves = [...history, ...line.slice(0, played)]
  const latest = moves[moves.length - 1]

  // The position on the board, which may be an earlier one
  const live = viewed === null
  const position = live ? moves.length : viewed
  const current = moves[position - 1]
  const fen = current?.after ?? moves[0]?.before ?? startFen

  // Even positions in the line are the user's moves, odd ones are responses
  const finished = played === line.length
  const replying = !finished && played % 2 === 1
  const expected = !finished && !replying ? line[played] : null
  const step = Math.floor(played / 2) + 1

  useEffect(() => {
    if (!replying) return
    const timer = setTimeout(() => setPlayed(played + 1), REPLY_DELAY)
    return () => clearTimeout(timer)
  }, [replying, played])

  // Scroll over the board to step through the moves: up is forward, down is back.
  // React's onWheel can't stop the page from scrolling, so add the listener here.
  const moveCount = moves.length
  useEffect(() => {
    const frame = frameRef.current
    let scrolled = 0 // trackpads send many small scrolls, so add them up

    function handleWheel(event) {
      if (event.ctrlKey) return // zooming the page
      event.preventDefault()
      if (event.buttons) return // dragging a piece

      // Some browsers measure in lines instead of pixels
      const pixels = event.deltaMode === 1 ? event.deltaY * 33 : event.deltaY
      if (pixels * scrolled < 0) scrolled = 0 // changed direction
      scrolled += pixels
      if (Math.abs(scrolled) < WHEEL_STEP) return

      const delta = scrolled < 0 ? 1 : -1
      scrolled = 0
      setViewed((viewed) => shiftView(viewed, delta, moveCount))
    }

    frame.addEventListener('wheel', handleWheel, { passive: false })
    return () => frame.removeEventListener('wheel', handleWheel)
  }, [moveCount])

  function handleMove(from, to) {
    if (!expected || !live) return

    if (from === expected.from && to === expected.to) {
      setPlayed(played + 1)
      setWrongMove(null)
      setRevealed(false)
      return
    }

    // Leave `played` alone, so the board goes back to the same position
    const attempt = new Chess(fen).move({ from, to, promotion: 'q' })
    setTries([...tries, attempt.san])
    setWrongMove(attempt)
  }

  function restart() {
    setPlayed(0)
    setWrongMove(null)
    setRevealed(false)
    setTries([])
    setViewed(null)
  }

  function stepBy(delta) {
    setViewed(shiftView(viewed, delta, moveCount))
  }

  const arrows =
    live && revealed && expected
      ? [{ orig: expected.from, dest: expected.to, brush: 'green' }]
      : []

  // Feedback shown under the prompt
  let message = ''
  let messageClass = 'status'
  if (!live) {
    message = '» to continue'
  } else if (finished) {
    message = `✓ ${card.answer.join(', ')}`
    messageClass = 'status correct'
  } else if (replying) {
    message = `✓ ${latest.san}`
    messageClass = 'status correct'
  } else if (revealed) {
    message = `Answer: ${expected.san}`
  } else if (wrongMove) {
    message = `✗ ${wrongMove.san}`
    messageClass = 'status wrong'
  }

  return (
    <div className="flashcard">
      <div className="board-column">
        <div ref={frameRef} className={live && wrongMove ? 'board-frame wrong' : 'board-frame'}>
          <Board
            fen={fen}
            lastMove={current && [current.from, current.to]}
            wrongMove={live ? wrongMove : null}
            orientation={orientation}
            interactive={live && expected !== null}
            arrows={arrows}
            onMove={handleMove}
          />
        </div>

        <div className="card-info">
          <div className="text-box">
            <p>{card.prompt}</p>
            {card.answer.length > 1 && (
              <p>{Math.min(step, card.answer.length)} / {card.answer.length}</p>
            )}
            <p role="status" className={messageClass}>{message}</p>
          </div>

          <div className="card-buttons">
            {wrongMove && !revealed && (
              <button onClick={() => setRevealed(true)}>Answer</button>
            )}
            {finished && <button onClick={restart}>Again</button>}
            {(wrongMove || finished) && <button onClick={onNext}>Next</button>}
          </div>
        </div>
      </div>

      <div>
        <MoveList moves={moves} current={current} tries={tries} />
        <div className="move-controls">
          <button onClick={restart} title="Reset card" aria-label="Reset card">↺</button>
          <button
            onClick={() => stepBy(-1)}
            disabled={position === 0}
            title="Back one move"
            aria-label="Back one move"
          >
            ‹
          </button>
          <button
            onClick={() => stepBy(1)}
            disabled={live}
            title="Forward one move"
            aria-label="Forward one move"
          >
            ›
          </button>
          <button
            onClick={() => setViewed(null)}
            disabled={live}
            title="Go to the last move"
            aria-label="Go to the last move"
          >
            »
          </button>
        </div>
      </div>
    </div>
  )
}
