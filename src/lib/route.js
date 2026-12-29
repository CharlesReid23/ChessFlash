import { useSyncExternalStore } from 'react'

// Every page has its own address, after a # so that it works on any web server:
//   #/                          home
//   #/deck/<deck>               the cards in a deck
//   #/deck/<deck>/new           making a card
//   #/deck/<deck>/edit/<card>   changing a card
//   #/study/<deck>              the cards that are due
//   #/practice/<deck>/<turn>    every card, where `turn` is how many were shown before
//   #/account                   signing in, or the account of who is signed in
//   #/signup                    making an account
//   #/forgot                    asking for an email to set a new password
//   #/reset/<token>             setting it, from the link in that email
export const paths = {
  home: () => '/',
  account: () => '/account',
  signUp: () => '/signup',
  forgot: () => '/forgot',
  deck: (deck) => `/deck/${encodeURIComponent(deck)}`,
  newCard: (deck) => `/deck/${encodeURIComponent(deck)}/new`,
  editCard: (deck, card) => `/deck/${encodeURIComponent(deck)}/edit/${encodeURIComponent(card)}`,
  study: (deck) => `/study/${encodeURIComponent(deck)}`,
  practice: (deck, turn = 0) => `/practice/${encodeURIComponent(deck)}/${turn}`,
}

function parse(hash) {
  let parts
  try {
    parts = hash.replace(/^#?\/?/, '').split('/').map(decodeURIComponent)
  } catch {
    return { name: 'home' } // not a valid address
  }
  const [name, deckId, action, cardId] = parts
  if (name === 'account' || name === 'signup' || name === 'forgot') return { name }
  if (name === 'reset') return { name, token: deckId }
  if (name === 'study') return { name, deckId }
  if (name === 'practice') return { name, deckId, turn: /^\d{1,9}$/.test(action) ? Number(action) : 0 }
  if (name === 'deck' && action === 'new') return { name: 'new', deckId }
  if (name === 'deck' && action === 'edit') return { name: 'edit', deckId, cardId }
  if (name === 'deck') return { name, deckId }
  return { name: 'home' }
}

function subscribe(callback) {
  window.addEventListener('popstate', callback) // also fires when the # part is edited
  return () => window.removeEventListener('popstate', callback)
}

// The current page
export function useRoute() {
  return parse(useSyncExternalStore(subscribe, () => window.location.hash))
}

// Go to one of the `paths`. With `replace`, the back button skips the current page.
export function navigate(path, { replace = false } = {}) {
  if (replace) window.history.replaceState(window.history.state, '', `#${path}`)
  else {
    const from = window.location.hash.slice(1)
    window.history.pushState({ inApp: true, from }, '', `#${path}`)
    window.scrollTo(0, 0) // a new page starts at the top
  }
  window.dispatchEvent(new PopStateEvent('popstate')) // the browser only does this for "back"
}

// Go to one of the `paths`. If the user came from there, go back instead, so that the browser
// also scrolls to where they were.
export function returnTo(path) {
  if (window.history.state?.from === path) window.history.back()
  else navigate(path)
}

// Go to the previous page, or to `fallback` if the site was opened on this one
export function goBack(fallback) {
  if (window.history.state?.inApp) window.history.back()
  else navigate(fallback, { replace: true })
}
