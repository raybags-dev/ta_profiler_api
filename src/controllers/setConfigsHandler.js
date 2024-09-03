const { logger } = require('../../tools/logger.js')
const { handleExceptions } = require('../../middleware/errors.js')
const { validateAndSaveConfigs } = require('../../configurations/setConfigs.js')

async function setConfigurations (req, res) {
  try {
    const requiredFields = [
      'headless_mode',
      'headless_custom_profile',
      'dev_port',
      'save_to_fs',
      'use_proxy',
      'save_to_cloud',
      'profile_count_depth',
      'regional_property_total_count',
      '_search_text'
    ]

    if (!req.body) {
      return res.status(404).json({
        status: 'failed',
        message: 'Invalid configurations json object'
      })
    }

    const client_configs = req.body

    const missingFields = requiredFields.filter(
      field => !(field in client_configs)
    )

    if (missingFields.length > 0) {
      return res.status(400).json({
        status: 'failed',
        message: `Missing required configuration fields: ${missingFields.join(
          ', '
        )}`
      })
    }

    const isConfigsSaved = await handleExceptions(validateAndSaveConfigs)(
      client_configs
    )

    if (!isConfigsSaved) {
      logger(
        'Configuration validation error - for details see error logs',
        'error'
      )
      return res.status(400).json({
        status: 'Failed',
        message: 'Configuration validation error - for details see error logs',
        object: {}
      })
    }

    logger('configurations saved', 'info')
    return res.status(200).json({
      status: 'success',
      message: 'Configurations saved successfully.',
      object: client_configs
    })
  } catch (error) {
    logger(`Error: ${error.message}`, 'error')
    return res.status(500).json({
      status: 'failed',
      message: error.message || 'Something went wrong'
    })
  }
}

module.exports = { setConfigurations }
