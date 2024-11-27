const clearDevPort = require('../middleware/devPortCleanup.js')

const { toolRegistry } = require('../tools/toolRegistry.js')
const {
  checkAuthExists,
  checkDotEnvExist,
  ensureFilesExist,
  confirmFolderPermissions
} = toolRegistry

const { devLogger } = require('../middleware/loggers.js')

const { createPuppeteerProfileFolder } = require('../src/proxy/proxy.js')
const { loadConfigs } = require('../configurations/ochestrator.js')
const { handleExceptions } = require('../middleware/errors.js')
const router = require('../src/routes/allRoutes.js')
const envLoader = require('../middleware/envLoader.js')

const loadedEnvs = envLoader('*', 'default_value')
const { NODE_ENV, USER } = loadedEnvs

async function starterLogger (port) {
  try {
    const configs = await handleExceptions(loadConfigs)()

    const headless_custom_profile = configs?.headless_custom_profile
    const memoryUsage = process.memoryUsage()
    const currentMemory =
      Math.round((memoryUsage.heapUsed / 1024 / 1024) * 100) / 100
    const currentTime = new Date().toISOString()
    const environment = NODE_ENV || 'development'
    const currentUser = USER || 'guest_user'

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

    starterMessages.forEach((message, index) =>
      setTimeout(devLogger, index * 60, message, 'info')
    )
  } catch (e) {
    let msg = e.message
    if (msg.includes('Cannot read properties of null')) {
      throw new Error('Invalid configuration build....')
    }

    devLogger(`Error occurred in starterLogger function: ${e}`, 'error')
  }
}
async function startServer (app, port, attempt = 1) {
  devLogger(
    `\n> ${
      (attempt <= 1 && 'Starting server...') || 'Restarting server...'
    } \n> Port: ${port} \n> Attempt: ${attempt}`,
    'info'
  )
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

      if (attempt < 5) {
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
    const PORT = process.env.POT || '5002'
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
    await checkDotEnvExist()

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
    if (msg.includes('Cannot read properties of null (reading')) {
      throw new Error(`Error:' Invalid configuration build. See configuration template       
      {
          "headless_custom_profile": "customProfile", // mandatory
          "headless_mode": true, // mandatory
          "save_to_fs": false, // mandatory - all three storage options cannot be false
          "save_to_db": false, // mandatory - all three storage options cannot be false
          "save_to_cloud": false, // mandatory - all three storage options cannot be false
          "use_proxy": false, // mandatory
          "stop_crawling_in": 50000 // mandatory
          "profile_count_depth": "null", // mandatory
          "regional_property_total_count": "null", // mandatory
          "_search_text": "" // deprecated
      }`)
    }
  }
}
