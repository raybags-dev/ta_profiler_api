const { devLogger } = require('./loggers')

class Pacer {
  constructor (limit = 100, delayTime = 180000) {
    this.pageCount = 0
    this.limit = limit
    this.delayTime = delayTime
  }

  async incrementPage (pageInstance) {
    try {
      this.pageCount++
      devLogger(`processed pages: ${this.pageCount}`, 'info')

      if (this.pageCount >= this.limit) {
        devLogger(
          `Limit (${this.limit}) reached. Initiating ${
            this.delayTime / 60000
          }-minute backoff...`,
          'info'
        )
        await this.initiateBackoff()
      }
    } catch (error) {
      devLogger(`Error incrementing page: ${error.message}`, 'error')
    }
  }

  async initiateBackoff () {
    try {
      return new Promise(resolve => {
        setTimeout(() => {
          this.pageCount = 0
          devLogger('Backoff complete. Counter reset to 0.', 'info')
          resolve()
        }, this.delayTime)
      })
    } catch (error) {
      devLogger(`Error during backoff: ${error.message}`, 'error')
    }
  }
}

module.exports = { Pacer }
