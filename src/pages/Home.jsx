import { useState } from 'react'
import '../components/Flashcard.css'
import './pages.css'

export default function Home({ decks, onStudy, onPractice, onEdit, onCreate }) {
  const [name, setName] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    onCreate(name.trim())
  }

  return (
    <main className="page home">
      <h1>ChessFlash</h1>
      <ul className="deck-list">
        {decks.map((deck) => (
          <li key={deck.id} className="text-box">
            <span className="deck-name">{deck.name}</span>
            <span className="deck-count">{deck.due} / {deck.cards.length} due</span>
            <div className="deck-buttons">
              <button
                onClick={() => onStudy(deck.id)}
                disabled={deck.cards.length === 0}
                aria-label={`Study ${deck.name}`}
              >
                Study
              </button>
              <button
                onClick={() => onPractice(deck.id)}
                disabled={deck.cards.length === 0}
                aria-label={`Practice ${deck.name}`}
              >
                Practice
              </button>
              <button onClick={() => onEdit(deck.id)} aria-label={`Edit ${deck.name}`}>Edit</button>
            </div>
          </li>
        ))}
      </ul>
      <form className="page-row" onSubmit={handleSubmit}>
        <input
          className="text-box"
          placeholder="New deck"
          aria-label="New deck"
          autoComplete="off"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <button disabled={!name.trim()}>Create</button>
      </form>
    </main>
  )
}
