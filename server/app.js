import { serveStatic } from '@hono/node-server/serve-static'
import { getMigrations } from 'better-auth/db/migration'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { secureHeaders } from 'hono/secure-headers'
import { createAuth } from './auth.js'

const MAX_BODY = 64 * 1024 // bytes

// The whole server: the accounts under /api/auth, and the built site
export async function createApp({ config, db, sendEmail }) {
  const auth = createAuth({ config, db, sendEmail })
  const { runMigrations } = await getMigrations(auth.options)
  await runMigrations() // makes the tables, or adds what a newer version needs

  const app = new Hono()
  app.use(
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"], // the board positions its pieces with styles
        imgSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
      xFrameOptions: 'DENY',
      referrerPolicy: 'no-referrer',
      strictTransportSecurity: config.production && 'max-age=31536000',
    }),
  )

  app.use('/api/*', bodyLimit({ maxSize: MAX_BODY }))
  app.use('/api/*', async (c, next) => {
    await next()
    c.header('Cache-Control', 'no-store')
  })
  app.get('/api/health', (c) => c.json({ ok: true }))
  app.get('/api/providers', (c) => c.json([...Object.keys(config.oauth), 'lichess']))
  app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw))
  app.all('/api/*', (c) => c.json({ message: 'Not found' }, 404))

  // Vite puts a hash in the names under /assets, so those files never change
  app.use('*', async (c, next) => {
    await next()
    const forever = c.req.path.startsWith('/assets/') && c.res.ok
    c.header('Cache-Control', forever ? 'public, max-age=31536000, immutable' : 'no-cache')
  })
  app.use('*', serveStatic({ root: './dist' }))

  return app
}
