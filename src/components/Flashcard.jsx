import { useEffect, useState } from 'react'
import { Chess } from 'chess.js'
import Board from './Board'
import MoveList from './MoveList'
import './Flashcard.css'

const REPLY_DELAY = 600 // ms before the opponent's response is played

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

export default function Flashcard({ card, onNext }) {
  const [played, setPlayed] = useState(0) // how many moves of the line are on the board
  const [wrongMove, setWrongMove] = useState(null) // the last rejected move
  const [revealed, setRevealed] = useState(false)
  const [tries, setTries] = useState([])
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

  function goTo(index) {
    setViewed(index >= moves.length ? null : Math.max(0, index))
  }

  const arrows =
    live && revealed && expected
      ? [{ orig: expected.from, dest: expected.to, brush: 'green' }]
      : []

  // Feedback shown under the prompt
  let message = ''
  let messageClass = 'status'
  if (!live) {
    message = 'Earlier position. Press » to continue.'
  } else if (finished) {
    message = `Correct: ${card.answer.join(', ')}`
    messageClass = 'status correct'
  } else if (replying) {
    message = `Correct: ${latest.san}`
    messageClass = 'status correct'
  } else if (revealed) {
    message = `The answer is ${expected.san}`
  } else if (wrongMove) {
    message = `✗ ${wrongMove.san} is not quite right. Try again!`
    messageClass = 'status wrong'
  }

  return (
    <div className="flashcard">
      <div className="board-column">
        <div className={live && wrongMove ? 'board-frame wrong' : 'board-frame'}>
          <Board
            fen={fen}
            lastMove={current && [current.from, current.to]}
            wrongMove={live ? wrongMove : null}
            orientation={orientation}
            interactive={live && expected !== null}
            arrows={arrows}
            onMove={handleMove}
          />
          {/* A new key restarts the flash on every wrong move */}
          {wrongMove && <div key={tries.length} className="wrong-flash" />}
        </div>

        <div className="card-info">
          <div className="text-box">
            <p>{card.prompt}</p>
            {card.answer.length > 1 && (
              <p>Move {Math.min(step, card.answer.length)} of {card.answer.length}</p>
            )}
            <p role="status" className={messageClass}>{message}</p>
          </div>

          <div className="card-buttons">
            {wrongMove && !revealed && (
              <button onClick={() => setRevealed(true)}>Show answer</button>
            )}
            {finished && <button onClick={restart}>Try again</button>}
            {(wrongMove || finished) && <button onClick={onNext}>Next card</button>}
          </div>
        </div>
      </div>

      <div>
        <MoveList moves={moves} current={current} tries={tries} />
        <div className="move-controls">
          <button onClick={restart} title="Reset card" aria-label="Reset card">↺</button>
          <button
            onClick={() => goTo(position - 1)}
            disabled={position === 0}
            title="Back one move"
            aria-label="Back one move"
          >
            ‹
          </button>
          <button
            onClick={() => goTo(position + 1)}
            disabled={live}
            title="Forward one move"
            aria-label="Forward one move"
          >
            ›
          </button>
          <button
            onClick={() => goTo(moves.length)}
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
