import { useRef, useState } from 'react'
import { Chess } from 'chess.js'
import AnalysisLinks from './AnalysisLinks'
import Board from './Board'
import BoardEditor from './BoardEditor'
import ConfirmDialog from './ConfirmDialog'
import IconButton from './IconButton'
import MoveList from './MoveList'
import { isSameCard, loadCard } from '../lib/card'
import {
  EMPTY_FEN,
  START_FEN,
  editFen,
  lastMoveOrigins,
  movesToPgn,
  otherSide,
  parsePosition,
  positionError,
  possibleCastling,
} from '../lib/position'
import { useWheelStep } from '../lib/useWheelStep'
import './Flashcard.css'
import './CreateCard.css'

const PROMOTIONS = ['q', 'r', 'b', 'n']

const defaultPrompt = (turn) => (turn === 'w' ? 'White to move' : 'Black to move')

// What the screen starts with: a saved card, or an empty one
function initialValues(card) {
  if (!card) {
    return { prompt: '', pgn: '', fen: START_FEN, moves: [], lastMove: null, line: [] }
  }
  const { startFen, history, line, lastMove } = loadCard(card)
  return {
    // Leave out a prompt that was filled in automatically, so it still follows the turn
    prompt: card.prompt === defaultPrompt(startFen.split(' ')[1]) ? '' : card.prompt,
    pgn: (card.pgn ?? '').replace(/^\[\w+ "[?.*]*"\]\s*/gm, ''), // without the empty tags
    fen: startFen,
    moves: history,
    lastMove,
    line,
  }
}

// Make a card in two stages: set up the position, then play the answer on the board.
// With `card`, change that card instead. `others` are the other cards in the deck.
export default function CreateCard({ card, others, onSave, onCancel }) {
  const [initial] = useState(() => initialValues(card))
  const [recording, setRecording] = useState(false)
  const [prompt, setPrompt] = useState(initial.prompt)

  // The position. A PGN also has moves, and `ply` is how many of them are played.
  const [fenDraft, setFenDraft] = useState(null) // what is being typed in the FEN box
  const [pgnText, setPgnText] = useState(initial.pgn)
  const [textError, setTextError] = useState('')
  const [setup, setSetup] = useState({
    fen: initial.fen,
    moves: initial.moves,
    ply: initial.moves.length,
  })
  // For a FEN, the squares of the move before it, such as ['f8', 'c5']. Optional.
  const [fenLastMove, setFenLastMove] = useState(initial.lastMove)
  const [origins, setOrigins] = useState(null) // set while that move is being entered

  // The recorded moves: answer, response, answer, ...
  const [line, setLine] = useState(initial.line)
  const [promotion, setPromotion] = useState(null) // a pawn move waiting for its piece
  const [saveError, setSaveError] = useState('')
  const [duplicate, setDuplicate] = useState(null) // a card to save only if the user is sure
  const [viewed, setViewed] = useState(null) // moves shown after clicking one, null = all

  // Setting up starts from White's side, and recording from the side the card will have
  const [setupSide, setSetupSide] = useState('white')
  const [lineFlipped, setLineFlipped] = useState(false)

  const { moves, ply } = setup
  const history = moves.slice(0, ply)
  const startFen = moves.length === 0 ? setup.fen : (history.at(-1)?.after ?? moves[0].before)
  const turn = startFen.split(' ')[1]
  const cardSide = turn === 'w' ? 'white' : 'black'
  const lineSide = lineFlipped ? otherSide(cardSide) : cardSide
  const castling = startFen.split(' ')[2]
  const possible = possibleCastling(startFen)
  const setupError = textError || positionError(startFen)

  function changeSetup(next) {
    setSetup(next)
    setLine([]) // the old answer doesn't fit any more
    setFenLastMove(null)
    setOrigins(null)
  }

  // Each box also accepts the other notation, in case it is pasted in the wrong one
  function readText(value, name) {
    setTextError('')
    try {
      const parsed = parsePosition(value)
      changeSetup({ ...parsed, ply: parsed.moves.length })
      return parsed
    } catch (error) {
      // chess.js says "Invalid move in PGN: Ke3"
      const illegalMove = error.message.match(/^Invalid move in PGN: (.+)/)?.[1]
      setTextError(name === 'PGN' && illegalMove ? `illegal move ${illegalMove}` : `invalid ${name}`)
      return null
    }
  }

  function handleFen(value) {
    setFenDraft(value)
    const parsed = readText(value, 'FEN')
    if (parsed) setPgnText(parsed.moves.length > 0 ? value : '')
  }

  function handlePgn(value) {
    setPgnText(value)
    setFenDraft(null)
    if (value.trim()) readText(value, 'PGN')
    else setFen(startFen) // keep the position, without the history
  }

  // Changing the position by hand turns it into a FEN without history
  function setFen(fen) {
    setFenDraft(null)
    setPgnText('')
    setTextError('')
    changeSetup({ fen, moves: [], ply: 0 })
  }

  function toggleCastling(right) {
    const next = castling.includes(right) ? castling.replace(right, '') : castling + right
    setFen(editFen(startFen, { castling: next }))
    setFenLastMove(fenLastMove) // still fits, since no piece has moved
  }

  // Choose where in a PGN the card starts
  function stepBy(delta) {
    if (recording || moves.length === 0) return
    setFenDraft(null)
    setTextError('')
    setSetup((setup) => ({
      ...setup,
      ply: Math.min(setup.moves.length, Math.max(0, setup.ply + delta)),
    }))
    setLine([])
  }
  const boardRef = useRef(null)
  useWheelStep(boardRef, stepBy)

  // Recording
  const lineFen = line.at(-1)?.after ?? startFen
  const played = [...history, ...line]
  const live = viewed === null
  const shown = live ? played : played.slice(0, viewed)
  const latest = shown.at(-1)
  const latestSquares = latest ? [latest.from, latest.to] : fenLastMove

  function record(move) {
    setLine([...line, new Chess(lineFen).move(move)])
    setPromotion(null)
  }

  function handleMove(from, to) {
    const options = new Chess(lineFen)
      .moves({ verbose: true })
      .filter((move) => move.from === from && move.to === to)
    if (options.length > 1) setPromotion({ from, to })
    else record({ from, to })
  }

  function undo() {
    setViewed(null)
    if (promotion) setPromotion(null)
    else setLine(line.slice(0, -1))
  }

  function save() {
    const sans = line.map((move) => move.san)
    const next = {
      id: card?.id ?? `own-${Date.now()}`,
      ...(history.length > 0 ? { pgn: movesToPgn(history) } : { fen: startFen }),
      ...(fenLastMove && { lastMove: fenLastMove }),
      prompt: prompt.trim() || defaultPrompt(turn),
      answer: sans.filter((_, i) => i % 2 === 0),
      responses: sans.filter((_, i) => i % 2 === 1),
    }
    // No need to ask again when only the prompt of a saved card changes
    const unchanged = card && isSameCard(card, next)
    if (!unchanged && others.some((other) => isSameCard(other, next))) setDuplicate(next)
    else store(next)
  }

  function store(next) {
    setDuplicate(null)
    try {
      onSave(next)
    } catch {
      setSaveError('Not saved')
    }
  }

  const lineOver = recording && new Chess(lineFen).moves().length === 0
  const endsOnAnswer = line.length % 2 === 1 // a card can't end on a response
  let status = ''
  if (origins) status = origins.size > 0 ? 'Take back last move' : 'No move possible'
  else if (!recording) status = defaultPrompt(turn)
  else if (!live) status = 'Click last move to continue'
  else if (promotion) status = 'Promote to'
  else if (!lineOver) {
    status = `${line.length % 2 === 0 ? 'Answer' : 'Response'} ${Math.floor(line.length / 2) + 1}`
  }
  const lineError = lineOver && !endsOnAnswer ? 'must end on an answer' : ''
  const error = recording ? lineError || saveError : setupError

  const promptBox = (
    <textarea
      className="text-box prompt"
      placeholder="Prompt"
      aria-label="Prompt"
      rows={2}
      value={prompt}
      onChange={(event) => setPrompt(event.target.value)}
    />
  )
  const info = (
    <div className="card-info">
      <div className="text-box status">
        <span role="status" className={error ? 'wrong' : ''}>
          {error ? `✗ ${error}` : status}
        </span>
      </div>
      {recording ? (
        <div className="card-buttons">
          <button onClick={() => { setRecording(false); setPromotion(null); setViewed(null) }}>Back</button>
          <button onClick={save} disabled={!endsOnAnswer || promotion !== null}>Save</button>
        </div>
      ) : (
        <div className="card-buttons">
          <button onClick={onCancel}>Cancel</button>
          <button onClick={() => { setRecording(true); setOrigins(null) }} disabled={setupError !== ''}>Next</button>
        </div>
      )}
    </div>
  )

  if (recording) {
    return (
      <div className="flashcard">
        <div className="board-column">
          <div ref={boardRef} className="board-frame">
            <Board
              fen={live ? lineFen : latest.after}
              lastMove={latestSquares}
              orientation={lineSide}
              interactive={live && promotion === null}
              onMove={handleMove}
            />
          </div>
          {info}
          <AnalysisLinks
            fen={live ? lineFen : latest.after}
            moves={shown}
            orientation={lineSide}
          />
        </div>
        <div>
          <MoveList
            prompt={promptBox}
            moves={played}
            current={latest}
            tries={[]}
            numbered={history.length > 0}
            onSelect={(position) => { setViewed(position); setPromotion(null) }}
          />
          <div className="card-tools">
            <button onClick={undo} disabled={line.length === 0 && !promotion}>Undo</button>
            <IconButton
              icon="flip"
              title="Flip board"
              onClick={() => setLineFlipped(!lineFlipped)}
            />
          </div>
          {promotion && (
            <div className="move-controls">
              {PROMOTIONS.map((piece) => (
                <button key={piece} onClick={() => record({ ...promotion, promotion: piece })}>
                  {piece.toUpperCase()}
                </button>
              ))}
            </div>
          )}
        </div>
        {duplicate && (
          <ConfirmDialog
            question="This card is already in the deck. Save it anyway?"
            yes="Yes, save"
            onNo={() => setDuplicate(null)}
            onYes={() => store(duplicate)}
          />
        )}
      </div>
    )
  }

  const lastMove = history.at(-1)
  return (
    <BoardEditor
      fen={startFen}
      orientation={setupSide}
      lastMove={lastMove ? [lastMove.from, lastMove.to] : fenLastMove}
      origins={origins}
      onTakeBack={(move) => { setFenLastMove(move); setOrigins(null) }}
      onChange={(placement) => setFen(editFen(startFen, { placement }))}
    >
      {({ board, palette, eraser }) => (
        <div className="flashcard setup">
          <div>
            <div ref={boardRef} className="board-frame">{board}</div>
            <AnalysisLinks fen={startFen} moves={history} orientation={setupSide} />
          </div>
          <div className="position-text">
            <label htmlFor="fen">FEN</label>
            <input
              id="fen"
              className="text-box"
              spellCheck={false}
              autoComplete="off"
              value={fenDraft ?? startFen}
              onChange={(event) => handleFen(event.target.value)}
              onFocus={(event) => event.target.select()} // ready to paste over
              onBlur={() => !textError && setFenDraft(null)}
            />
            <label htmlFor="pgn">PGN</label>
            <textarea
              id="pgn"
              className="text-box"
              rows={3}
              spellCheck={false}
              value={pgnText}
              onChange={(event) => handlePgn(event.target.value)}
            />
          </div>
          <div className="setup-panel">
            {moves.length > 0 && (
              <div className="setup-row">
                <button
                  onClick={() => stepBy(-1)}
                  disabled={ply === 0}
                  title="Back one move"
                  aria-label="Back one move"
                >
                  ‹
                </button>
                <span>{ply} / {moves.length}</span>
                <button
                  onClick={() => stepBy(1)}
                  disabled={ply === moves.length}
                  title="Forward one move"
                  aria-label="Forward one move"
                >
                  ›
                </button>
              </div>
            )}
            {palette}
            <div className="setup-row four">
              <button onClick={() => setFen(START_FEN)}>Start</button>
              <button onClick={() => setFen(EMPTY_FEN)}>Empty</button>
              {eraser}
              <IconButton
                icon="flip"
                title="Flip board"
                onClick={() => setSetupSide(otherSide(setupSide))}
              />
            </div>
            <div className="setup-row">
              <span>Turn</span>
              {['w', 'b'].map((color) => (
                <button
                  key={color}
                  aria-pressed={turn === color}
                  onClick={() => turn !== color && setFen(editFen(startFen, { turn: color }))}
                >
                  {color === 'w' ? 'White' : 'Black'}
                </button>
              ))}
            </div>
            {[['White', 'K', 'Q'], ['Black', 'k', 'q']].map(([name, ...rights]) => (
              <div className="setup-row" key={name}>
                <span>{name}</span>
                {rights.map((right, i) => (
                  <button
                    key={right}
                    aria-label={`${name} can castle ${i === 0 ? 'short' : 'long'}`}
                    aria-pressed={castling.includes(right)}
                    disabled={!possible.includes(right)}
                    onClick={() => toggleCastling(right)}
                  >
                    {i === 0 ? 'O-O' : 'O-O-O'}
                  </button>
                ))}
              </div>
            ))}
            {moves.length === 0 && (
              <div className="setup-row">
                <span>Last move</span>
                <button
                  aria-label="Set last move"
                  aria-pressed={origins !== null}
                  disabled={setupError !== ''}
                  onClick={() => setOrigins(origins ? null : lastMoveOrigins(startFen))}
                >
                  {fenLastMove ? fenLastMove.join('–') : 'Set'}
                </button>
                <button
                  title="Clear last move"
                  aria-label="Clear last move"
                  disabled={!fenLastMove}
                  onClick={() => { setFenLastMove(null); setOrigins(null) }}
                >
                  ✕
                </button>
              </div>
            )}
            {promptBox}
            {info}
          </div>
        </div>
      )}
    </BoardEditor>
  )
}
