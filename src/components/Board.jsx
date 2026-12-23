import { useEffect, useRef } from 'react'
import { Chessground } from '@lichess-org/chessground'
import { Chess } from 'chess.js'

import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.brown.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'

function getLegalMoves(chess) {
    const dests = new Map()
    for (const move of chess.moves({ verbose: true })) {
        if (!dests.has(move.from)) dests.set(move.from, [])
        dests.get(move.from).push(move.to)
    }
    return dests
}

export default function Board({ fen, orientation = 'white', lastMove, onMove }) {
    const elementRef = useRef(null)
    const groundRef = useRef(null)

    useEffect(() => {
        groundRef.current = Chessground(elementRef.current)
        return () => groundRef.current.destroy()
    }, [])

    useEffect(() => {
        const chess = new Chess(fen)
        const turn = chess.turn() === 'w' ? 'white' : 'black'

        groundRef.current.set({
            fen,
            orientation,
            lastMove,
            turnColor: turn,
            check: chess.inCheck(),
            movable: {
                free: false, // only allow the moves listed in dests
                color: turn,
                dests: getLegalMoves(chess),
                events: {
                    after: (from, to) => onMove(from, to),
                },
            },
        })
    }, [fen, orientation, lastMove, onMove])

    return <div ref={elementRef} style={{width: 'min(90vw, 480px)', aspectRatio: '1' }} />
}