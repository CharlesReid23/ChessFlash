import { useEffect, useRef } from 'react'
import './ConfirmDialog.css'

// Asks before doing something. The Escape key also means no. `danger` makes the yes red.
export default function ConfirmDialog({ question, yes, danger = false, onNo, onYes }) {
  const dialogRef = useRef(null)

  useEffect(() => dialogRef.current.showModal(), [])

  return (
    <dialog ref={dialogRef} className="confirm page" onClose={onNo}>
      <p>{question}</p>
      <div className="confirm-buttons">
        <button onClick={onNo}>No</button>
        <button className={danger ? 'danger' : ''} onClick={onYes}>{yes}</button>
      </div>
    </dialog>
  )
}
