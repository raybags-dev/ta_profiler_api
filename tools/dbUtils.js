const db = require('../src/storage/clients/dbConnector.js')
const { logger } = require('./logger.js')
const { devLogger } = require('./devLogger.js')

async function testDatabase () {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      try {
        // Check column count in the main table
        db.all('PRAGMA table_info(main_table);', [], (err, columns) => {
          if (err) {
            devLogger(`is_database_integrity: false, ${err.message}`, 'error')
            reject(err)
          } else {
            devLogger(`is_database_integrity: true`, 'info')
            const expectedColumnCount = 50
            if (columns.length !== expectedColumnCount) {
              const errorMessage = `Expected ${expectedColumnCount} columns but found ${columns.length}`
              devLogger(errorMessage, 'error')
              reject(new Error(errorMessage))
              return
            }
            // Store the column count
            const column_count = columns.length
            // Check row count in the main table
            db.get(
              'SELECT COUNT(*) AS rowCount FROM main_table;',
              [],
              (err, result) => {
                if (err) {
                  const errorMsg = `Error counting rows: ${err.message}`
                  logger(errorMsg, 'error')
                  devLogger(errorMsg, 'error')
                  reject(err)
                } else {
                  const row_count = result?.rowCount || 0

                  const msg = {
                    db_connected: true,
                    db_storage_state: 'ready',
                    column_count: column_count,
                    row_count: row_count
                  }
                  // logger(JSON.stringify(msg), 'info')

                  if (row_count === 0) {
                    logger('Database is empty', 'info')
                    resolve('')
                  } else {
                    resolve(`Database contains ${row_count} records`)
                  }
                }
              }
            )
          }
        })
      } catch (error) {
        const errorMsg = `Error in database test: ${error.message}`
        // devLogger(errorMsg, 'error')
        reject(error)
      }
    })
  })
}

module.exports = { testDatabase }
