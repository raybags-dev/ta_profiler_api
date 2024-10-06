const { clearDevPort } = require('../middleware/devPortCleanup.js')

const { toolRegistry } = require('../tools/toolRegistry.js')
const {
  devLogger,
  checkAuthExists,
  ensureFilesExist,
  confirmFolderPermissions
} = toolRegistry

const { createPuppeteerProfileFolder } = require('../src/proxy/proxy.js')
const { loadConfigs } = require('../configurations/ochestrator.js')
const { handleExceptions } = require('../middleware/errors.js')
const router = require('../src/routes/all-routes.js')

async function starterLogger (port) {
  try {
    const configs = await handleExceptions(loadConfigs)()

    const headless_custom_profile = configs?.headless_custom_profile
    const memoryUsage = process.memoryUsage()
    const currentMemory =
      Math.round((memoryUsage.heapUsed / 1024 / 1024) * 100) / 100
    const currentTime = new Date().toISOString()
    const environment = process.env.NODE_ENV || 'development'
    const currentUser = process.env.USER || 'guest_user'

    if (!headless_custom_profile || headless_custom_profile == undefined) {
      throw new Error('Custom puppeteer profile folder required!')
    }

    const starterMessages = [
      `memory_usage: ${currentMemory} MB`,
      `curren_time: ${currentTime}`,
      `environment: ${environment}`,
      `current_user: ${currentUser}`,
      `is_custom_profile: ${headless_custom_profile ? true : false}`,
      `custom_profile_name: ${headless_custom_profile}`,
      `server_running_on_port: ${port}`
    ]

    starterMessages.forEach(message => devLogger(message, 'info'))
  } catch (e) {
    let msg = e.message
    if (msg.includes('Cannot read properties of null')) {
      throw new Error('Invalid configuration build....')
    }

    devLogger(`Error occurred in starterLogger function: ${e}`, 'error')
  }
}

const startServer = async (app, port, attempt = 1) => {
  try {
    await new Promise((resolve, reject) => {
      const server = app.listen(port, async () => {
        await starterLogger(port)
        resolve()
      })
      server.on('error', reject)
    })
  } catch (err) {
    if (err.code === 'EADDRINUSE') {
      devLogger(
        `Port ${port} is already in use. Attempting to resolve...`,
        'warn'
      )
      try {
        await clearDevPort(port)
      } catch (cleanupErr) {
        devLogger(
          `Error checking or killing port ${port}: ${cleanupErr.message}`,
          'error'
        )
        throw cleanupErr
      }

      if (attempt < 3) {
        devLogger(`Retrying to start server on port ${port}...`, 'info')
        await startServer(app, port, attempt + 1)
      } else {
        devLogger(`Failed to start server after ${attempt} attempts.`, 'error')
        process.exit(1)
      }
    } else {
      devLogger(`Server error: ${err}`, 'error')
      process.exit(1)
    }
  }
}

module.exports = async function (app) {
  try {
    // Load configs
    const configs = await handleExceptions(loadConfigs)()
    const dev_port = configs?.dev_port
    const PORT = process.env.PORT || (dev_port && dev_port)

    app.use('/saleforce/api/v1/*', function (req, res, next) {
      let newUrl = req.url.replace(
        '/saleforce/api/v1/',
        `http://${PORT}/saleforce/api/v1/`
      )
      req.url = newUrl
      next()
    })

    await createPuppeteerProfileFolder()
    await ensureFilesExist()
    await confirmFolderPermissions()
    await checkAuthExists()

    app.use(router)

    // Start server with retry logic
    await startServer(app, PORT)

    // Handle cleanup on process termination
    const cleanUpAndExit = () => {
      devLogger('Cleaning up and exiting...', 'info')
      process.exit(0)
    }

    process.on('SIGINT', cleanUpAndExit)
    process.on('SIGTERM', cleanUpAndExit)
    process.on('exit', () => {
      devLogger('Process exit: performing cleanup...', 'info')
    })
  } catch (error) {
    let msg = error.message
    const errorMessage = [
      'Cannot read properties of null',
      'undefined',
      'of null (reading'
    ]
    const isError = errorMessage.some(err => msg.includes(err))
    if (msg.includes(isError)) {
      throw new Error(`Invalid configuration build. See configuration template       
      {
          "dev_port": 5002,
          "headless_custom_profile": "customProfile", // mandatory
          "headless_mode": true, // mandatory
          "save_to_fs": false, // mandatory - all three storage options cannot be false
          "save_to_db": false, // mandatory - all three storage options cannot be false
          "save_to_cloud": false, // mandatory - all three storage options cannot be false
          "use_proxy": false, // mandatory
          "profile_count_depth": "null", // mandatory
          "regional_property_total_count": "null", // mandatory
          "_search_text": ""
      }`)
    }
  }
}
