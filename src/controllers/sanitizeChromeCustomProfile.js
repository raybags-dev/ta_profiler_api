const { logger } = require('../../tools/logger.js')
const { createPuppeteerProfileFolder } = require('../proxy/proxy.js')
const { stopBrowser } = require('../proxy/proxy.js')
const { deleteChromeCustomFolder } = require('../../tools/utility_funcs.js')

async function sanitizeChromeCustomProfile (req, res) {
  try {
    logger('Processing request to sanitize browser...')
    await stopBrowser()

    const maxRetries = 3
    let attempt = 0
    let isDetached = false

    // Retry deleting Chrome custom folder incase of failure
    while (attempt < maxRetries) {
      isDetached = await deleteChromeCustomFolder()
      if (isDetached) {
        break
      }
      attempt++
      logger(`Retry attempt ${attempt} for deleting custom folder...`)
    }

    if (!isDetached) {
      throw new Error(
        `Failed to delete custom folder after ${maxRetries} attempts.`
      )
    }

    logger('Creating new custom profile...')
    const response = await createPuppeteerProfileFolder()

    if (response.state) {
      logger('Profile folder created and cleaned up successfully.')
      res.status(200).json({
        state: 'success',
        message: 'chrome-custom-profile sanitized'
      })
    } else {
      logger('Failed to reset chrome custom profile.', 'error')
      res.status(400).json({
        state: 'failed',
        message: 'chrome-custom-profile did not reset successfully'
      })
    }
  } catch (error) {
    console.error('Error during sanitization process:', error.message)
    logger(
      'Error in <sanitizeChromeCustomProfile>: Failed to sanitize custom folder!',
      'error'
    )
    res.status(500).json({
      state: 'error',
      message: 'Failed to sanitize chrome custom profile.'
    })
  }
}

module.exports = { sanitizeChromeCustomProfile }
