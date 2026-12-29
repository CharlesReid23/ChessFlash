import { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import AnalysisLinks from './AnalysisLinks'
import Board from './Board'
import IconButton from './IconButton'
import MoveList from './MoveList'
import { loadCard } from '../lib/card'
import { otherSide } from '../lib/position'
import { useWheelStep } from '../lib/useWheelStep'
import './Flashcard.css'

const REPLY_DELAY = 600 // ms before the opponent's move is played
const WRONG_DELAY = 400 // ms before a wrong move is taken back

// Move the viewed position by `delta` moves. null means the latest position.
function shiftView(viewed, delta, moveCount) {
  const next = Math.max(0, (viewed ?? moveCount) + delta)
  return next >= moveCount ? null : next // also null when there are no moves yet
}

// `onResult` gets false after a wrong move, and true after finishing the card. When both
// happen, or the user does the card again, it is called more than once.
// `onEdit` and `onDelete` are only there for the user's own cards
export default function Flashcard({
  card,
  onResult,
  onNext,
  onHome,
  onDeck,
  onNew,
  onEdit,
  onDelete,
  dialog,
}) {
  const [played, setPlayed] = useState(0) // how many moves of the line are on the board
  const [wrongMove, setWrongMove] = useState(null) // the last rejected move
  const [takingBack, setTakingBack] = useState(false) // that move is still on the board
  const [hinted, setHinted] = useState(false) // the piece to move is circled
  const [revealed, setRevealed] = useState(false)
  const [tries, setTries] = useState([])
  const frameRef = useRef(null) // the element around the board
  const [viewed, setViewed] = useState(null) // moves shown after stepping back, null = all
  const [flipped, setFlipped] = useState(false) // the board is turned around

  const { startFen, orientation: ownSide, history, line, numbered, introFen, lastMove } = loadCard(card)
  const orientation = flipped ? otherSide(ownSide) : ownSide

  // The card opens one move early, and then the opponent's last move is played
  const [introDone, setIntroDone] = useState(false)
  const inIntro = introFen !== null && !introDone

  // Every move so far. The rest of the line stays hidden from the user.
  const moves = inIntro ? history.slice(0, -1) : [...history, ...line.slice(0, played)]
  const latest = moves[moves.length - 1]

  // The position on the board, which may be an earlier one
  const live = viewed === null
  const position = live ? moves.length : viewed
  const current = moves[position - 1]
  const positionFen = live && inIntro ? introFen : (current?.after ?? moves[0]?.before ?? startFen)
  const fen = live && takingBack ? wrongMove.after : positionFen
  const shownMove = current ? [current.from, current.to] : inIntro ? null : lastMove

  // Even positions in the line are the user's moves, odd ones are responses
  const finished = played === line.length
  const replying = !finished && played % 2 === 1
  const expected = !finished && !replying && !inIntro && !takingBack ? line[played] : null
  const step = Math.floor(played / 2) + 1

  useEffect(() => {
    if (!inIntro) return
    const timer = setTimeout(() => setIntroDone(true), REPLY_DELAY)
    return () => clearTimeout(timer)
  }, [inIntro])

  useEffect(() => {
    if (!replying) return
    const timer = setTimeout(() => setPlayed(played + 1), REPLY_DELAY)
    return () => clearTimeout(timer)
  }, [replying, played])

  useEffect(() => {
    if (!takingBack) return
    const timer = setTimeout(() => setTakingBack(false), WRONG_DELAY)
    return () => clearTimeout(timer)
  }, [takingBack])

  // Scroll over the board to step through the moves: up is forward, down is back
  const moveCount = moves.length
  useWheelStep(frameRef, (delta) =>
    setViewed((viewed) => shiftView(viewed, delta, moveCount)),
  )

  function handleMove(from, to) {
    if (!expected || !live) return

    if (from === expected.from && to === expected.to) {
      setPlayed(played + 1)
      if (played + 1 === line.length) onResult?.(true)
      setWrongMove(null)
      setHinted(false)
      setRevealed(false)
      return
    }

    // Leave `played` alone, so the board goes back to the same position after a moment
    const attempt = new Chess(fen).move({ from, to, promotion: 'q' })
    setTries([...tries, attempt.san])
    setWrongMove(attempt)
    setTakingBack(true)
    onResult?.(false)
  }

  function restart() {
    setPlayed(0)
    setWrongMove(null)
    setTakingBack(false)
    setHinted(false)
    setRevealed(false)
    setTries([])
    setViewed(null)
    setIntroDone(false)
  }

  function stepBy(delta) {
    setViewed(shiftView(viewed, delta, moveCount))
  }

  // The answer is an arrow, and a hint only a circle around the piece
  const arrows = []
  if (live && expected && revealed) {
    arrows.push({ orig: expected.from, dest: expected.to, brush: 'green' })
  } else if (live && expected && hinted) {
    arrows.push({ orig: expected.from, brush: 'green' })
  }

  // The ✓ or ✗ on the board. The ✓ goes away when the opponent replies, so it stays
  // after the last move.
  let mark = null
  if (live && takingBack) mark = { square: wrongMove.to, correct: false }
  else if (live && played % 2 === 1) mark = { square: latest.to, correct: true }

  // Feedback shown in the status box
  let message = ''
  let messageClass = ''
  if (!live) {
    message = '» to continue'
  } else if (finished) {
    message = `✓ ${card.answer[card.answer.length - 1]}`
    messageClass = 'correct'
  } else if (replying) {
    message = `✓ ${latest.san}`
    messageClass = 'correct'
  } else if (revealed && !takingBack) {
    message = `Answer: ${line[played].san}`
  } else if (wrongMove) {
    message = `✗ ${wrongMove.san}`
    messageClass = 'wrong'
  }

  return (
    <div className="flashcard">
      <div className="board-column">
        <div ref={frameRef} className={live && wrongMove ? 'board-frame wrong' : 'board-frame'}>
          <Board
            fen={fen}
            lastMove={shownMove}
            wrongMove={live ? wrongMove : null}
            mark={mark}
            orientation={orientation}
            interactive={live && expected !== null}
            premovable={live && replying}
            arrows={arrows}
            onMove={handleMove}
          />
        </div>

        <div className="card-info">
          <div className="text-box status">
            <span>{Math.min(step, card.answer.length)} / {card.answer.length}</span>
            <span role="status" className={messageClass}>{message}</span>
          </div>

          <div className="card-buttons">
            {wrongMove && !revealed && (
              <>
                <button onClick={() => setHinted(true)} disabled={hinted}>Hint</button>
                <button onClick={() => setRevealed(true)}>Answer</button>
              </>
            )}
            {finished && <button onClick={restart}>Again</button>}
            {(wrongMove || finished) && <button onClick={onNext}>Next</button>}
          </div>
        </div>

        <AnalysisLinks
          fen={positionFen}
          moves={moves.slice(0, position)}
          orientation={orientation}
        />
      </div>

      <div>
        <MoveList
          prompt={<p className="text-box prompt">{card.prompt}</p>}
          moves={moves}
          current={current}
          tries={tries}
          numbered={numbered}
          onSelect={setViewed}
        />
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
          <IconButton icon="flip" title="Flip board" onClick={() => setFlipped(!flipped)} />
        </div>
        <div className="card-tools">
          <button onClick={onHome}>Home</button>
          <button onClick={onDeck}>Deck</button>
          <button onClick={onNew}>New</button>
          {onEdit && <IconButton icon="pencil" title="Edit" onClick={onEdit} />}
          {onDelete && <IconButton icon="trash" title="Delete" onClick={onDelete} />}
        </div>
      </div>
      {dialog}
    </div>
  )
}
