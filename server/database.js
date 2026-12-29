import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'

// Open the database file, or create it. `:memory:` keeps it in memory, for the tests.
export function openDatabase(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const db = new Database(path)
  db.pragma('journal_mode = WAL') // reading and writing at the same time
  db.pragma('foreign_keys = ON') // deleting a user also deletes what belongs to them
  db.pragma('busy_timeout = 5000')
  return db
}
