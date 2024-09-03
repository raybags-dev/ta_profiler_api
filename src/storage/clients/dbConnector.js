const sqlite3 = require('sqlite3').verbose()
const path = require('path')
const { logger } = require('../../../tools/logger.js')

// Create a single database connection
const dbPath = path.join(__dirname, '../database/ta_profiles.sqlite')
const db = new sqlite3.Database(dbPath, err => {
  if (err) {
    logger(`Error connecting to <ta_profiles> db: ${err.message}`, 'error')
  } else {
    logger(`Connected to <ta_profiles> db`)
  }
})

module.exports = db
