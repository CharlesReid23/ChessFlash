import { useState } from 'react'
import CreateCard from './components/CreateCard'
import Flashcard from './components/Flashcard'
import deck from './data/sample-deck.json'
import { loadCard } from './lib/card'
import { readCards, writeCards } from './lib/storage'

// Skip cards with an invalid position or move, so they don't crash the page
function isPlayable(card) {
  try {
    loadCard(card)
    return true
  } catch (error) {
    console.error(`Skipped card ${card?.id}: ${error.message}`)
    return false
  }
}

const sampleCards = deck.filter(isPlayable)

export default function App() {
  const [ownCards, setOwnCards] = useState(() => readCards().filter(isPlayable))
  const [turn, setTurn] = useState(0)
  const [creating, setCreating] = useState(false)

  const cards = [...sampleCards, ...ownCards]
  const card = cards[turn % cards.length] // loops back to the start

  function saveOwnCards(next) {
    writeCards(next) // first, so a card that can't be stored isn't shown as saved
    setOwnCards(next)
  }

  function handleSave(newCard) {
    saveOwnCards([...ownCards, newCard])
    setTurn(cards.length) // show the new card
    setCreating(false)
  }

  function handleDelete() {
    if (!window.confirm('Delete this card?')) return
    saveOwnCards(ownCards.filter((own) => own !== card))
    setTurn(turn % cards.length) // the next card moves into its place
  }

  if (creating || !card) {
    return <CreateCard onSave={handleSave} onCancel={() => setCreating(false)} />
  }

  // A new key gives us a fresh Flashcard each time
  return (
    <Flashcard
      key={`${turn}-${card.id}`}
      card={card}
      onNext={() => setTurn(turn + 1)}
      onNew={() => setCreating(true)}
      onDelete={ownCards.includes(card) ? handleDelete : undefined}
    />
  )
}
