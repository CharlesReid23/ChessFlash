import { useRef, useState } from 'react'
import '../components/Flashcard.css'
import './pages.css'

// A floppy disk
function SaveIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M2.5 2.5h10l3 3v10h-13z M5.5 2.5v4h6v-4 M5 15.5v-6h8v6" />
    </svg>
  )
}

export default function Home({
  decks,
  onStudy,
  onPractice,
  onEdit,
  onCreate,
  onExport,
  onImport,
}) {
  const fileRef = useRef(null)
  const [name, setName] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    onCreate(name.trim())
  }

  function handleFile(event) {
    const [file] = event.target.files
    if (file) onImport(file)
    event.target.value = '' // so the same file can be chosen again
  }

  return (
    <main className="page home">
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
              <button
                className="icon"
                onClick={() => onExport(deck)}
                title="Export"
                aria-label={`Export ${deck.name}`}
              >
                <SaveIcon />
              </button>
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
        <button type="button" onClick={() => fileRef.current.click()}>Import</button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          aria-label="Import deck"
          hidden
          onChange={handleFile}
        />
      </form>
    </main>
  )
}
