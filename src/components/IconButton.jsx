import './IconButton.css'

const ICONS = {
  pencil: 'M3 15l1-4 8.5-8.5 3 3L7 14z M10.5 4.5l3 3',
  floppy: 'M2.5 2.5h10l3 3v10h-13z M5.5 2.5v4h6v-4 M5 15.5v-6h8v6',
  flip: 'M5.5 15V3 M2.5 6l3-3 3 3 M12.5 3v12 M9.5 12l3 3 3-3',
  trash: 'M2.5 4.5h13 M6.5 4.5v-2h5v2 M4 4.5l.8 11h8.4l.8-11 M7.3 7.5v5 M10.7 7.5v5',
}

// `label` is what screen readers say, when the title alone doesn't tell the buttons apart
export default function IconButton({ icon, title, label = title, onClick }) {
  return (
    <button className="icon" title={title} aria-label={label} onClick={onClick}>
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path d={ICONS[icon]} />
      </svg>
    </button>
  )
}
