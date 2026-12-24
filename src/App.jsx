import { useState } from 'react'
import Flashcard from './components/Flashcard'
import deck from './data/sample-deck.json'

export default function App() {
  const [turn, setTurn] = useState(0)
  const card = deck[turn % deck.length] // loops back to the start

  // A new key gives us a fresh Flashcard each time
  return <Flashcard key={turn} card={card} onNext={() => setTurn(turn + 1)} />
}