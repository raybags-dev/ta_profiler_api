const { logger, devLogger } = require('../../../middleware/loggers.js')
const {
  winston,
  path,
  existsSync,
  mkdirSync
} = require('../../../src/modules/nativeModules.js')

// color code stripper helper
const stripAnsi = message => message.replace(/\x1b\[\d+m/g, '')
// Mock winston to include format and combine
jest.mock('../../../src/modules/nativeModules.js', () => ({
  winston: {
    createLogger: jest.fn(),
    format: {
      combine: jest.fn(),
      timestamp: jest.fn(),
      printf: jest.fn(({ level, message }) => message),
      simple: jest.fn()
    },
    transports: {
      Console: jest.fn(),
      File: jest.fn()
    }
  },
  path: {
    join: jest.fn()
  },
  existsSync: jest.fn(),
  mkdirSync: jest.fn()
}))

// Mock formatLogMessage if it's in the global scope
global.formatLogMessage = jest.fn(message => message) // Adjust according to your actual implementation

describe('Logger Tests', () => {
  const mockLogger = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  }

  beforeEach(() => {
    jest.clearAllMocks()
    winston.createLogger.mockReturnValue(mockLogger)
    existsSync.mockReturnValue(false)
  })

  describe('logger function', () => {
    it('should log an info message correctly', async () => {
      const message = 'Test info message'
      const expectedMessage = expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z \[INFO\]: Test info message$/
      )

      await logger(message, 'info')

      expect(mockLogger.info).toHaveBeenCalledWith(expectedMessage)
      expect(mkdirSync).toHaveBeenCalledWith('logs')
    })

    it('should log a warn message correctly', async () => {
      const message = 'Test warn message'
      const expectedMessage = expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z \[WARN\]: Test warn message$/
      )

      await logger(message, 'warn')

      expect(mockLogger.warn).toHaveBeenCalledWith(expectedMessage)
    })

    it('should log an error message correctly', async () => {
      const message = 'Test error message'
      const expectedMessage = expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z \[ERROR\]: Test error message$/
      )

      await logger(message, 'error')

      expect(mockLogger.error).toHaveBeenCalledWith(expectedMessage)
    })

    it('should handle unexpected log levels gracefully', async () => {
      const message = 'Test unexpected level message'
      await logger(message, 'debug')

      expect(mockLogger.info).toHaveBeenCalled() // Fallback to info
    })
  })

  describe('devLogger function', () => {
    beforeEach(() => {
      jest.spyOn(console, 'log').mockImplementation(() => {})
      jest.spyOn(console, 'warn').mockImplementation(() => {})
      jest.spyOn(console, 'error').mockImplementation(() => {})
      jest.spyOn(console, 'table').mockImplementation(() => {})
    })
    afterEach(() => {
      jest.restoreAllMocks()
    })

    // it('should log an info message to the console', () => {
    //   const message = 'Dev info message'
    //   devLogger(message, 'info')

    //   expect(console.log).toHaveBeenCalledWith(
    //     expect.stringMatching(
    //       /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z Dev info message/
    //     )
    //   )
    // })
    // it('should log a warn message to the console', () => {
    //   const message = 'Dev warn message'
    //   devLogger(message, 'warn')

    //   expect(console.warn).toHaveBeenCalledWith(
    //     expect.stringMatching(
    //       /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z Dev warn message/
    //     )
    //   )
    // })
    // it('should log an error message to the console', () => {
    //   const message = 'Dev error message'
    //   devLogger(message, 'error')

    //   expect(console.error).toHaveBeenCalledWith(
    //     expect.stringMatching(
    //       /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z Dev error message/
    //     )
    //   )
    // })
    // it('should log a table if the message is an array of objects', () => {
    //   const message = [{ key: 'value1' }, { key: 'value2' }]
    //   devLogger(message, 'table')

    //   expect(console.table).toHaveBeenCalledWith(message)
    // })
    // it('should log a default message for unknown log level', () => {
    //   const message = 'Unknown log level message'
    //   expect(() => devLogger(message, 'unknown')).toThrow(
    //     'Invalid log level in <devLogger>'
    //   )
    //   expect(console.warn).toHaveBeenCalled()
    // })

    test('should log an info message to the console', () => {
      const message = 'Dev info message'
      devLogger(message, 'info')

      // Capture the logged message and strip ANSI codes
      const loggedMessage = stripAnsi(console.log.mock.calls[0][0])

      expect(loggedMessage).toMatch(
        /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z Dev info message/
      )
    })

    test('should log a warn message to the console', () => {
      const message = 'Dev warn message'
      devLogger(message, 'warn')

      // Capture the logged message and strip ANSI codes
      const loggedMessage = stripAnsi(console.warn.mock.calls[0][0])

      expect(loggedMessage).toMatch(
        /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z Dev warn message/
      )
    })

    test('should log an error message to the console', () => {
      const message = 'Dev error message'
      devLogger(message, 'error')

      // Capture the logged message and strip ANSI codes
      const loggedMessage = stripAnsi(console.error.mock.calls[0][0])

      expect(loggedMessage).toMatch(
        /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z Dev error message/
      )
    })
  })
})
