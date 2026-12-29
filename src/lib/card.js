import { Chess } from 'chess.js'
import { undoLastMove } from './position'

// Set up the starting position of a card, which comes from one of:
//   pgn: the position after its last move, with the earlier moves as history.
//        PGNs that start from a custom position ([FEN "..."] tag) work too.
//   fen: only the position, so there is no history
// With neither, the card starts from the normal starting position.
function loadPosition(card) {
  if (card.pgn) {
    const game = new Chess()
    game.loadPgn(card.pgn)
    return game
  }
  return card.fen ? new Chess(card.fen.trim()) : new Chess()
}

// Turn a card from the deck into what Flashcard needs. Throws if the position
// is invalid or a move in the line is illegal.
export function loadCard(card) {
  const game = loadPosition(card)
  const startFen = game.fen()
  const orientation = game.turn() === 'w' ? 'white' : 'black'
  const history = game.history({ verbose: true }) // empty for FEN cards

  // The position before the last move, so that move can be played when the card opens.
  // Null if the last move is not known.
  let introFen = history.at(-1)?.before ?? null
  let lastMove = null // only for FEN cards, since the others have it in their history
  if (!card.pgn && card.fen) {
    introFen = undoLastMove(startFen, card.lastMove)
    if (introFen) lastMove = card.lastMove
  }

  // Combine answers and responses into one line: answer, response, answer, ...
  // It always ends on an answer, so a response after the last one is left out.
  const line = []
  card.answer.forEach((san, i) => {
    line.push(game.move(san))
    const response = card.responses?.[i]
    if (response && i < card.answer.length - 1) line.push(game.move(response))
  })

  // The move number in a FEN is often made up, so don't show it
  const numbered = Boolean(card.pgn) || !card.fen

  return { startFen, orientation, history, line, numbered, introFen, lastMove }
}

// Two cards are the same if they have the same position and the same moves. The prompt, and
// how the position was reached, don't matter.
export function isSameCard(a, b) {
  const [one, other] = [a, b].map((card) => {
    const { startFen, line } = loadCard(card)
    const position = startFen.split(' ').slice(0, 4) // without the move numbers
    return [...position, ...line.map((move) => move.lan)].join(' ')
  })
  return one === other
}
