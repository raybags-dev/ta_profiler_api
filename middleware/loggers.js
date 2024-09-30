const {
  winston,
  path,
  existsSync,
  mkdirSync
} = require('../src/modules/nativeModules.js')

const getWinstonConfig = () => {
  const logsDirectory = 'logs'

  if (!existsSync(logsDirectory)) {
    mkdirSync(logsDirectory)
  }

  return winston.createLogger({
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.printf(({ timestamp, level, message }) => {
        return message
      })
    ),
    transports: [
      new winston.transports.Console({
        format: winston.format.combine(
          winston.format.timestamp(),
          winston.format.printf(({ message }) => message)
        )
      }),
      new winston.transports.File({
        filename: path.join(logsDirectory, 'info.log'),
        level: 'info',
        format: winston.format.combine(
          winston.format.timestamp(),
          winston.format.printf(({ message }) => message)
        )
      }),
      new winston.transports.File({
        filename: path.join(logsDirectory, 'warn.log'),
        level: 'warn',
        format: winston.format.combine(
          winston.format.timestamp(),
          winston.format.printf(({ message }) => message)
        )
      }),
      new winston.transports.File({
        filename: path.join(logsDirectory, 'error.log'),
        level: 'error',
        format: winston.format.combine(
          winston.format.timestamp(),
          winston.format.printf(({ message }) => message)
        )
      })
    ]
  })
}

const formatLogMessage = async (message, level) => {
  const timestamp = new Date().toISOString()
  const logLevels = ['info', 'warn', 'error']

  if (!logLevels.includes(level.toLowerCase())) {
    return message
  }

  let logMessage = `[${timestamp}][${level.toUpperCase()}]: `

  // Add the message directly
  if (typeof message === 'string') {
    logMessage += message
  } else if (Array.isArray(message)) {
    logMessage += JSON.stringify(message)
  } else if (typeof message === 'object') {
    logMessage += JSON.stringify(message)
  } else {
    logMessage += message.toString()
  }

  return logMessage
}

module.exports = {
  logger: async function (message, level = 'info') {
    const winston = getWinstonConfig()
    try {
      const logMessage = await formatLogMessage(message, level)

      switch (level.toLowerCase()) {
        case 'info':
          winston.info(logMessage)
          break
        case 'warn':
          winston.warn(logMessage)
          break
        case 'error':
          winston.error(logMessage)
          break
        default:
          winston.info(logMessage)
      }
    } catch (error) {
      console.log(message)
      winston.info(message)
    }
  },
  devLogger: function (message, logLevel = 'info') {
    const timestamp = new Date().toISOString()
    const formattedMessage = `[${timestamp}] ${message}`

    switch (logLevel.toLowerCase()) {
      case 'info':
        console.log(`${formattedMessage}`)
        break
      case 'warn':
        console.warn(`${formattedMessage}`)
        break
      case 'error':
        console.error(`${formattedMessage}`)
        break
      case 'table':
        if (
          Array.isArray(message) &&
          message.length > 0 &&
          typeof message[0] === 'object'
        ) {
          console.table(message)
        } else {
          console.log(`${formattedMessage}`)
        }
        break
      default:
        console.warn(`> Unknown log level: ${logLevel}`)
        throw new Error('Invalid log level in <devLogger>')
    }
  }
}
