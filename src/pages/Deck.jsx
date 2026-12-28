import { useState } from 'react'
import Board from '../components/Board'
import { loadCard } from '../lib/card'
import '../components/Flashcard.css'
import './pages.css'

// Every card in a deck. `onDelete` is left out for a deck that can't be deleted.
export default function Deck({
  deck,
  onHome,
  onStudy,
  onPractice,
  onRename,
  onDelete,
  onNewCard,
  onEditCard,
  onDeleteCard,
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
        {onDelete && <button onClick={onDelete}>Delete</button>}
      </div>
      <ul className="card-grid">
        {deck.cards.map((card) => {
          const { startFen, orientation } = loadCard(card)
          return (
            <li key={card.id}>
              <div className="thumbnail" inert>
                <Board fen={startFen} orientation={orientation} interactive={false} />
              </div>
              <p>{card.prompt}</p>
              {deck.ownCards.includes(card) && (
                <div className="thumbnail-buttons">
                  <button onClick={() => onEditCard(card)}>Edit</button>
                  <button onClick={() => onDeleteCard(card)}>Delete</button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </main>
  )
}
