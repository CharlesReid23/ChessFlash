import { chessComUrl, lichessUrl } from '../lib/analysis'
import { illegalPosition } from '../lib/position'
import './AnalysisLinks.css'

// Shown below every large board, for the position that is on it. While making a card that
// position may be illegal, and then the names aren't links.
export default function AnalysisLinks({ fen, moves, orientation }) {
  const legal = !illegalPosition(fen)
  const link = (name, url) => (
    <a href={legal ? url : undefined} target="_blank" rel="noreferrer">{name}</a>
  )
  return (
    <p className="analysis-links">
      Analyze this position on {link('Lichess', legal && lichessUrl(fen, moves, orientation))} or{' '}
      {link('chess.com', legal && chessComUrl(fen, orientation))}
    </p>
  )
}
