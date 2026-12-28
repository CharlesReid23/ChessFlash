import { useEffect, useMemo, useState } from 'react'
import CreateCard from './components/CreateCard'
import Flashcard from './components/Flashcard'
import sampleDeck from './data/sample-deck.json'
import { loadCard } from './lib/card'
import { dueCards, gradeCard } from './lib/schedule'
import { TEST_DECK, readDecks, readProgress, writeDecks, writeProgress } from './lib/storage'
import Deck from './pages/Deck'
import Done from './pages/Done'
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
  const [progress, setProgress] = useState(readProgress)
  const [now, setNow] = useState(() => new Date()) // for the number of due cards

  // 'home', or with a deckId:
  //   'deck':     its cards
  //   'study':    the cards that are due. `cardId` is the current one, or null when done.
  //   'practice': all its cards, without affecting when they are due
  const [page, setPage] = useState({ name: 'home' })
  const [turn, setTurn] = useState(0) // how many cards were shown
  const [graded, setGraded] = useState(false) // only the first result of a card counts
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

  // Cards may have become due while the user was away
  useEffect(() => {
    const update = () => setNow(new Date())
    window.addEventListener('focus', update)
    return () => window.removeEventListener('focus', update)
  }, [])

  // Throws if the browser refuses to store the decks
  function saveDecks(next) {
    writeDecks(next) // first, so a change that can't be stored isn't shown as saved
    setSavedDecks(next)
  }

  // Change the current deck. `change` gets the saved deck and returns the new fields.
  function saveDeck(change) {
    saveDecks(savedDecks.map((saved) => (saved.id === deck.id ? { ...saved, ...change(saved) } : saved)))
  }

  // `change` gets the progress and returns the new one. It is read again first, because
  // another tab may have changed it.
  function saveProgress(change) {
    const next = change(readProgress())
    writeProgress(next)
    setProgress(next)
  }

  function forgetCards(cards) {
    const ids = cards.map((card) => card.id)
    saveProgress((progress) =>
      Object.fromEntries(Object.entries(progress).filter(([id]) => !ids.includes(id))),
    )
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

  function goHome() {
    setNow(new Date())
    setPage({ name: 'home' })
  }

  function openDeck(deckId) {
    setPage({ name: 'deck', deckId })
  }

  // Show the card that is due first, out of `cards`
  function showDue(deckId, cards) {
    const [next] = dueCards(cards, progress, new Date())
    setPage({ name: 'study', deckId, cardId: next?.id ?? null })
    setTurn(turn + 1)
    setGraded(false)
  }

  function study(deckId) {
    showDue(deckId, decks.find((deck) => deck.id === deckId).cards)
  }

  function practice(deckId) {
    setTurn(0)
    setPage({ name: 'practice', deckId })
  }

  function grade(card, correct) {
    if (graded) return
    setGraded(true)
    trySave(() =>
      saveProgress((progress) => ({
        ...progress,
        [card.id]: gradeCard(progress[card.id], correct, new Date()),
      })),
    )
  }

  function createDeck(name) {
    const id = `deck-${Date.now()}`
    if (trySave(() => saveDecks([...savedDecks, { id, name, cards: [] }]))) openDeck(id)
  }

  function deleteDeck() {
    if (!window.confirm(`Delete ${deck.name}?`)) return
    trySave(() => {
      saveDecks(savedDecks.filter((saved) => saved.id !== deck.id))
      goHome()
      forgetCards(deck.cards)
    })
  }

  // CreateCard shows the error if this throws
  function saveCard(card) {
    if (editing === 'new') {
      saveDeck(({ cards }) => ({ cards: [...cards, card] }))
      if (page.name === 'practice') setTurn(deck.cards.length) // show the new card
    } else {
      saveDeck(({ cards }) => ({ cards: cards.map((old) => (old === editing ? card : old)) }))
    }
    setEditing(null)
  }

  function deleteCard(card) {
    if (!window.confirm('Delete this card?')) return
    trySave(() => {
      saveDeck(({ cards }) => ({ cards: cards.filter((old) => old !== card) }))
      if (page.name === 'study') {
        showDue(deck.id, deck.cards.filter((other) => other !== card))
      } else {
        setTurn(turn % deck.cards.length) // the next card moves into its place
      }
      forgetCards([card])
    })
  }

  if (!deck) {
    return (
      <Home
        decks={decks.map((deck) => ({ ...deck, due: dueCards(deck.cards, progress, now).length }))}
        onStudy={study}
        onPractice={practice}
        onEdit={openDeck}
        onCreate={createDeck}
      />
    )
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
        onHome={goHome}
        onStudy={() => study(deck.id)}
        onPractice={() => practice(deck.id)}
        onRename={(name) => trySave(() => saveDeck(() => ({ name })))}
        onDelete={deck.builtIn ? undefined : deleteDeck}
        onNewCard={() => setEditing('new')}
        onEditCard={setEditing}
        onDeleteCard={deleteCard}
      />
    )
  }

  const studying = page.name === 'study'
  const card = studying
    ? deck.cards.find((card) => card.id === page.cardId)
    : deck.cards[turn % deck.cards.length] // loops back to the start
  if (!card) return <Done onHome={goHome} onPractice={() => practice(deck.id)} />
  const isOwn = deck.ownCards.includes(card)

  // A new key gives us a fresh Flashcard each time
  return (
    <Flashcard
      key={`${turn}-${card.id}`}
      card={card}
      onResult={studying ? (correct) => grade(card, correct) : undefined}
      onNext={() => (studying ? study(deck.id) : setTurn(turn + 1))}
      onHome={goHome}
      onNew={() => setEditing('new')}
      onEdit={isOwn ? () => setEditing(card) : undefined}
      onDelete={isOwn ? () => deleteCard(card) : undefined}
    />
  )
}
