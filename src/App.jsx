import { useState } from "react";
import { Chess } from "chess.js";
import Board from "./components/Board";

export default function App() {
  const [fen, setFen] = useState(new Chess().fen())
  const [lastMove, setLastMove] = useState()

  function handleMove(from, to) {
    const chess = new chess(fen)
    chess.move({ from, to, promotion: 'q' })
    setFen(chess.fen())
    setLastMove([from, to])
  }

  return <Board fen={fen} lastMove={lastMove} onMove={handleMove} />
}