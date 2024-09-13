const { toolRegistry } = require('../tools/toolRegistry.js')
const { devLogger } = toolRegistry

async function acceptCookiesMiddleware (page) {
  try {
    await page.waitForSelector('button#L2AGLb', { timeout: 5000 })

    const buttonFound = await page.evaluate(() => {
      const button = document.querySelector('button#L2AGLb')
      const div = button
        ? button.querySelector('div.QS5gu.sy4vM[role="none"]')
        : null
      if (div && div.innerText === 'Accept all') {
        button.click()
        devLogger('Cookies accepted', 'info')
        return true
      }
      return false
    })

    if (!buttonFound) return true
  } catch (e) {
    if (e.name === 'TimeoutError') {
      devLogger('No cookies banner found', 'info')
    } else {
      throw e
    }
  }

  return true
}

module.exports = { acceptCookiesMiddleware }
