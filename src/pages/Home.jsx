import { useRef, useState } from 'react'
import '../components/Flashcard.css'
import './pages.css'

const ICONS = {
  pencil: 'M3 15l1-4 8.5-8.5 3 3L7 14z M10.5 4.5l3 3',
  floppy: 'M2.5 2.5h10l3 3v10h-13z M5.5 2.5v4h6v-4 M5 15.5v-6h8v6',
  trash: 'M2.5 4.5h13 M6.5 4.5v-2h5v2 M4 4.5l.8 11h8.4l.8-11 M7.3 7.5v5 M10.7 7.5v5',
}

function IconButton({ icon, title, deck, onClick }) {
  return (
    <button className="icon" title={title} aria-label={`${title} ${deck.name}`} onClick={onClick}>
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path d={ICONS[icon]} />
      </svg>
    </button>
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
  onDelete,
  dialog,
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
              <IconButton icon="pencil" title="Edit" deck={deck} onClick={() => onEdit(deck.id)} />
              <IconButton icon="floppy" title="Export" deck={deck} onClick={() => onExport(deck)} />
              <IconButton icon="trash" title="Delete" deck={deck} onClick={() => onDelete(deck)} />
            </div>
          </li>
        ))}
      </ul>
      {dialog}
    </main>
  )
}
