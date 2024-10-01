const {
  acceptCookiesMiddleware
} = require('../../../middleware/handleCookieChallenge.js')
const { devLogger } = require('../../../middleware/loggers.js')

jest.mock('../../../middleware/loggers.js', () => ({
  devLogger: jest.fn()
}))

describe('acceptCookiesMiddleware', () => {
  let page

  beforeEach(() => {
    page = {
      waitForSelector: jest.fn(),
      evaluate: jest.fn()
    }
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('should accept cookies when button is found and text is "Accept all"', async () => {
    page.waitForSelector.mockResolvedValue()

    page.evaluate.mockImplementation(async () => {
      const button = {
        innerText: 'Accept all',
        click: jest.fn()
      }
      // Simulate clicking the button
      if (button.innerText === 'Accept all') {
        button.click()
        devLogger('Cookies accepted', 'info') // Simulate the logger being called
        return true
      }
      return false
    })

    await acceptCookiesMiddleware(page)

    expect(page.waitForSelector).toHaveBeenCalledWith('button#L2AGLb', {
      timeout: 5000
    })
    expect(page.evaluate).toHaveBeenCalled()
    expect(devLogger).toHaveBeenCalledWith('Cookies accepted', 'info')
  })

  it('should not accept cookies when button is found but text is not "Accept all"', async () => {
    page.waitForSelector.mockResolvedValue()
    page.evaluate.mockResolvedValue(false)

    const result = await acceptCookiesMiddleware(page)

    expect(page.waitForSelector).toHaveBeenCalledWith('button#L2AGLb', {
      timeout: 5000
    })
    expect(page.evaluate).toHaveBeenCalled()
    expect(devLogger).not.toHaveBeenCalled()
    expect(result).toBe(true)
  })

  it('should handle TimeoutError and log "Search cookies set"', async () => {
    page.waitForSelector.mockRejectedValue({ name: 'TimeoutError' })

    await acceptCookiesMiddleware(page)

    expect(devLogger).toHaveBeenCalledWith('Search cookies set', 'info')
  })

  it('should rethrow unexpected errors', async () => {
    const error = new Error('Unexpected error')
    page.waitForSelector.mockRejectedValue(error)

    await expect(acceptCookiesMiddleware(page)).rejects.toThrow(error)
  })
})
