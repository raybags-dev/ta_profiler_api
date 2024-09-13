const { path, sqlite3, fs } = require('../../modules/nativeModules.js')

const { NODE_ENV } = process.env
const isProduction = NODE_ENV === 'production'

let dbPath

if (isProduction) {
  dbPath = path.join('/app/src/storage/database', 'ta_profiles.sqlite')
} else {
  dbPath = path.join(__dirname, '../database/ta_profiles.sqlite')
}

// Ensure the directory exists
const dir = path.dirname(dbPath)
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true })
}

// Ensure the file exists and has appropriate permissions
try {
  if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, '', { mode: 0o600 })
  }
} catch (error) {
  console.error(`Error ensuring database file exists: ${error.message}`)
}

const db = new sqlite3.Database(
  dbPath,
  sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE,
  err => {
    if (err) {
      console.error(`Error connecting to <ta_profiles> db: ${err.message}`)
    } else {
      console.info(`Connected to <ta_profiles> db`)
    }
  }
)

// Handle application termination
process.on('SIGINT', () => {
  console.info('> Closing database connection...')
  db.close(err => {
    if (err) {
      console.error(`Error closing database connection: ${err.message}`)
    }
    process.exit(0)
  })
})

module.exports = db
