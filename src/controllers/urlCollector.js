const { collect_TA_URLs } = require('../workers/collectRegionalData.js')
const { devLogger } = require('../../tools/devLogger.js')

async function collectPropertyUrls (req, res) {
  try {
    const response = await collect_TA_URLs(req, res)

    if (response.isDone && response.data.length) {
      return res.status(202).json({
        message: 'Url collection process completed successfully!',
        data: response.data
      })
    }
    if (!response?.isDone && !response.data?.length) {
      return res.status(404).json({
        message:
          'Network issue. No endpoints were collected. Please try again later'
      })
    }
    if (response.ErrorCode === 502) {
      return res.status(504).json({
        error: 'Gateway timeout',
        message: 'The server did not receive a timely response.'
      })
    }
  } catch (e) {
    devLogger(e, 'warn')
    return res
      .status(500)
      .json({ Error: 'Server error', message: 'Something went wrong!' })
  }
}

module.exports = { collectPropertyUrls }
