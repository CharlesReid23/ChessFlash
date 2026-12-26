// The user's own cards, kept in this browser
const KEY = 'chessflash.cards'

export function readCards() {
  try {
    const cards = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(cards) ? cards : []
  } catch {
    return []
  }
}

// Throws if the browser refuses to store them
export function writeCards(cards) {
  localStorage.setItem(KEY, JSON.stringify(cards))
}
