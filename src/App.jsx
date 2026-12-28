import { useMemo, useState } from 'react'
import CreateCard from './components/CreateCard'
import Flashcard from './components/Flashcard'
import sampleDeck from './data/sample-deck.json'
import { loadCard } from './lib/card'
import { TEST_DECK, readDecks, writeDecks } from './lib/storage'
import Deck from './pages/Deck'
import Home from './pages/Home'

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

const builtInCards = sampleDeck.filter(isPlayable)

export default function App() {
  const [savedDecks, setSavedDecks] = useState(readDecks)
  const [page, setPage] = useState({ name: 'home' }) // or 'deck' or 'study', with a deckId
  const [turn, setTurn] = useState(0) // how far we are in the deck being studied
  const [editing, setEditing] = useState(null) // the card being changed, or 'new'

  // `cards` are all the cards to show, `ownCards` the saved ones that can be changed
  const decks = useMemo(
    () =>
      savedDecks.map((deck) => {
        const ownCards = deck.cards.filter(isPlayable)
        const builtIn = deck.id === TEST_DECK
        return { ...deck, builtIn, ownCards, cards: builtIn ? [...builtInCards, ...ownCards] : ownCards }
      }),
    [savedDecks],
  )
  const deck = decks.find((deck) => deck.id === page.deckId)

  // Throws if the browser refuses to store the decks
  function saveDecks(next) {
    writeDecks(next) // first, so a change that can't be stored isn't shown as saved
    setSavedDecks(next)
  }

  // Change the current deck. `change` gets the saved deck and returns the new fields.
  function saveDeck(change) {
    saveDecks(savedDecks.map((saved) => (saved.id === deck.id ? { ...saved, ...change(saved) } : saved)))
  }

  // Run something that saves, and tell the user if that fails
  function trySave(save) {
    try {
      save()
      return true
    } catch {
      window.alert('Not saved')
      return false
    }
  }

  function openDeck(deckId) {
    setPage({ name: 'deck', deckId })
  }

  function study(deckId) {
    setTurn(0)
    setPage({ name: 'study', deckId })
  }

  function createDeck(name) {
    const id = `deck-${Date.now()}`
    if (trySave(() => saveDecks([...savedDecks, { id, name, cards: [] }]))) openDeck(id)
  }

  function deleteDeck() {
    if (!window.confirm(`Delete ${deck.name}?`)) return
    if (trySave(() => saveDecks(savedDecks.filter((saved) => saved.id !== deck.id)))) {
      setPage({ name: 'home' })
    }
  }

  // CreateCard shows the error if this throws
  function saveCard(card) {
    if (editing === 'new') {
      saveDeck(({ cards }) => ({ cards: [...cards, card] }))
      setTurn(deck.cards.length) // show the new card
    } else {
      saveDeck(({ cards }) => ({ cards: cards.map((old) => (old === editing ? card : old)) }))
    }
    setEditing(null)
  }

  function deleteCard(card) {
    if (!window.confirm('Delete this card?')) return
    trySave(() => {
      saveDeck(({ cards }) => ({ cards: cards.filter((old) => old !== card) }))
      setTurn(turn % deck.cards.length) // the next card moves into its place
    })
  }

  if (!deck) {
    return <Home decks={decks} onStudy={study} onEdit={openDeck} onCreate={createDeck} />
  }

  if (editing) {
    return (
      <CreateCard
        card={editing === 'new' ? undefined : editing}
        onSave={saveCard}
        onCancel={() => setEditing(null)}
      />
    )
  }

  // Without cards there is nothing to study
  if (page.name === 'deck' || deck.cards.length === 0) {
    return (
      <Deck
        key={deck.id}
        deck={deck}
        onHome={() => setPage({ name: 'home' })}
        onStudy={() => study(deck.id)}
        onRename={(name) => trySave(() => saveDeck(() => ({ name })))}
        onDelete={deck.builtIn ? undefined : deleteDeck}
        onNewCard={() => setEditing('new')}
        onEditCard={setEditing}
        onDeleteCard={deleteCard}
      />
    )
  }

  const card = deck.cards[turn % deck.cards.length] // loops back to the start
  const isOwn = deck.ownCards.includes(card)

  // A new key gives us a fresh Flashcard each time
  return (
    <Flashcard
      key={`${turn}-${card.id}`}
      card={card}
      onNext={() => setTurn(turn + 1)}
      onHome={() => setPage({ name: 'home' })}
      onNew={() => setEditing('new')}
      onEdit={isOwn ? () => setEditing(card) : undefined}
      onDelete={isOwn ? () => deleteCard(card) : undefined}
    />
  )
}
