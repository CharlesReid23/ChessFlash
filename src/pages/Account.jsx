import { useEffect, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import {
  SERVICES,
  auth,
  errorMessage,
  readServices,
  returnUrls,
  takeUrlError,
  useSession,
} from '../lib/account'
import { navigate, paths } from '../lib/route'
import '../components/Flashcard.css'
import './pages.css'
import './Account.css'

const urlError = takeUrlError() // once, when the site opens

// Everything about the account: signing in or up, a new password, and the settings
export default function Account({ route }) {
  const { data, isPending } = useSession()
  const [services, setServices] = useState([])
  const [status, setStatus] = useState({ text: route.name === 'account' ? urlError : '', wrong: true })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    readServices().then(setServices, () => {}) // without a server there are none
  }, [])

  // Run a request to the server and show how it went. Returns whether it worked.
  async function run(request, success = '') {
    setBusy(true)
    setStatus({ text: '' })
    const { error } = await request().catch(() => ({ error: {} }))
    setBusy(false)
    setStatus(error ? { text: errorMessage(error), wrong: true } : { text: success })
    return !error
  }

  const props = { run, busy, services, setStatus }
  let page
  if (route.name === 'reset') page = <NewPassword {...props} token={route.token} />
  else if (route.name === 'forgot') page = <Forgot {...props} />
  else if (isPending) page = null
  else if (data) page = <Settings {...props} user={data.user} />
  else page = <SignIn {...props} isNew={route.name === 'signup'} />

  return (
    <main className="page account">
      {page}
      <p role="status" className={status.wrong ? 'account-status wrong' : 'account-status'}>
        {status.text}
      </p>
    </main>
  )
}

function Email() {
  return (
    <input
      className="text-box"
      type="email"
      name="email"
      placeholder="Email"
      aria-label="Email"
      autoComplete="email"
      required
    />
  )
}

// `isNew` is for choosing a password, which password managers can then suggest
function Password({ isNew }) {
  return (
    <input
      className="text-box"
      type="password"
      name="password"
      placeholder={isNew ? 'New password' : 'Password'}
      aria-label={isNew ? 'New password' : 'Password'}
      autoComplete={isNew ? 'new-password' : 'current-password'}
      minLength={isNew ? 10 : undefined}
      maxLength={128}
      required
    />
  )
}

// Call `handler` with the values of a form
const onSubmit = (handler) => (event) => {
  event.preventDefault()
  handler(Object.fromEntries(new FormData(event.currentTarget)))
}

function SignIn({ run, busy, services, isNew }) {
  const submit = onSubmit(({ email, password }) => {
    if (isNew) {
      run(() => auth.signUp.email({ name: '', email, password }), 'Check your email')
    } else {
      run(async () => {
        const result = await auth.signIn.email({ email, password })
        if (!result.error) navigate(paths.home(), { replace: true })
        return result
      })
    }
  })

  return (
    <>
      <form onSubmit={submit}>
        <Email />
        <Password key={isNew} isNew={isNew} />
        <button disabled={busy}>{isNew ? 'Sign up' : 'Sign in'}</button>
      </form>
      <p className="account-links">
        {isNew ? <a href="#/account">Sign in</a> : <a href="#/signup">Sign up</a>}
        <a href="#/forgot">Forgot password</a>
      </p>
      {services.map((name) => (
        <button
          key={name}
          disabled={busy}
          onClick={() => run(() => auth.signIn.social({ provider: name, ...returnUrls() }))}
        >
          Continue with {SERVICES[name]}
        </button>
      ))}
    </>
  )
}

function Forgot({ run, busy }) {
  return (
    <>
      <form
        onSubmit={onSubmit(({ email }) =>
          run(() => auth.requestPasswordReset({ email }), 'Check your email'),
        )}
      >
        <Email />
        <button disabled={busy}>Set new password</button>
      </form>
      <p className="account-links">
        <a href="#/account">Sign in</a>
      </p>
    </>
  )
}

function NewPassword({ run, busy, token }) {
  const { refetch } = useSession()
  const submit = onSubmit(async ({ password }) => {
    if (!(await run(() => auth.resetPassword({ newPassword: password, token })))) return
    await refetch() // it signs out everywhere, including here
    navigate(paths.account(), { replace: true })
  })
  return (
    <form onSubmit={submit}>
      <Password isNew />
      <button disabled={busy}>Save</button>
    </form>
  )
}

function Settings({ run, busy, services, setStatus, user }) {
  const [accounts, setAccounts] = useState([])
  const [confirming, setConfirming] = useState(false)
  const hasEmail = user.emailVerified // Lichess doesn't give us one

  const loadAccounts = () => auth.listAccounts().then(({ data }) => setAccounts(data ?? []))
  useEffect(() => {
    loadAccounts()
  }, [])

  async function toggle(name, account) {
    if (!account) run(() => auth.linkSocial({ provider: name, ...returnUrls() }))
    else if (await run(() => auth.unlinkAccount({ accountId: account.id }))) loadAccounts()
  }

  return (
    <>
      <p className="text-box account-name">{hasEmail ? user.email : user.name}</p>
      {services.map((name) => {
        const account = accounts.find((account) => account.providerId === name)
        return (
          <div className="account-service" key={name}>
            <span>{SERVICES[name]}</span>
            <button
              disabled={busy}
              aria-label={`${account ? 'Disconnect' : 'Connect'} ${SERVICES[name]}`}
              onClick={() => toggle(name, account)}
            >
              {account ? 'Disconnect' : 'Connect'}
            </button>
          </div>
        )
      })}
      {hasEmail && (
        <button
          disabled={busy}
          onClick={() =>
            run(() => auth.requestPasswordReset({ email: user.email }), 'Check your email')
          }
        >
          Set new password
        </button>
      )}
      <button disabled={busy} onClick={() => run(() => auth.signOut())}>Sign out</button>
      <button
        disabled={busy}
        onClick={() => run(() => auth.revokeOtherSessions(), 'Signed out on other devices')}
      >
        Sign out other devices
      </button>
      <button disabled={busy} onClick={() => { setStatus({ text: '' }); setConfirming(true) }}>
        Delete account
      </button>
      {confirming && (
        <ConfirmDialog
          name="your account"
          onNo={() => setConfirming(false)}
          onYes={() => {
            setConfirming(false)
            run(() => auth.deleteUser(), 'Account deleted')
          }}
        />
      )}
    </>
  )
}
