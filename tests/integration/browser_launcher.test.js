const puppeteerExtra = require('puppeteer-extra')
const puppeteerStealthPlugin = require('puppeteer-extra-plugin-stealth')

puppeteerExtra.use(puppeteerStealthPlugin())

test('puppeteer should launch a browser', async () => {
  const browser = await puppeteerExtra.launch()
  expect(browser).toBeTruthy()
  await browser.close()
})
