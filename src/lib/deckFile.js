import { cleanProgress } from './storage'

// Download a deck with its progress as a file
export function downloadDeck({ name, cards }, progress) {
  const file = {
    app: 'chessflash',
    version: 1, // for when the format changes
    name,
    cards,
    progress: Object.fromEntries(
      cards.filter((card) => progress[card.id]).map((card) => [card.id, progress[card.id]]),
    ),
  }
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = `${name.replace(/[\\/:*?"<>|]/g, '-')}.json` // not allowed in file names
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000) // after the download has started
}

// Read a file from downloadDeck. The deck and its cards get new ids, so it never
// overwrites a deck that is already there. Throws if it is another kind of file.
export function readDeckFile(text) {
  const file = JSON.parse(text)
  if (file?.app !== 'chessflash' || typeof file.name !== 'string' || !Array.isArray(file.cards)) {
    throw new Error('Not a ChessFlash deck')
  }
  const oldProgress = cleanProgress(file.progress)
  const progress = {}
  const now = Date.now()
  const cards = file.cards.map((card, i) => {
    const id = `own-${now}-${i}`
    if (oldProgress[card?.id]) progress[id] = oldProgress[card.id]
    return { ...card, id }
  })
  return { deck: { id: `deck-${now}`, name: file.name, cards }, progress }
}
