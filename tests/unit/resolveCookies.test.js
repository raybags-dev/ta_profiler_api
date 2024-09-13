const { puppeteer } = require('../../src/modules/nativeModules.js')

const {
  acceptCookiesMiddleware
} = require('../../middleware/handleCookieChallenge.js')
const { devLogger } = require('../../tools/devLogger.js')

jest.mock('../../tools/devLogger.js', () => ({
  devLogger: jest.fn()
}))

describe('acceptCookiesMiddleware', () => {
  let browser
  let page

  beforeAll(async () => {
    browser = await puppeteer.launch()
    page = await browser.newPage()
  })

  afterAll(async () => {
    await browser.close()
  })

  beforeEach(async () => {
    await page.goto('about:blank')
    devLogger.mockClear()
  })

  it('should log no cookies banner found if the button is not present', async () => {
    await acceptCookiesMiddleware(page)

    expect(devLogger).toHaveBeenCalledWith(
      expect.stringContaining('No cookies banner found'),
      'info'
    )
  }, 10000)
})
