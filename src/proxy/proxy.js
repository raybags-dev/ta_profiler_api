const puppeteer = require('puppeteer-extra')
const fs = require('fs/promises')
const path = require('path')
const os = require('os')

const stealthPlugin = require('puppeteer-extra-plugin-stealth')
const { existsSync } = require('fs')
const { logger } = require('../../tools/logger.js')
const { handleExceptions } = require('../../middleware/errors.js')
const { loadConfigs } = require('../../configurations/ochestrator.js')
const { devLogger } = require('../../tools/devLogger.js')

require('dotenv').config()
const { PROXY_ENDPOINT, NODE_ENV } = process.env

puppeteer.use(
  stealthPlugin({
    showConsole: true,
    blockAds: false,
    skipFrameBusting: true
  })
)

const isProduction = NODE_ENV === 'production'
const executablePath =
  process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/chromium-browser'

let browserInstance = null
let stopSignal = false

async function setupBrowserWithProxy (
  useProxy = false,
  isNewBrowserNeeded = false
) {
  // load configs
  let configs = await handleExceptions(loadConfigs)()
  let headless_mode = configs.headless_mode
  let customFolderName = configs.headless_custom_profile

  let options = {
    headless: headless_mode && headless_mode,
    userDataDir: '',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage'
    ]
  }

  if (isProduction) {
    options.executablePath = executablePath
    console.log('Using Chromium at:', options.executablePath)
  }

  try {
    const { state, foldername } = await createPuppeteerProfileFolder()

    if (!state) {
      throw new Error(
        'Failed to create custom folder!\nProfile directory does not exist.'
      )
    }
    options.userDataDir = foldername

    if (useProxy) {
      if (!PROXY_ENDPOINT || PROXY_ENDPOINT === undefined) {
        throw new Error(
          'proxy endpoint unresolved. Make sure the proxy server endpoint is availabe!'
        )
      }
      options.proxy = PROXY_ENDPOINT
    }

    if (isNewBrowserNeeded || !browserInstance) {
      isNewBrowserNeeded = false
      const browser = await puppeteer.launch(options)
      browserInstance = browser
      return browser
    }
    return undefined
  } catch (error) {
    let isBrowserReady = await handleSingletonLock(customFolderName)
    if (!isBrowserReady) logger('browser ready')
    logger(`Setting up browser with proxy: ${error.message}`, 'error')

    // cleanup incase of a singleton error
    let isSingleton = error.message?.includes(
      'Failed to launch the browser process'
    )
    if (isSingleton) {
      let logMsg = `Singleton: Browser integrity compromised - sanitizing  in progress...`

      devLogger(logMsg, 'warn')
      logger(error.message, 'error')

      return await createPuppeteerProfileFolder()
    }

    if (!useProxy) {
      logger(`Falling back to local browser instance...`, 'warning')
      options.userDataDir = customFolderName
      return puppeteer.launch(options)
    } else {
      return null
    }
  }
}

async function createPuppeteerProfileFolder () {
  let browser
  try {
    // load configs
    let configs = await handleExceptions(loadConfigs)()
    let headless_mode = configs.headless_mode
    let tracked_folder = configs.headless_custom_profile

    const customFolderName = tracked_folder
    // purppeter cleanup
    await puppeteerCleanup(customFolderName)

    if (existsSync(customFolderName)) {
      await handleSingletonLock(customFolderName)
      return { state: true, foldername: customFolderName }
    }

    await fs.mkdir(customFolderName, { recursive: true, mode: 0o755 })

    const subdirectories = [
      'Default',
      'Default/NetworkCache',
      'Default/Cookies',
      'Default/Local Storage'
    ]

    for (const subdir of subdirectories) {
      const subdirectoryPath = path.join(customFolderName, subdir)
      await fs.mkdir(subdirectoryPath, { recursive: true })

      if (subdir === 'Default') {
        const preferencesContent =
          '{ "intl": { "accept_languages": "en-US,en" } }'
        const preferencesFilePath = path.join(subdirectoryPath, 'Preferences')
        await fs.writeFile(preferencesFilePath, preferencesContent)
      } else if (subdir === 'Default/Cookies') {
        const cookiesFilePath = path.join(subdirectoryPath, 'Cookies')
        await fs.writeFile(cookiesFilePath, '')
      }
    }

    await fs.chmod(customFolderName, 0o755)

    browser = await puppeteer.launch({
      headless: headless_mode && headless_mode,
      userDataDir: path.resolve(customFolderName),
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    })

    const { status, test_page_title } = await testBrowserIntegrity(browser)
    if (status) {
      return { state: true, foldername: customFolderName, test_page_title }
    }

    return { state: false, foldername: null, test_page_title: null }
  } catch (error) {
    if (error.message.includes('Cannot read properties of null')) {
      throw new Error(`Loading configurations failed`)
    }

    devLogger(`Error Creating Headless browser client: ${error}`, 'error')
    if (browser) {
      await browser.close()
    }
    return { state: false, foldername: null, test_page_title: null }
  }
}

async function puppeteerCleanup (newFolderName) {
  const basePath = path.resolve(__dirname, '../../')
  const folderContents = ['Default', 'GraphiteDawnCache']

  try {
    const entries = await fs.readdir(basePath, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name !== newFolderName) {
        const folderPath = path.join(basePath, entry.name)
        const files = await fs.readdir(folderPath)

        const containsRequiredFiles = folderContents.some(content =>
          files.includes(content)
        )

        if (containsRequiredFiles) {
          await fs.rm(folderPath, { recursive: true, force: true })
          devLogger(`Cleaning up headless browser profile...`, 'info')
          return
        }
      }
    }
  } catch (error) {
    devLogger(`Error during cleanup: ${error.message}`, 'error')
  }
}

async function handleSingletonLock (customFolder) {
  const singletonLockPath = path.join(customFolder, 'SingletonLock')

  try {
    await fs.access(singletonLockPath)
    logger('Profile lock file exists. Attempting to delete...')
    await fs.unlink(singletonLockPath)
    logger('Lock file removed.', 'info')
    return true
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false
    } else {
      devLogger(`Failed to delete lock file: ${error.message}`, 'error')
      return console.warn(`Failed to delete lock file: ${error.message}`)
    }
  }
}

async function testBrowserIntegrity (browser) {
  try {
    devLogger('\n> Testing browser integrity...', 'info')

    const page = await browser.newPage()
    await page.setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
    )
    devLogger('Visiting https://example.com', 'info')
    await page.setViewport({ width: 1366, height: 768 })
    await page.goto('https://example.com')

    await new Promise(resolve => setTimeout(resolve, 1000))

    const pageTitle = await page.title()
    devLogger(`Page title: ${pageTitle}`, 'info')

    await browser.close()
    devLogger('Browser integrity established!', 'info')
    return { status: true, test_page_title: pageTitle }
  } catch (e) {
    devLogger(`Error during browser integrity test: ${e.message}`, 'error')
    await browser.close()
    return { status: false, test_page_title: null }
  }
}

async function stopBrowser () {
  stopSignal = true
  if (browserInstance) {
    try {
      const pages = await browserInstance.pages()
      for (const page of pages) {
        await page.close()
      }

      await browserInstance.close()
      browserInstance = null
      return true
    } catch (error) {
      devLogger(`Error stopping the browser: ${error}`, 'error')
      return false
    }
  } else {
    return false
  }
}

function shouldStop () {
  return stopSignal
}

function clearStopSignal () {
  stopSignal = false
}

module.exports = {
  handleSingletonLock,
  createPuppeteerProfileFolder,
  setupBrowserWithProxy,
  testBrowserIntegrity,
  stopBrowser,
  shouldStop,
  clearStopSignal
}
