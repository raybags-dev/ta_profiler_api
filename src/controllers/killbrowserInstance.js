const { logger } = require('../../tools/logger.js')
const { stopBrowser } = require('../proxy/proxy.js')

async function killbrowserInstance (req, res) {
  try {
    const success = await stopBrowser()
    if (success) {
      res.status(200).send('Process stopped')
    } else {
      res.status(200).json('No active browser instance detected')
    }
  } catch (error) {
    console.error('Error stopping process:', error.message)
    logger('Error Occured: Process could not be stopped', 'error')
    res.status(500).send('Error stopping process')
  }
}

module.exports = { killbrowserInstance }
