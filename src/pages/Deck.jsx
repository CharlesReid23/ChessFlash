import { useState } from 'react'
import Board from '../components/Board'
import IconButton from '../components/IconButton'
import { loadCard } from '../lib/card'
import '../components/Flashcard.css'
import './pages.css'

// Every card in a deck
export default function Deck({
  deck,
  onHome,
  onStudy,
  onPractice,
  onRename,
  onDelete,
  onNewCard,
  onPracticeCard,
  onEditCard,
  onDeleteCard,
  dialog,
}) {
  const [name, setName] = useState(deck.name)

  // Save the name when leaving the box. An empty name goes back to the old one.
  function saveName() {
    const next = name.trim()
    if (next && next !== deck.name && onRename(next)) setName(next)
    else setName(deck.name)
  }

  return (
    <main className="page">
      <div className="page-row">
        <button onClick={onHome}>Home</button>
        <input
          className="text-box"
          aria-label="Deck name"
          autoComplete="off"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={saveName}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        />
        <button onClick={onStudy} disabled={deck.cards.length === 0}>Study</button>
        <button onClick={onPractice} disabled={deck.cards.length === 0}>Practice</button>
        <button onClick={onNewCard}>New card</button>
        <IconButton icon="trash" title="Delete" onClick={onDelete} />
      </div>
      <ul className="card-grid">
        {deck.cards.map((card) => {
          const { startFen, orientation } = loadCard(card)
          return (
            <li key={card.id}>
              <button
                className="thumbnail"
                title="Practice"
                aria-label={`Practice ${card.prompt}`}
                onClick={() => onPracticeCard(card)}
              >
                <div inert>
                  <Board fen={startFen} orientation={orientation} interactive={false} />
                </div>
              </button>
              <p>{card.prompt}</p>
              {deck.ownCards.includes(card) && (
                <div className="thumbnail-buttons">
                  <IconButton icon="pencil" title="Edit" onClick={() => onEditCard(card)} />
                  <IconButton icon="trash" title="Delete" onClick={() => onDeleteCard(card)} />
                </div>
              )}
            </li>
          )
        })}
        <li>
          <button className="add-card" title="New card" aria-label="New card" onClick={onNewCard}>
            <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
              <path d="M24 6v36 M6 24h36" />
            </svg>
          </button>
        </li>
      </ul>
      {dialog}
    </main>
  )
}
