const { Pacer } = require('../../../middleware/pacer.js')
const { devLogger } = require('../../../middleware/loggers.js')

jest.mock('../../../middleware/loggers.js', () => ({
  devLogger: jest.fn()
}))

describe('Pacer Class', () => {
  const limit = 3 // Limit of pages
  const delayTime = 3 * 60 * 1000 // 3 minutes
  let pacer

  beforeEach(() => {
    jest.clearAllMocks()
    pacer = new Pacer(limit, delayTime)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  test('should initialize with default values', () => {
    expect(pacer.pageCount).toBe(0)
    expect(pacer.limit).toBe(limit)
    expect(pacer.delayTime).toBe(delayTime)
  })

  test('should increment page count and log info', async () => {
    await pacer.incrementPage()
    expect(pacer.pageCount).toBe(1)
    expect(devLogger).toHaveBeenCalledWith('processed pages: 1', 'info')
  })
})
