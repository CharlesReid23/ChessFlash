import { Chess, DEFAULT_POSITION, SQUARES } from 'chess.js'
import { read, write } from '@lichess-org/chessground/fen'

export const otherSide = (color) => (color === 'white' ? 'black' : 'white')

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

// What makes a position illegal, or ''
export function illegalPosition(fen) {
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
  return ''
}

// What is wrong with a position, or '' if a card can start from it
export function positionError(fen) {
  return illegalPosition(fen) || (new Chess(fen).moves().length === 0 ? 'no legal moves' : '')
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

// The FEN from before `lastMove` (such as ["f8", "c5"]) led to this position, or null
// if that move isn't possible. A captured piece is left out, because it is not known.
export function undoLastMove(fen, lastMove) {
  if (!Array.isArray(lastMove) || lastMove.length !== 2) return null
  const [from, to] = lastMove
  const pieces = read(fen)
  const piece = pieces.get(to)
  if (!piece || pieces.has(from)) return null

  const [after, turn] = fen.split(' ')
  pieces.delete(to)
  pieces.set(from, piece)

  // Castling moves the rook too
  const castled = piece.role === 'king' && { e1g1: 'h1f1', e1c1: 'a1d1', e8g8: 'h8f8', e8c8: 'a8d8' }[from + to]
  if (castled) {
    const rook = pieces.get(castled.slice(2))
    pieces.delete(castled.slice(2))
    if (rook) pieces.set(castled.slice(0, 2), rook)
  }

  const toFen = (pieces) => {
    const placement = write(pieces)
    return `${placement} ${turn === 'w' ? 'b' : 'w'} ${possibleCastling(placement) || '-'} - 0 1`
  }

  // Play the move again to check it. A pawn capture is only legal with a piece to take.
  // The side to move now can't have been in check while the other side was moving.
  const taken = { role: 'knight', color: piece.color === 'white' ? 'black' : 'white' }
  const isLegal = [pieces, new Map(pieces).set(to, taken)].some((before) => {
    try {
      const game = new Chess(toFen(before))
      const [king] = game.findPiece({ type: 'k', color: turn })
      if (game.isAttacked(king, game.turn())) return false
      return game.move({ from, to }).after.split(' ')[0] === after
    } catch {
      return false
    }
  })
  return isLegal ? toFen(pieces) : null
}

// Where each piece could have come from if it made the last move, as a map of
// its square -> [earlier squares]
export function lastMoveOrigins(fen) {
  const [placement, turn] = fen.split(' ')
  const pieces = read(placement)
  const mover = turn === 'w' ? 'black' : 'white'
  const origins = new Map()
  for (const [to, { color }] of pieces) {
    if (color !== mover) continue
    const from = SQUARES.filter((from) => undoLastMove(fen, [from, to]))
    if (from.length > 0) origins.set(to, from)
  }
  return origins
}

// Write moves (from chess.js) as a PGN
export function movesToPgn(moves) {
  const game = new Chess(moves[0].before)
  for (const move of moves) game.move(move.san)
  return game.pgn()
}
