const { logger } = require('../../tools/logger.js')
const { collectSingleTripAdvisorData } = require('../workers/profiler.js')

async function handleProfileCreation (req, res) {
  try {
    logger('Crawling individual properties initiated....')
    startCrawling()
    return res.status(200).json({
      status: 'Process started...',
      isDone: false,
      message: 'property profiles collection initiated....'
    })
  } catch (error) {
    console.error('Error:', error.message)
    return res.status(500).json({
      status: 'failed',
      message: error.message || 'Something went wrong'
    })
  }
}

async function startCrawling () {
  try {
    const requestStatus = await collectSingleTripAdvisorData()

    if (requestStatus.status === 'failed') {
      logger(requestStatus.message, 'error')
    }
    logger('Crawling process completed.')
  } catch (error) {
    console.warn('Error during crawling:', error.message)
  }
}

module.exports = { handleProfileCreation }
