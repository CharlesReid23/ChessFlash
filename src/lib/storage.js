// The user's decks, kept in this browser: [{ id, name, cards }]
const KEY = 'chessflash.decks'
const OLD_KEY = 'chessflash.cards' // a single list of cards, from before there were decks

const PROGRESS_KEY = 'chessflash.progress' // how well the user knows each card, by card id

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
    (deck) =>
      typeof deck?.id === 'string' && typeof deck.name === 'string' && Array.isArray(deck.cards),
  )
  if (decks?.some((deck) => deck.id === TEST_DECK)) return decks
  const testDeck = { id: TEST_DECK, name: 'test-deck', cards: readList(OLD_KEY) ?? [] }
  return [testDeck, ...(decks ?? [])]
}

// Throws if the browser refuses to store them
export function writeDecks(decks) {
  localStorage.setItem(KEY, JSON.stringify(decks))
}

const isDate = (text) => !Number.isNaN(Date.parse(text))

// Leave out entries that can't be used. See schedule.js for what is in them.
export function cleanProgress(progress) {
  return Object.fromEntries(
    Object.entries(progress ?? {}).filter(
      ([, entry]) => isDate(entry?.schedule?.due) && isDate(entry.reviews?.[0]?.time),
    ),
  )
}

export function readProgress() {
  try {
    return cleanProgress(JSON.parse(localStorage.getItem(PROGRESS_KEY)))
  } catch {
    return {}
  }
}

// Throws if the browser refuses to store it
export function writeProgress(progress) {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress))
}
