import '../components/Flashcard.css'
import './pages.css'

// Shown when no more cards are due today
export default function Done({ onHome, onPractice }) {
  return (
    <main className="page home">
      <h1>✓ Done for today</h1>
      <div className="page-row done">
        <button onClick={onHome}>Home</button>
        <button onClick={onPractice}>Practice</button>
      </div>
    </main>
  )
}
