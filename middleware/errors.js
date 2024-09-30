const { logger } = require('./loggers.js')

function asyncMiddleware (handler) {
  if (typeof handler !== 'function') {
    throw new Error('asyncMiddleware: handler must be a function')
  }

  return async (req, res, next) => {
    try {
      await handler(req, res)
    } catch (ex) {
      const statusCode = ex.statusCode || 500
      res
        .status(statusCode)
        .json({ status: 'async-error', message: ex.message })
      console.warn('Error message:', ex)

      if (next && typeof next === 'function' && ex.name === 'CastError') {
        return next({ error: 'Invalid document ID format', message: ex })
      }
    }
  }
}

function handleExceptions (func) {
  return async function (...args) {
    try {
      return await func(...args)
    } catch (e) {
      logger(`Exception in ${func.name} - ${e}`, 'error')
      return null
    }
  }
}

module.exports = { asyncMiddleware, handleExceptions }
