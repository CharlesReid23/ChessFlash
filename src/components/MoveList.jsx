import './MoveList.css'

export default function MoveList({ moves, tries }) {
  // Group the moves into rows: number, White's move, Black's move
  const rows = []
  for (const move of moves) {
    const number = Number(move.before.split(' ')[5]) // move number from the FEN
    if (move.color === 'w' || rows.length === 0) {
      rows.push({ number, w: null, b: null })
    }
    rows[rows.length - 1][move.color] = move
  }
  const latest = moves[moves.length - 1]

  function cell(move, row) {
    // "..." marks a missing White move when a game starts with Black
    const text = move ? move.san : row.w ? '' : '...'
    return <span className={move && move === latest ? 'move latest' : 'move'}>{text}</span>
  }

  return (
    <div className="move-list">
      <div className="move-header">Moves</div>
      {rows.map((row) => (
        <div className="move-row" key={row.number}>
          <span className="move-number">{row.number}</span>
          {cell(row.w, row)}
          {cell(row.b, row)}
        </div>
      ))}
      {tries.length > 0 && <div className="tries">Missed: {tries.join(', ')}</div>}
    </div>
  )
}