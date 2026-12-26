import { Chess, DEFAULT_POSITION } from 'chess.js'
import { read } from '@lichess-org/chessground/fen'

export const START_FEN = DEFAULT_POSITION
export const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1'

// Which pieces need to be at home for each castling right in a FEN
const CASTLING = {
  K: { color: 'white', king: 'e1', rook: 'h1' },
  Q: { color: 'white', king: 'e1', rook: 'a1' },
  k: { color: 'black', king: 'e8', rook: 'h8' },
  q: { color: 'black', king: 'e8', rook: 'a8' },
}

// Read pasted text as a FEN or a PGN. Returns the FEN and, for a PGN, its moves.
// Throws if it is neither.
export function parsePosition(text) {
  const trimmed = text.trim()

  if (/^[pnbrqk1-8]+(\/[pnbrqk1-8]+){7}(\s|$)/i.test(trimmed)) {
    // Fill in any fields missing from the end
    const fields = trimmed.split(/\s+/)
    const defaults = EMPTY_FEN.split(' ')
    return { fen: defaults.map((value, i) => fields[i] ?? value).join(' '), moves: [] }
  }

  const game = new Chess()
  try {
    game.loadPgn(trimmed)
  } catch (error) {
    // Illegal moves have a readable message, syntax errors don't
    const readable = error.message.startsWith('Invalid move')
    throw new Error(readable ? error.message : 'Not a FEN or PGN', { cause: error })
  }
  const moves = game.history({ verbose: true })
  if (moves.length === 0 && !game.getHeaders().FEN) throw new Error('Not a FEN or PGN')
  return { fen: game.fen(), moves }
}

// What is wrong with a position, or '' if a card can start from it
export function positionError(fen) {
  let game
  try {
    game = new Chess(fen)
  } catch (error) {
    const message = error.message.replace('Invalid FEN: ', '')
    if (message.includes('pawns')) return 'pawn on back rank'
    if (message.includes('king')) return message // "missing white king"
    return 'invalid FEN' // the rest are details of the notation
  }
  const turn = game.turn()
  const other = turn === 'w' ? 'b' : 'w'
  const [otherKing] = game.findPiece({ type: 'k', color: other })
  if (game.isAttacked(otherKing, turn)) {
    return `${other === 'w' ? 'White' : 'Black'} is in check`
  }
  if (game.moves().length === 0) return 'no legal moves'
  return ''
}

// The castling rights that the pieces allow, e.g. 'KQ'
export function possibleCastling(fen) {
  const pieces = read(fen)
  const has = (square, role, color) =>
    pieces.get(square)?.role === role && pieces.get(square)?.color === color
  return Object.entries(CASTLING)
    .filter(([, { color, king, rook }]) => has(king, 'king', color) && has(rook, 'rook', color))
    .map(([right]) => right)
    .join('')
}

// Change parts of a FEN by hand. Castling rights that no longer fit are removed,
// and so is en passant, because the last move is not known any more.
export function editFen(fen, changes) {
  const [placement, turn, castling] = fen.split(' ')
  const next = { placement, turn, castling, ...changes }
  const rights = [...possibleCastling(next.placement)]
    .filter((right) => next.castling.includes(right))
    .join('')
  return `${next.placement} ${next.turn} ${rights || '-'} - 0 1`
}

// Write moves (from chess.js) as a PGN
export function movesToPgn(moves) {
  const game = new Chess(moves[0].before)
  for (const move of moves) game.move(move.san)
  return game.pgn()
}
