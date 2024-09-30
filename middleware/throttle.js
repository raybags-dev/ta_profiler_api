const { logger, devLogger } = require('./loggers.js')

const createThrottleHandler = () => {
  let isProcessing = false

  return async (req, res, operation) => {
    if (isProcessing) {
      logger('A similar request is already running... please wait', 'warn')
      return res.status(429).json({
        status: 'busy...',
        isDone: false,
        message:
          'Request is already being processed. Please wait for completion, terminate the ongoing process, or retry after the current operation concludes.'
      })
    }

    try {
      isProcessing = true
      await operation(req, res)
    } catch (error) {
      devLogger(`Error during operation: ${error.message}`, 'error')
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: error.message })
      }
    } finally {
      isProcessing = false
    }
  }
}
const throttleHandler = createThrottleHandler()

module.exports = { throttleHandler }
