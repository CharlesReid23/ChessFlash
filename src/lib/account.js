import { createAuthClient } from 'better-auth/react'

// Talks to the accounts on the server, see server/auth.js
export const auth = createAuthClient()
export const { useSession } = auth

export const SERVICES = {
  google: 'Google',
  lichess: 'Lichess',
  github: 'GitHub',
  discord: 'Discord',
  twitch: 'Twitch',
}

// The sign-in services that the server is set up for
export async function readServices() {
  const response = await fetch('/api/providers')
  if (!response.ok) throw new Error('No server')
  const names = await response.json()
  return Object.keys(SERVICES).filter((name) => names.includes(name))
}

// Where links in emails and other sites come back to
const returnUrl = () => `${window.location.origin}/#/account`
export const returnUrls = () => ({ callbackURL: returnUrl(), errorCallbackURL: returnUrl() })

// Short messages for what can go wrong
const MESSAGES = {
  INVALID_EMAIL_OR_PASSWORD: 'Wrong email or password',
  EMAIL_NOT_VERIFIED: 'Check your email to confirm it',
  INVALID_EMAIL: 'Invalid email',
  PASSWORD_TOO_SHORT: 'At least 10 characters',
  PASSWORD_TOO_LONG: 'At most 128 characters',
  PASSWORD_COMPROMISED: 'This password was leaked before, choose another',
  SESSION_EXPIRED: 'Sign out and in again first',
  SESSION_NOT_FRESH: 'Sign out and in again first',
  INVALID_TOKEN: 'This link no longer works',
  TOKEN_EXPIRED: 'This link no longer works',
  FAILED_TO_UNLINK_LAST_ACCOUNT: 'This is your only way to sign in',
  account_not_linked: 'Confirm your email first, or set a new password',
  account_already_linked_to_different_user: 'Already used by another account',
  email_not_verified: 'Your email is not verified there',
  access_denied: 'Cancelled',
}

export function errorMessage({ status, code }) {
  if (status === 429) return 'Too many tries, wait a few minutes'
  return MESSAGES[code] ?? 'Something went wrong'
}

// The error that a link or another site came back with, such as /?error=access_denied#/account.
// It is removed from the address, so that it's gone after a reload.
export function takeUrlError() {
  const code = new URLSearchParams(window.location.search).get('error')
  if (!code) return ''
  window.history.replaceState(window.history.state, '', `/${window.location.hash}`)
  return errorMessage({ code })
}
