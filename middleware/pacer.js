const { devLogger } = require('./loggers')

class Pacer {
  constructor (limit = 100, delayTime = 180000) {
    this.pageCount = 0
    this.limit = limit
    this.delayTime = delayTime
  }

  async incrementPage (pageInstance, browsers = []) {
    try {
      this.pageCount++
      devLogger(`processed pages: ${this.pageCount}`, 'info')

      if (this.pageCount >= this.limit) {
        devLogger(
          `${this.delayTime / 60000}-minute backoff initiated. Cleaning up...`,
          'info'
        )
        await this.initiateBackoff(browsers)
      }
    } catch (error) {
      devLogger(`Error incrementing page: ${error.message}`, 'error')
    }
  }

  async initiateBackoff (browsers = []) {
    try {
      await this.#closeBrowsers(browsers)
      return new Promise(resolve => {
        setTimeout(async () => {
          this.pageCount = 0
          devLogger('Backoff complete. Resuming crawl.', 'info')
          resolve()
        }, this.delayTime)
      })
    } catch (error) {
      devLogger(`Error during backoff: ${error.message}`, 'error')
    }
  }

  async #closeBrowsers (browsers) {
    try {
      if (!Array.isArray(browsers)) {
        throw new Error('Input must be a list of browser instances.')
      }
      for (const browser of browsers) {
        if (browser) {
          const pages = await browser.pages()

          for (const page of pages) {
            if (page) {
              await page.close()
            } else {
              devLogger('Invalid page instance found in the browser.', 'warn')
            }
          }
          devLogger('Cleanup completed, awaiting start signal...', 'info')
          await browser.close()
          return
        }

        devLogger('Invalid browser instance.', 'warn')
      }
    } catch (error) {
      const messages = [
        'Protocol error',
        '(Page.bringToFront)',
        '(Target.closeTarget)',
        'No target with given id found',
        'Session closed',
        'Connection closed',
        'Most likely the page has been closed'
      ]
      const isErrorMessage = messages.some(msg => error.message.includes(msg))
      if (isErrorMessage) return false

      devLogger(`Error closing browsers: ${error.message}`, 'error')
    }
  }
}

module.exports = { Pacer }
