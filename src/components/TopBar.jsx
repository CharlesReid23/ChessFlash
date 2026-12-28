import './TopBar.css'

const GITHUB_URL = 'https://github.com/CharlesReid23/ChessFlash'

// Shown at the top of every page
export default function TopBar() {
  return (
    <header className="top-bar">
      <a href="#/">ChessFlash</a>
      <a href={GITHUB_URL} target="_blank" rel="noreferrer">
        <svg width="20" height="20" aria-hidden="true">
          <use href={`${import.meta.env.BASE_URL}icons.svg#github-icon`} />
        </svg>
        GitHub
      </a>
    </header>
  )
}
