const {
  asyncMiddleware,
  handleExceptions
} = require('../../../middleware/errors.js')
const { logger } = require('../../../middleware/loggers.js')

jest.mock('../../../middleware/loggers.js', () => ({
  logger: jest.fn()
}))

describe('Error Middleware', () => {
  describe('asyncMiddleware', () => {
    let mockRequest, mockResponse, mockNext, mockHandler

    beforeEach(() => {
      mockRequest = {}
      mockResponse = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      }
      mockNext = jest.fn()
      console.warn = jest.fn() // Mock console.warn
    })

    test('should throw an error if handler is not a function', () => {
      expect(() => asyncMiddleware()).toThrow(
        'asyncMiddleware: handler must be a function'
      )
    })

    test('should call the handler and return a successful response', async () => {
      mockHandler = jest.fn().mockResolvedValueOnce()
      const middleware = asyncMiddleware(mockHandler)

      await middleware(mockRequest, mockResponse, mockNext)

      expect(mockHandler).toHaveBeenCalled()
      expect(mockResponse.status).not.toHaveBeenCalled()
      expect(mockResponse.json).not.toHaveBeenCalled()
    })

    test('should catch errors and return a 500 response', async () => {
      const error = new Error('Something went wrong!')
      mockHandler = jest.fn().mockRejectedValueOnce(error)
      const middleware = asyncMiddleware(mockHandler)

      await middleware(mockRequest, mockResponse, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(500)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'async-error',
        message: error.message
      })
      expect(console.warn).toHaveBeenCalledWith('Error message:', error)
      expect(mockNext).not.toHaveBeenCalled() // Ensure next is not called
    })

    test('should call next with a CastError', async () => {
      const error = new Error('Invalid ID format')
      error.name = 'CastError' // Set the error name to CastError
      mockHandler = jest.fn().mockRejectedValueOnce(error)
      const middleware = asyncMiddleware(mockHandler)

      await middleware(mockRequest, mockResponse, mockNext)

      expect(mockNext).toHaveBeenCalledWith({
        error: 'Invalid document ID format',
        message: error
      })
    })

    test('should log a generic error and not call next', async () => {
      const error = new Error('General error')
      mockHandler = jest.fn().mockRejectedValueOnce(error)
      const middleware = asyncMiddleware(mockHandler)

      await middleware(mockRequest, mockResponse, mockNext)

      expect(console.warn).toHaveBeenCalledWith('Error message:', error)
      expect(mockNext).not.toHaveBeenCalled()
    })
  })

  describe('handleExceptions', () => {
    it('should return the result of the function if it succeeds', async () => {
      const mockFunc = jest.fn().mockResolvedValue('Success')
      const result = await handleExceptions(mockFunc)()
      expect(result).toBe('Success')
    })

    it('should log the error and return null if the function throws an error', async () => {
      const mockError = new Error('Something went wrong')
      const mockFunc = jest.fn().mockRejectedValue(mockError)

      const result = await handleExceptions(mockFunc)()
      expect(result).toBeNull()
      expect(logger).toHaveBeenCalledWith(
        `Exception in ${mockFunc.name} - ${mockError}`,
        'error'
      )
    })
  })
})
