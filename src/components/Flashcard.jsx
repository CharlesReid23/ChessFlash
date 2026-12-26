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

  const game = new Chess()
  game.loadPgn(card.pgn)
  const history = game.history({ verbose: true })
  const startFen = game.fen()
  const orientation = game.turn() === 'w' ? 'white' : 'black'
  const line = buildLine(game, card)

  // Everything on the board so far
  const moves = [...history, ...line.slice(0, played)]
  const latest = moves[moves.length - 1]
  const fen = played > 0 ? line[played - 1].after : startFen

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
    if (!expected) return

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
  }

  const arrows =
    revealed && expected
      ? [{ orig: expected.from, dest: expected.to, brush: 'green' }]
      : []

  let message = card.prompt
  let messageClass = 'status'
  if (finished) {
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
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 16 }}>
      <div className={wrongMove ? 'board-frame wrong' : 'board-frame'}>
        <Board
          fen={fen}
          lastMove={latest && [latest.from, latest.to]}
          wrongMove={wrongMove}
          orientation={orientation}
          interactive={expected !== null}
          arrows={arrows}
          onMove={handleMove}
        />
        {/* A new key restarts the flash on every wrong move */}
        {wrongMove && <div key={tries.length} className="wrong-flash" />}
      </div>

      <div>
        <p role="status" className={messageClass}>{message}</p>
        {wrongMove && !revealed && <p>{card.prompt}</p>}
        {card.answer.length > 1 && !finished && (
          <p>Move {step} of {card.answer.length}</p>
        )}

        {wrongMove && !revealed && (
          <button onClick={() => setRevealed(true)}>Show answer</button>
        )}
        {finished && <button onClick={restart}>Try again</button>}
        {(wrongMove || finished) && <button onClick={onNext}>Next card</button>}
      </div>

      <MoveList moves={moves} tries={tries} />
    </div>
  )
}
