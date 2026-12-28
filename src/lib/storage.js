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

// See schedule.js for what is in it
export function readProgress() {
  try {
    const progress = JSON.parse(localStorage.getItem(PROGRESS_KEY)) ?? {}
    return Object.fromEntries(
      Object.entries(progress).filter(
        ([, entry]) => isDate(entry?.schedule?.due) && isDate(entry.reviews?.[0]?.time),
      ),
    )
  } catch {
    return {}
  }
}

// Throws if the browser refuses to store it
export function writeProgress(progress) {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress))
}

// Download all decks and progress as a file. The built-in cards aren't in it.
export function exportBackup() {
  const now = new Date()
  const backup = {
    app: 'chessflash',
    version: 1, // for when the format changes
    exported: now.toISOString(),
    decks: readDecks(),
    progress: readProgress(),
  }
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = `chessflash-${now.toLocaleDateString('sv')}.json` // 2026-12-31
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000) // after the download has started
}

// Replace everything with a file from exportBackup. If the browser refuses to store it,
// this puts back what was there and throws.
export function importBackup({ decks, progress }) {
  const oldDecks = readDecks()
  writeDecks(decks)
  try {
    writeProgress(progress ?? {})
  } catch (error) {
    writeDecks(oldDecks)
    throw error
  }
}
