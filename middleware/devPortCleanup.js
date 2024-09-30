const { promisify, exec } = require('../src/modules/nativeModules.js')

const { devLogger } = require('../middleware/loggers.js')

const execPromise = promisify(exec)

module.exports = async function (port) {
  try {
    // clear dev port if busy
    const { stdout, stderr } = await execPromise(
      `lsof -ti:${port} | xargs kill -9`
    )

    if (stderr) {
      throw new Error(`Could not kill process on port ${port}`)
    }
    devLogger(`Successfully cleared port ${port}`, 'info')
  } catch (error) {
    if (error.message.includes('Could not kill process on port null')) {
      return devLogger(`Port unset`, 'error')
    }
    devLogger(`Error in <clearDevPort>: ${error}`, 'error')
    throw error
  }
}
