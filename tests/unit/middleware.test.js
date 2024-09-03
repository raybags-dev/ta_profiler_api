const { handleExceptions } = require('../../middleware/errors.js')
const { logger } = require('../../tools/logger.js')

jest.mock('../../tools/logger.js')

describe('handleExceptions', () => {
  afterEach(() => {
    jest.clearAllMocks()
  })

  it('should return the result of the function when no exception occurs', async () => {
    const mockFunction = jest.fn().mockResolvedValue('success')
    const wrappedFunction = handleExceptions(mockFunction)

    const result = await wrappedFunction('arg1', 'arg2')

    expect(mockFunction).toHaveBeenCalledWith('arg1', 'arg2')
    expect(result).toBe('success')
  })
})
