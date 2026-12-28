import { Chess, DEFAULT_POSITION } from 'chess.js'

const LICHESS = 'https://lichess.org/analysis'
const MAX_LENGTH = 5000 // Lichess ignores the rest of a longer PGN

// Links to the analysis boards of other sites. `moves` (from chess.js) are the ones that led
// to the position, if they are known.

// Lichess gets every move, and opens on the last one
export function lichessUrl(fen, moves, orientation) {
  const pgn = moves.length > 0 ? encodeURIComponent(toPgn(moves).replaceAll(' ', '_')) : ''
  const path = pgn && pgn.length <= MAX_LENGTH ? `pgn/${pgn}` : `standard/${fen.replaceAll(' ', '_')}`
  return `${LICHESS}/${path}?color=${orientation}`
}

// Chess.com only gets the position
export function chessComUrl(fen, orientation) {
  const flip = orientation === 'black' ? '&flip=true' : ''
  return `https://www.chess.com/analysis?fen=${encodeURIComponent(fen)}${flip}`
}

function toPgn(moves) {
  const start = moves[0].before
  const game = new Chess(start)
  moves.forEach((move) => game.move(move.san))
  const text = game.pgn().replace(/^\[.*\]\s*/gm, '') // without tags like [Event "?"]
  return start === DEFAULT_POSITION ? text : `[SetUp "1"]\n[FEN "${start}"]\n\n${text}`
}
