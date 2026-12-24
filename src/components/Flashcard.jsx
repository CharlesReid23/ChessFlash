import { useState } from 'react'
import { Chess } from 'chess.js'
import Board from './Board'

export default function Flashcard({ card, onNext }) {
  // 'asking' | 'correct' | 'wrong' | 'revealed'
  const [status, setStatus] = useState('asking')
  const [misses, setMisses] = useState(0)

  // Turn the answer ("c3") into squares (c2 -> c3)
  const chess = new Chess(card.fen)
  const orientation = chess.turn() === 'w' ? 'white' : 'black'
  const answer = chess.move(card.answer)
  const solved = status === 'correct'

  function handleMove(from, to) {
    const isCorrect = from === answer.from && to === answer.to
    if (isCorrect) {
        setStatus('correct')
        return
    }

    setMisses(misses + 1)
    if (status !== 'revealed') setStatus('wrong')
  }

  const arrows =
    status === 'revealed'
      ? [{ orig: answer.from, dest: answer.to, brush: 'green' }]
      : []

  return (
    <div>
      <Board
        fen={solved ? answer.after : card.fen}
        lastMove={solved ? [answer.from, answer.to] : card.lastMove}
        orientation={orientation}
        interactive={status !== 'correct'}
        arrows={arrows}
        onMove={handleMove}
      />

      <p role="status">
        {status === 'asking' && card.prompt}
        {status === 'correct' && `Correct: ${card.answer}`}
        {status === 'wrong' && (
            <>
                Not quite. Try again! 
                <br /> 
                {card.prompt}
            </>
        )}
        {status === 'revealed' && `The answer is ${card.answer}`}
      </p>

      {status === 'wrong' && (
        <>
          <button onClick={() => setStatus('revealed')}>Show answer</button>
        </>
      )}
      {(status === 'correct') && (
        <button onClick={() => setStatus('asking')}>Try again</button>
      )}
      {(status === 'wrong' || status === 'correct') && (
        <button onClick={onNext}>Next card</button>
      )}
    </div>
  )
}