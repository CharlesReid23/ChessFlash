import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { beforeEach, test } from 'node:test'
import { createApp } from './app.js'
import { removeUnverified } from './auth.js'
import { readConfig } from './config.js'
import { openDatabase } from './database.js'

const ORIGIN = 'http://localhost:5173'
const PASSWORD = 'knight to f3 is good'
const LEAKED = 'password12345'

let app, db, emails, ip, lichessUser, githubUser

// Stand-ins for the other sites, so the tests don't use the internet
globalThis.fetch = async (input) => {
  const url = String(input?.url ?? input)
  if (url.startsWith('https://api.pwnedpasswords.com/range/')) {
    const sha1 = createHash('sha1').update(LEAKED).digest('hex').toUpperCase()
    return new Response(url.endsWith(sha1.slice(0, 5)) ? `${sha1.slice(5)}:99` : `${'0'.repeat(35)}:1`)
  }
  if (url === 'https://lichess.org/api/token') return Response.json({ access_token: 'x', token_type: 'Bearer' })
  if (url === 'https://lichess.org/api/account') return Response.json(lichessUser)
  if (url === 'https://github.com/login/oauth/access_token') return Response.json({ access_token: 'x', token_type: 'bearer' })
  if (url === 'https://api.github.com/user') return Response.json(githubUser)
  if (url === 'https://api.github.com/user/emails') {
    return Response.json([{ email: githubUser.email, primary: true, verified: githubUser.verified }])
  }
  throw new Error(`Unexpected request to ${url}`)
}

beforeEach(async () => {
  emails = []
  // Each test has its own address, because the limits are counted for each one
  ip = `2001:db8:${Math.floor(Math.random() * 65535).toString(16)}:${Math.floor(Math.random() * 65535).toString(16)}::1`
  db = openDatabase(':memory:')
  const config = readConfig({ GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'secret' })
  app = await createApp({ config, db, sendEmail: (email) => emails.push(email) })
})

// A browser that remembers its cookies
function browser() {
  const cookies = new Map()
  async function request(path, { body, origin = ORIGIN } = {}) {
    const response = await app.request(path.startsWith('http') ? path : `${ORIGIN}/api/auth${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        'content-type': 'application/json',
        'cf-connecting-ip': ip,
        origin,
        cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
      },
      body: body && JSON.stringify(body),
    })
    for (const line of response.headers.getSetCookie()) {
      const [, name, value] = line.match(/^([^=]+)=([^;]*)/)
      if (value && !/max-age=0/i.test(line)) cookies.set(name, value)
      else cookies.delete(name)
    }
    return response
  }
  return {
    request,
    cookies,
    post: (path, body = {}, options) => request(path, { body, ...options }),
    user: async () => (await (await request('/get-session')).json())?.user ?? null,
  }
}

const signUp = (page, email, password = PASSWORD) => page.post('/sign-up/email', { name: '', email, password })
const signIn = (page, email, password = PASSWORD) => page.post('/sign-in/email', { email, password })
const link = (email) => email.text.match(/http\S+/)[0]

async function verifiedUser(email) {
  const page = browser()
  await signUp(page, email)
  await page.request(link(emails.at(-1)))
  return page
}

async function oauth(page, provider, path = '/sign-in/social') {
  const start = await page.post(path, { provider, callbackURL: `${ORIGIN}/#/account`, errorCallbackURL: `${ORIGIN}/#/account` })
  const { url } = await start.json()
  const state = new URL(url).searchParams.get('state')
  const end = await page.request(`/callback/${provider}?code=abc&state=${state}`)
  return { url: new URL(url), location: end.headers.get('location') }
}

test('sign up, confirm the email, sign out and in', async () => {
  const page = browser()
  assert.equal((await signUp(page, 'Ann@example.com')).status, 200)
  assert.equal(await page.user(), null)
  assert.equal((await signIn(page, 'ann@example.com')).status, 403) // not confirmed yet

  await page.request(link(emails[0]))
  assert.equal((await page.user()).email, 'ann@example.com')
  await page.post('/sign-out')
  assert.equal(await page.user(), null)
  assert.equal((await signIn(page, 'ann@example.com', 'wrong password')).status, 401)
  assert.equal((await signIn(page, 'ann@example.com')).status, 200)
  assert.ok(await page.user())
})

test('passwords are stored with Argon2id', async () => {
  await signUp(browser(), 'ann@example.com')
  assert.match(db.prepare('SELECT password FROM account').get().password, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/)
})

test('refuses short and leaked passwords', async () => {
  assert.equal((await signUp(browser(), 'ann@example.com', 'short')).status, 400)
  const response = await signUp(browser(), 'ann@example.com', LEAKED)
  assert.equal((await response.json()).code, 'PASSWORD_COMPROMISED')
  assert.equal(db.prepare('SELECT count(*) n FROM user').get().n, 0)
})

test('does not show whether an address has an account', async () => {
  await verifiedUser('ann@example.com')
  const shape = async (response) => [response.status, Object.keys((await response.json()).user ?? {}).sort()]
  assert.deepEqual(await shape(await signUp(browser(), 'ann@example.com')), await shape(await signUp(browser(), 'bob@example.com')))
  assert.match(emails[1].subject, /already have/)

  const reset = async (email) => (await browser().post('/request-password-reset', { email })).text()
  assert.equal(await reset('ann@example.com'), await reset('nobody@example.com'))
  const wrong = async (email) => (await signIn(browser(), email, 'wrong password')).text()
  assert.equal(await wrong('ann@example.com'), await wrong('nobody@example.com'))
})

test('a password reset works once, and signs out everywhere', async () => {
  const page = await verifiedUser('ann@example.com')
  await browser().post('/request-password-reset', { email: 'ann@example.com' })
  const token = link(emails.at(-1)).split('/#/reset/')[1]
  const newPassword = 'bishop takes on h7'
  assert.equal((await browser().post('/reset-password', { token, newPassword })).status, 200)
  assert.equal(await page.user(), null)
  assert.equal((await browser().post('/reset-password', { token, newPassword })).status, 400)
  assert.equal((await signIn(browser(), 'ann@example.com')).status, 401)
  assert.equal((await signIn(browser(), 'ann@example.com', newPassword)).status, 200)
})

test('the owner of an address can take it back from someone who never confirmed it', async () => {
  await signUp(browser(), 'ann@example.com', 'password of an attacker')
  await browser().post('/request-password-reset', { email: 'ann@example.com' })
  const token = link(emails.at(-1)).split('/#/reset/')[1]
  await browser().post('/reset-password', { token, newPassword: PASSWORD })
  assert.equal((await signIn(browser(), 'ann@example.com', 'password of an attacker')).status, 401)
  assert.equal((await signIn(browser(), 'ann@example.com')).status, 200)
})

test('limits sign-in attempts, for each IP address', async () => {
  const statuses = []
  for (let i = 0; i < 6; i += 1) statuses.push((await signIn(browser(), 'ann@example.com')).status)
  assert.deepEqual(statuses, [401, 401, 401, 401, 401, 429])
  ip = '203.0.113.7'
  assert.equal((await signIn(browser(), 'ann@example.com')).status, 401)
})

test('refuses requests from other sites', async () => {
  const page = await verifiedUser('ann@example.com')
  const response = await page.post('/delete-user', {}, { origin: 'https://evil.example' })
  assert.equal(response.status, 403)
  assert.ok(await page.user())
  const redirect = await browser().post('/sign-in/social', { provider: 'lichess', callbackURL: 'https://evil.example' })
  assert.equal(redirect.status, 403)
})

test('scripts cannot read the session cookie, and it is only sent over HTTPS', async () => {
  const config = readConfig({
    NODE_ENV: 'production', BASE_URL: 'https://chess.example.com', AUTH_SECRET: 'x'.repeat(32), SMTP_URL: 'smtp://x', EMAIL_FROM: 'x@example.com',
  })
  const secure = await createApp({ config, db, sendEmail: (email) => emails.push(email) })
  await signUp(browser(), 'ann@example.com')
  db.prepare('UPDATE user SET emailVerified = 1').run()
  const response = await secure.request('https://chess.example.com/api/auth/sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://chess.example.com', 'cf-connecting-ip': ip },
    body: JSON.stringify({ email: 'ann@example.com', password: PASSWORD }),
  })
  const cookie = response.headers.getSetCookie().find((line) => line.includes('session_token'))
  assert.match(cookie, /^__Secure-/)
  assert.match(cookie, /HttpOnly/i)
  assert.match(cookie, /Secure/)
  assert.match(cookie, /SameSite=Lax/i)
})

test('sign in with Lichess, without an email address', async () => {
  lichessUser = { id: 'magnus', username: 'Magnus' }
  const page = browser()
  const { url, location } = await oauth(page, 'lichess')
  assert.equal(url.origin + url.pathname, 'https://lichess.org/oauth')
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
  assert.equal(url.searchParams.get('redirect_uri'), `${ORIGIN}/api/auth/callback/lichess`)
  assert.equal(location, `${ORIGIN}/#/account`)
  const user = await page.user()
  assert.equal(user.name, 'Magnus')

  const again = browser()
  await oauth(again, 'lichess')
  assert.equal((await again.user()).id, user.id)

  lichessUser = { id: 'hikaru', username: 'Hikaru' }
  const other = browser()
  await oauth(other, 'lichess')
  assert.notEqual((await other.user()).id, user.id)
  assert.equal(emails.length, 0)
})

test('connects services to one account', async () => {
  const page = await verifiedUser('ann@example.com')
  const { id } = await page.user()
  lichessUser = { id: 'ann', username: 'Ann' }
  await oauth(page, 'lichess', '/link-social')
  const lichessPage = browser()
  await oauth(lichessPage, 'lichess')
  assert.equal((await lichessPage.user()).id, id)

  githubUser = { id: 1, login: 'ann', email: 'ann@example.com', verified: true }
  const github = browser()
  await oauth(github, 'github')
  assert.equal((await github.user()).id, id)
})

test('refuses an unverified email from a service', async () => {
  githubUser = { id: 1, login: 'eve', email: 'ann@example.com', verified: false }
  const page = browser()
  const { location } = await oauth(page, 'github')
  assert.match(location, /error=/)
  assert.equal(await page.user(), null)
  await verifiedUser('ann@example.com')
  await oauth(page, 'github')
  assert.equal(await page.user(), null)
})

test('deleting an account removes everything', async () => {
  const page = await verifiedUser('ann@example.com')
  assert.equal((await page.post('/delete-user')).status, 200)
  for (const table of ['user', 'session', 'account']) {
    assert.equal(db.prepare(`SELECT count(*) n FROM ${table}`).get().n, 0, table)
  }
})

test('removes accounts that were never confirmed', async () => {
  await verifiedUser('ann@example.com')
  await signUp(browser(), 'bob@example.com')
  lichessUser = { id: 'magnus', username: 'Magnus' }
  await oauth(browser(), 'lichess')
  assert.equal(removeUnverified(db), 0)
  assert.equal(removeUnverified(db, Date.now() + 8 * 24 * 60 * 60 * 1000), 1)
  assert.equal(db.prepare('SELECT count(*) n FROM user').get().n, 2)
})

test('a public site does not start with unsafe settings', () => {
  assert.throws(() => readConfig({ NODE_ENV: 'production' }), /AUTH_SECRET/)
})
