import { useEffect, useMemo, useState } from 'react'
import ConfirmDialog from './components/ConfirmDialog'
import CreateCard from './components/CreateCard'
import Flashcard from './components/Flashcard'
import sampleDeck from './data/sample-deck.json'
import { loadCard } from './lib/card'
import { downloadDeck, readDeckFile } from './lib/deckFile'
import { goBack, navigate, paths, returnTo, useRoute } from './lib/route'
import { dueCards, gradeCard } from './lib/schedule'
import {
  TEST_DECK,
  readDecks,
  readProgress,
  writeDecks,
  writeProgress,
} from './lib/storage'
import Account from './pages/Account'
import Deck from './pages/Deck'
import Done from './pages/Done'
import Home from './pages/Home'

// Skip cards with an invalid position or move, so they don't crash the page
function isPlayable(card) {
  try {
    if (typeof card.id !== 'string') throw new Error('no id')
    if (typeof card.prompt !== 'string') throw new Error('no prompt')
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

  const route = useRoute()

  // The card being studied: { deckId, cardId, turn, graded }. `cardId` is null when no more
  // cards are due, and `graded` is there because only the first result of a card counts.
  const [session, setSession] = useState(null)

  const [confirming, setConfirming] = useState(null) // { name, onYes } before deleting it

  // `cards` are all the cards to show, `ownCards` the saved ones that can be changed
  const decks = useMemo(
    () =>
      savedDecks.map((deck) => {
        const ownCards = deck.cards.filter(isPlayable)
        const builtIn = deck.id === TEST_DECK
        return { ...deck, ownCards, cards: builtIn ? [...builtInCards, ...ownCards] : ownCards }
      }),
    [savedDecks],
  )
  const deck = decks.find((deck) => deck.id === route.deckId)

  // Start with the card that is due first, out of `cards`
  function startSession(cards = deck.cards) {
    const [next] = dueCards(cards, progress, new Date())
    setSession({
      deckId: deck.id,
      cardId: next?.id ?? null,
      turn: (session?.turn ?? 0) + 1,
      graded: false,
    })
  }

  // Keep the current card while making or changing one, so the user can return to it
  const inEditor = route.name === 'new' || route.name === 'edit'
  if (deck && route.name === 'study') {
    if (session?.deckId !== deck.id) startSession()
  } else if (session && !inEditor) {
    setSession(null)
  }

  // Cards may have become due while the user was away, or on another page
  useEffect(() => {
    const update = () => setNow(new Date())
    window.addEventListener('focus', update)
    window.addEventListener('popstate', update)
    return () => {
      window.removeEventListener('focus', update)
      window.removeEventListener('popstate', update)
    }
  }, [])

  // Don't keep asking after going to another page
  useEffect(() => {
    const cancel = () => setConfirming(null)
    window.addEventListener('popstate', cancel)
    return () => window.removeEventListener('popstate', cancel)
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

  function grade(card, correct) {
    if (session.graded) return
    setSession({ ...session, graded: true })
    trySave(() =>
      saveProgress((progress) => ({
        ...progress,
        [card.id]: gradeCard(progress[card.id], correct, new Date()),
      })),
    )
  }

  function createDeck(name) {
    const id = `deck-${Date.now()}`
    if (trySave(() => saveDecks([...savedDecks, { id, name, cards: [] }]))) navigate(paths.deck(id))
  }

  function deleteDeck(deck) {
    trySave(() => {
      saveDecks(savedDecks.filter((saved) => saved.id !== deck.id))
      if (route.name !== 'home') navigate(paths.home(), { replace: true })
      forgetCards(deck.cards)
    })
  }

  // CreateCard shows the error if this throws. `old` is the card to replace, if any.
  function saveCard(card, old) {
    saveDeck(({ cards }) => ({
      cards: old ? cards.map((other) => (other === old ? card : other)) : [...cards, card],
    }))
    goBack(paths.deck(deck.id))
  }

  function deleteCard(card) {
    trySave(() => {
      saveDeck(({ cards }) => ({ cards: cards.filter((old) => old !== card) }))
      if (route.name === 'study') {
        startSession(deck.cards.filter((other) => other !== card))
      } else if (route.name === 'practice') {
        // The next card moves into its place
        const place = route.turn % deck.cards.length
        navigate(paths.practice(deck.id, place), { replace: true })
      }
      forgetCards([card])
    })
  }

  // Add a deck from a file, with its progress
  async function importDeck(file) {
    let added
    try {
      added = readDeckFile(await file.text())
    } catch {
      window.alert('Not a ChessFlash deck')
      return
    }

    // "Name (2)" if there already is a deck called "Name"
    const { name } = added.deck
    const isTaken = (name) => savedDecks.some((saved) => saved.name === name)
    for (let i = 2; isTaken(added.deck.name); i += 1) added.deck.name = `${name} (${i})`

    trySave(() => {
      saveDecks([...savedDecks, added.deck])
      try {
        saveProgress((progress) => ({ ...progress, ...added.progress }))
      } catch (error) {
        saveDecks(savedDecks) // all or nothing
        throw error
      }
    })
  }

  // Ask first, and then delete it
  const askDeleteDeck = (deck) =>
    setConfirming({ name: deck.name, onYes: () => deleteDeck(deck) })
  const askDeleteCard = (card) =>
    setConfirming({ name: 'this card', onYes: () => deleteCard(card) })

  const dialog = confirming && (
    <ConfirmDialog
      question={`Are you sure you want to delete ${confirming.name}?`}
      yes="Yes, delete"
      danger
      onNo={() => setConfirming(null)}
      onYes={() => {
        setConfirming(null)
        confirming.onYes()
      }}
    />
  )

  if (['account', 'signup', 'forgot', 'reset'].includes(route.name)) {
    return <Account key={route.name} route={route} />
  }

  if (!deck) {
    return (
      <Home
        decks={decks.map((deck) => ({ ...deck, due: dueCards(deck.cards, progress, now).length }))}
        onStudy={(id) => navigate(paths.study(id))}
        onPractice={(id) => navigate(paths.practice(id))}
        onEdit={(id) => navigate(paths.deck(id))}
        onCreate={createDeck}
        onExport={(deck) => downloadDeck(deck, progress)}
        onImport={importDeck}
        onDelete={askDeleteDeck}
        dialog={dialog}
      />
    )
  }

  const goHome = () => navigate(paths.home())
  const practice = () => navigate(paths.practice(deck.id))
  const makeCard = () => navigate(paths.newCard(deck.id))
  const editCard = (card) => navigate(paths.editCard(deck.id, card.id))

  const edited = route.name === 'edit' && deck.ownCards.find((card) => card.id === route.cardId)
  if (route.name === 'new' || edited) {
    return (
      <CreateCard
        key={edited ? edited.id : 'new'}
        card={edited || undefined}
        others={deck.cards.filter((card) => card !== edited)}
        onSave={(card) => saveCard(card, edited)}
        onCancel={() => goBack(paths.deck(deck.id))}
      />
    )
  }

  // Also for a card that doesn't exist, and because without cards there is nothing to study
  if (route.name === 'deck' || route.name === 'edit' || deck.cards.length === 0) {
    return (
      <Deck
        key={deck.id}
        deck={deck}
        onHome={goHome}
        onStudy={() => navigate(paths.study(deck.id))}
        onPractice={practice}
        onRename={(name) => trySave(() => saveDeck(() => ({ name })))}
        onDelete={() => askDeleteDeck(deck)}
        onNewCard={makeCard}
        onPracticeCard={(card) => navigate(paths.practice(deck.id, deck.cards.indexOf(card)))}
        onEditCard={editCard}
        onDeleteCard={askDeleteCard}
        dialog={dialog}
      />
    )
  }

  const studying = route.name === 'study'
  const turn = studying ? session?.turn : route.turn
  const card = studying
    ? deck.cards.find((card) => card.id === session?.cardId)
    : deck.cards[turn % deck.cards.length] // loops back to the start
  if (!card) return <Done onHome={goHome} onPractice={practice} />
  const isOwn = deck.ownCards.includes(card)

  function showNext() {
    if (studying) startSession()
    else navigate(paths.practice(deck.id, turn + 1), { replace: true })
  }

  // A new key gives us a fresh Flashcard each time
  return (
    <Flashcard
      key={`${turn}-${card.id}`}
      card={card}
      onResult={studying ? (correct) => grade(card, correct) : undefined}
      onNext={showNext}
      onHome={goHome}
      onDeck={() => returnTo(paths.deck(deck.id))}
      onNew={makeCard}
      onEdit={isOwn ? () => editCard(card) : undefined}
      onDelete={isOwn ? () => askDeleteCard(card) : undefined}
      dialog={dialog}
    />
  )
}
