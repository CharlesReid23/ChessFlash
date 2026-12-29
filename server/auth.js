import { randomUUID } from 'node:crypto'
import { hash, verify } from '@node-rs/argon2'
import { betterAuth } from 'better-auth'
import { genericOAuth, haveIBeenPwned } from 'better-auth/plugins'

const DAY = 24 * 60 * 60 // seconds
const UNVERIFIED_DAYS = 7 // how long an account waits for its email to be confirmed

// Lichess doesn't say whether an email address is verified, so we don't ask for it. Those
// users get a made-up address instead. `.invalid` can never be a real one.
const NO_EMAIL = '@lichess.invalid'

// Lichess lets any site use its sign-in, without registering first
const lichess = (baseUrl) => ({
  providerId: 'lichess',
  name: 'Lichess',
  clientId: new URL(baseUrl).host,
  authorizationUrl: 'https://lichess.org/oauth',
  tokenUrl: 'https://lichess.org/api/token',
  userInfoUrl: 'https://lichess.org/api/account',
  tokenEndpointAuth: { method: 'none' },
  mapProfileToUser: ({ username }) => ({
    name: username,
    email: `${randomUUID()}${NO_EMAIL}`,
    emailVerified: false,
  }),
})

// User accounts, handled by Better Auth. What is set here is stricter than its defaults.
export function createAuth({ config, db, sendEmail }) {
  const { baseUrl } = config

  return betterAuth({
    appName: 'ChessFlash',
    baseURL: baseUrl,
    basePath: '/api/auth',
    secret: config.secret,
    database: db,
    telemetry: { enabled: false },

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      // Argon2id, with the settings OWASP recommends
      password: {
        hash: (password) => hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 }),
        verify: ({ hash: saved, password }) => verify(saved, password),
      },
      // The token comes after the #, so it never ends up in server logs
      sendResetPassword: async ({ user, token }) => {
        if (user.email.endsWith(NO_EMAIL)) return
        sendEmail({
          to: user.email,
          subject: 'Set a new ChessFlash password',
          text: `Set a new password within an hour:\n${baseUrl}/#/reset/${token}\n\nIf you didn't ask for this, you can ignore this email.`,
        })
      },
      // Opening the link proves that the address is theirs, so remove anything that was
      // added by someone who never proved it
      onPasswordReset: async ({ user }) => {
        if (user.emailVerified) return
        db.prepare(`DELETE FROM account WHERE userId = ? AND providerId != 'credential'`).run(user.id)
        db.prepare('UPDATE user SET emailVerified = 1 WHERE id = ?').run(user.id)
      },
      // The page looks the same as for a new account, so only the owner finds out
      onExistingUserSignUp: async ({ user }) => {
        sendEmail({
          to: user.email,
          subject: 'You already have a ChessFlash account',
          text: `Someone tried to sign up with this address, but it already has an account.\n\nIf that was you, sign in, or set a new password:\n${baseUrl}/#/forgot\n\nIf not, you can ignore this email.`,
        })
      },
    },

    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true, // again, when signing in before it is confirmed
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        if (user.email.endsWith(NO_EMAIL)) return
        const link = new URL(url)
        link.searchParams.set('callbackURL', `${baseUrl}/#/account`) // which also shows errors
        sendEmail({
          to: user.email,
          subject: 'Confirm your email for ChessFlash',
          text: `Confirm your email within an hour:\n${link}\n\nIf you didn't sign up, ignore this email and don't open the link.`,
        })
      },
    },

    socialProviders: config.oauth,

    account: {
      encryptOAuthTokens: true,
      accountLinking: {
        trustedProviders: ['lichess'], // its address never matches one of a real user
        allowDifferentEmails: true, // when connecting a service while signed in
      },
    },

    user: {
      deleteUser: { enabled: true },
      validateUserInfo: async ({ user, source }) => {
        const { action, method, oauth } = source
        if (method !== 'oauth' || action === 'sign-in' || oauth.providerId === 'lichess') return
        if (user.emailVerified !== true) return { error: 'email_not_verified' }
      },
    },

    // Keep as little as possible: no profile pictures
    databaseHooks: {
      user: { create: { before: async (user) => ({ data: { ...user, image: null } }) } },
    },

    session: {
      expiresIn: 30 * DAY,
      updateAge: DAY,
      freshAge: DAY, // deleting the account needs a sign-in from the last day
    },

    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      // Counted for each IP address, and only by successful attempts within the limit
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-up/email': { window: 10 * 60, max: 5 },
        '/request-password-reset': { window: 10 * 60, max: 3 },
        '/reset-password': { window: 60, max: 5 },
      },
    },

    advanced: {
      // Cloudflare sets this, and the server can only be reached through Cloudflare
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    },

    plugins: [
      haveIBeenPwned(), // refuses leaked passwords. Only sends part of a hash.
      genericOAuth({ config: [lichess(baseUrl)] }),
    ],
  })
}

// Remove accounts whose email was never confirmed, so nobody can keep an address occupied
export function removeUnverified(db, now = Date.now()) {
  const before = new Date(now - UNVERIFIED_DAYS * DAY * 1000).toISOString()
  return db
    .prepare(`DELETE FROM user WHERE emailVerified = 0 AND createdAt < ? AND email NOT LIKE ?`)
    .run(before, `%${NO_EMAIL}`).changes
}
