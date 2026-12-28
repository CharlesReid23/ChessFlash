import { useEffect, useRef, useState } from 'react'
import './MoveList.css'

const ROW_HEIGHT = 30 // px, matches MoveList.css
const FIRST_ROWS = 3 // full moves always shown at the top

// Pick the rows to show when there is only space for `capacity` of them.
// Skipped rows are replaced by a single { gap: [first, last] } entry.
function fitRows(rows, capacity, currentRow) {
  if (rows.length <= capacity) return rows

  const gap = (from, to) =>
    from < to ? [{ gap: [rows[from].number, rows[to - 1].number] }] : []

  // Normally: first rows, a gap, then the last rows
  let size = Math.max(1, capacity - FIRST_ROWS - 1)
  let start = rows.length - size

  // Stepped back into the skipped part: show the rows around that move instead
  if (currentRow >= FIRST_ROWS && currentRow < start) {
    size = Math.max(1, size - 1) // leave space for a second gap
    start = Math.max(FIRST_ROWS, currentRow - Math.floor(size / 2))
  }

  const end = start + size
  return [
    ...rows.slice(0, FIRST_ROWS),
    ...gap(FIRST_ROWS, start),
    ...rows.slice(start, end),
    ...gap(end, rows.length),
  ]
}

// `current` is the move shown on the board (undefined at the start position).
// `numbered` is whether to show the move numbers. `prompt` is shown above the moves.
// `onSelect` gets the number of moves up to the clicked one, or null if it is the last.
export default function MoveList({ prompt, moves, current, tries, numbered, onSelect }) {
  const rowsRef = useRef(null)
  const [capacity, setCapacity] = useState(12)

  // Work out how many rows fit, and again whenever the space changes
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setCapacity(Math.floor(entry.contentRect.height / ROW_HEIGHT))
    })
    observer.observe(rowsRef.current)
    return () => observer.disconnect()
  }, [])

  // Group the moves into rows: number, White's move, Black's move
  const rows = []
  for (const move of moves) {
    const number = Number(move.before.split(' ')[5]) // move number from the FEN
    if (move.color === 'w' || rows.length === 0) {
      rows.push({ number, w: null, b: null })
    }
    rows[rows.length - 1][move.color] = move
  }
  const currentRow = rows.findIndex(
    (row) => current && (row.w === current || row.b === current),
  )

  function cell(move, row) {
    // "..." marks a missing White move when a game starts with Black
    if (!move) return <span className="move">{row.w ? '' : '...'}</span>
    const position = moves.indexOf(move) + 1
    return (
      <button
        className={move === current ? 'move current' : 'move'}
        aria-current={move === current}
        onClick={() => onSelect(position === moves.length ? null : position)}
      >
        {move.san}
      </button>
    )
  }

  return (
    <div className="move-list" role="region" aria-label="Moves">
      {prompt}
      <div className="move-rows" ref={rowsRef}>
        {fitRows(rows, capacity, currentRow).map((row) =>
          row.gap ? (
            <div className="move-gap" key={`gap-${row.gap[0]}`}>
              {numbered ? `⋯ ${[...new Set(row.gap)].join('–')} ⋯` : '⋯'}
            </div>
          ) : (
            <div className={numbered ? 'move-row numbered' : 'move-row'} key={row.number}>
              {numbered && <span className="move-number">{row.number}</span>}
              {cell(row.w, row)}
              {cell(row.b, row)}
            </div>
          ),
        )}
      </div>
      {tries.length > 0 && <div className="tries">✗ {tries.join(', ')}</div>}
    </div>
  )
}
