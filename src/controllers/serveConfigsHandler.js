const { logger } = require('../../tools/logger.js')
const { loadConfigs } = require('../../configurations/ochestrator.js')
const { handleExceptions } = require('../../middleware/errors.js')

async function serveConfigurations (req, res) {
  try {
    const configs = await handleExceptions(loadConfigs)()

    logger('Sending configurations to client.', 'info')

    return res.status(200).json(configs)
  } catch (error) {
    console.error('Error:', error.message)
    return res.status(500).json({
      status: 'failed',
      message: error.message || 'Something went wrong'
    })
  }
}

module.exports = { serveConfigurations }
