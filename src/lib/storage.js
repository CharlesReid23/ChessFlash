// The user's decks, kept in this browser: [{ id, name, cards }]
const KEY = 'chessflash.decks'
const OLD_KEY = 'chessflash.cards' // a single list of cards, from before there were decks

// The deck that also has the built-in cards. Only the user's own cards are stored.
export const TEST_DECK = 'test-deck'

function readList(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key))
    return Array.isArray(list) ? list : null
  } catch {
    return null
  }
}

export function readDecks() {
  const decks = readList(KEY)?.filter(
    (deck) => typeof deck?.name === 'string' && Array.isArray(deck.cards),
  )
  if (decks?.some((deck) => deck.id === TEST_DECK)) return decks
  const testDeck = { id: TEST_DECK, name: 'test-deck', cards: readList(OLD_KEY) ?? [] }
  return [testDeck, ...(decks ?? [])]
}

// Throws if the browser refuses to store them
export function writeDecks(decks) {
  localStorage.setItem(KEY, JSON.stringify(decks))
}
