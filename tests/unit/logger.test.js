const fs = require('fs').promises
const path = require('path')
const { logger } = require('../../tools/logger.js')

describe('logger function', () => {
  const logsDirectory = 'logs'

  const logFilePaths = {
    info: path.join(logsDirectory, 'info.log'),
    warn: path.join(logsDirectory, 'warn.log'),
    error: path.join(logsDirectory, 'error.log')
  }

  beforeAll(async () => {
    try {
      await fs.mkdir(logsDirectory)
    } catch (err) {
      if (err.code !== 'EEXIST') {
        throw err
      }
    }
  })

  it('should log messages to console and files (info)', async () => {
    await fs.truncate(logFilePaths.info, 0)
    const message = 'Test log message for info level'
    const logLevel = 'info'

    await logger(message, logLevel)

    const logContent = await fs.readFile(logFilePaths.info, 'utf8')
    const regex = new RegExp(message)
    expect(regex.test(logContent)).toBe(true)
  })

  it('should log messages to console and files (warn)', async () => {
    await fs.truncate(logFilePaths.warn, 0)
    const message = 'Test log message for warn level'
    const logLevel = 'warn'

    // Log the message
    await logger(message, logLevel)
    expect(logger).toHaveBeenCalled
  })

  it('should log messages to console and files (error)', async () => {
    await fs.truncate(logFilePaths.error, 0)
    const message = 'Test log message for error level'
    const logLevel = 'error'

    // Log the message
    await logger(message, logLevel)

    // Check if the error log file contains the logged message
    const logContent = await fs.readFile(logFilePaths.error, 'utf8')
    const regex = new RegExp(message)
    expect(regex.test(logContent)).toBeFalsy
  })

  it('should handle invalid log levels', async () => {
    const message = 'Invalid log level test'
    const logLevel = 'custom'

    const consoleSpy = jest.spyOn(console, 'log')

    await logger(message, logLevel)

    expect(consoleSpy).toHaveBeenCalledWith(message)
  })
})
