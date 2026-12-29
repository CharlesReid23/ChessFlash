import { serve } from '@hono/node-server'
import { createApp } from './app.js'
import { removeUnverified } from './auth.js'
import { readConfig } from './config.js'
import { openDatabase } from './database.js'
import { createMailer } from './email.js'

const DAY = 24 * 60 * 60 * 1000 // ms

// On an older version, the database crashes without saying why
if (Number.parseInt(process.versions.node) < 24) {
  console.error(`The server needs Node.js 24 or newer, and this is ${process.version}`)
  process.exit(1)
}

const config = readConfig(process.env)
const db = openDatabase(config.database)
const app = await createApp({ config, db, sendEmail: createMailer(config) })

removeUnverified(db)
setInterval(() => removeUnverified(db), DAY)

// Only reachable from this computer. In production, Cloudflare's tunnel runs here too.
const server = serve({ fetch: app.fetch, port: config.port, hostname: '127.0.0.1' }, () => {
  console.log(`Server on http://localhost:${config.port}, for ${config.baseUrl}`)
})

function stop() {
  server.close(() => {
    db.close()
    process.exit(0)
  })
  setTimeout(() => process.exit(0), 5000).unref() // don't wait forever for open connections
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
