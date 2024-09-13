const {
  winston,
  path,
  existsSync,
  mkdirSync
} = require('../src/modules/nativeModules.js')

function getWinstonConfig () {
  const logsDirectory = 'logs'

  if (!existsSync(logsDirectory)) {
    mkdirSync(logsDirectory)
  }

  return winston.createLogger({
    transports: [
      new winston.transports.Console(),
      new winston.transports.File({
        filename: path.join(logsDirectory, 'info.log'),
        level: 'info'
      }),
      new winston.transports.File({
        filename: path.join(logsDirectory, 'warn.log'),
        level: 'warn'
      }),
      new winston.transports.File({
        filename: path.join(logsDirectory, 'error.log'),
        level: 'error'
      })
    ]
  })
}
async function formatLogMessage (message, level) {
  const timestamp = new Date().toISOString()
  const logLevels = ['info', 'warn', 'error']

  if (!logLevels.includes(level.toLowerCase())) {
    return message
  }

  let logMessage = `[${timestamp}][${level.toUpperCase()}]: `

  if (Array.isArray(message)) {
    console.table(message)
  } else if (typeof message === 'object') {
    console.table([message])
  } else {
    logMessage += message
  }

  return logMessage
}

module.exports = { getWinstonConfig, formatLogMessage }
