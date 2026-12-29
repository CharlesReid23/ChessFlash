// The settings, which come from environment variables. See .env.example.

// Sign-in services that only need an ID and a secret, and that say whether an email address
// is verified. Without that, someone could claim an account with another person's address.
const OAUTH_PROVIDERS = ['google', 'github', 'discord', 'twitch']

export function readConfig(env) {
  const production = env.NODE_ENV === 'production'
  const config = {
    production,
    baseUrl: new URL(env.BASE_URL || 'http://localhost:5173').origin,
    port: Number(env.PORT || 3000),
    database: env.DATABASE || 'data/chessflash.db',
    secret: env.AUTH_SECRET || (production ? '' : 'only-for-development-not-a-real-secret'),
    smtpUrl: env.SMTP_URL || '',
    emailFrom: env.EMAIL_FROM || 'ChessFlash <chessflash@localhost>',
    oauth: Object.fromEntries(
      OAUTH_PROVIDERS.map((name) => [
        name,
        {
          clientId: env[`${name.toUpperCase()}_CLIENT_ID`],
          clientSecret: env[`${name.toUpperCase()}_CLIENT_SECRET`],
        },
      ]).filter(([, { clientId, clientSecret }]) => clientId && clientSecret),
    ),
  }

  // Better to not start than to run a public site that isn't safe
  if (production) {
    const problems = [
      config.secret.length < 32 && 'AUTH_SECRET needs at least 32 characters',
      !config.baseUrl.startsWith('https://') && 'BASE_URL has to start with https://',
      !config.smtpUrl && 'SMTP_URL is missing, so no emails can be sent',
      !env.EMAIL_FROM && 'EMAIL_FROM is missing',
    ].filter(Boolean)
    if (problems.length > 0) throw new Error(`Check the .env file:\n- ${problems.join('\n- ')}`)
  }
  return config
}
