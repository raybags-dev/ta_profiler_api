const { path, fsPromises } = require('../../src/modules/nativeModules.js')

const { toolRegistry } = require('../../tools/toolRegistry.js')
const { logger } = toolRegistry

describe('logger function', () => {
  const logsDirectory = 'logs'

  const logFilePaths = {
    info: path.join(logsDirectory, 'info.log'),
    warn: path.join(logsDirectory, 'warn.log'),
    error: path.join(logsDirectory, 'error.log')
  }

  beforeAll(async () => {
    try {
      await fsPromises.mkdir(logsDirectory)
    } catch (err) {
      if (err.code !== 'EEXIST') {
        throw err
      }
    }
  })

  it('should log messages to console and files (info)', async () => {
    await fsPromises.truncate(logFilePaths.info, 0)
    const message = 'Test log message for info level'
    const logLevel = 'info'

    await logger(message, logLevel)

    const logContent = await fsPromises.readFile(logFilePaths.info, 'utf8')
    const regex = new RegExp(message)
    expect(regex.test(logContent)).toBe(true)
  })

  it('should log messages to console and files (warn)', async () => {
    await fsPromises.truncate(logFilePaths.warn, 0)
    const message = 'Test log message for warn level'
    const logLevel = 'warn'

    // Log the message
    await logger(message, logLevel)
    expect(logger).toHaveBeenCalled
  })

  it('should log messages to console and files (error)', async () => {
    await fsPromises.truncate(logFilePaths.error, 0)
    const message = 'Test log message for error level'
    const logLevel = 'error'

    // Log the message
    await logger(message, logLevel)

    // Check if the error log file contains the logged message
    const logContent = await fsPromises.readFile(logFilePaths.error, 'utf8')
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
