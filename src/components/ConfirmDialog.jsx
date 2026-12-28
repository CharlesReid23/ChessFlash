import { useEffect, useRef } from 'react'
import './ConfirmDialog.css'

// Asks before deleting something. The Escape key also means no.
export default function ConfirmDialog({ name, onNo, onYes }) {
  const dialogRef = useRef(null)

  useEffect(() => dialogRef.current.showModal(), [])

  return (
    <dialog ref={dialogRef} className="confirm page" onClose={onNo}>
      <p>Are you sure you want to delete {name}?</p>
      <div className="confirm-buttons">
        <button className="no" onClick={onNo}>No</button>
        <button className="yes" onClick={onYes}>Yes, delete</button>
      </div>
    </dialog>
  )
}
