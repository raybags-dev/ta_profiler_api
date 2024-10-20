const {
  puppeteerExtra,
  fsPromises,
  path
} = require('../modules/nativeModules.js')

const { toolRegistry } = require('../../tools/toolRegistry.js')
const { pageNavigator } = toolRegistry

const { logger, devLogger } = require('../../middleware/loggers.js')

const StealthPlugin = require('puppeteer-extra-plugin-stealth')

const { existsSync } = require('fs')
const { handleExceptions } = require('../../middleware/errors.js')
const { loadConfigs } = require('../../configurations/ochestrator.js')

require('dotenv').config()
const { NODE_ENV, PROXY_ENDPOINT, PUPPETEER_EXECUTABLE_PATH } = process.env

const stealthOptions = {
  showConsole: true,
  blockAds: false,
  skipFrameBusting: true
}

const stealthPlugin = StealthPlugin(stealthOptions)

puppeteerExtra.use(stealthPlugin)

let browserInstance = null
let stopSignal = false
const isProduction = NODE_ENV === 'production'
const browser_agrs = ['--no-sandbox', '--disable-setuid-sandbox']
const view_port_metrics = { width: 1600, height: 900 }

async function setupBrowserWithProxy (
  useProxy = false,
  isNewBrowserNeeded = false
) {
  // Load configs
  let configs = await handleExceptions(loadConfigs)()
  let headless_mode = configs.headless_mode
  let customFolderName = configs.headless_custom_profile

  let options = {
    headless: headless_mode,
    executablePath: isProduction
      ? PUPPETEER_EXECUTABLE_PATH
      : puppeteerExtra.executablePath(),
    userDataDir: null,

    args: browser_agrs,
    defaultViewport: view_port_metrics
  }

  try {
    const { state, foldername } = await createPuppeteerProfileFolder()

    if (!state) {
      throw new Error(
        'Failed to create custom folder!\nProfile directory does not exist.'
      )
    }

    options.userDataDir = foldername

    const isLockCleared = await handleSingletonLock(foldername)
    if (!isLockCleared) {
      throw new Error('Failed to clear SingletonLock file.')
    }

    if (useProxy) {
      if (!PROXY_ENDPOINT || PROXY_ENDPOINT === undefined) {
        throw new Error(
          'proxy endpoint unresolved. Make sure the proxy server endpoint is available!'
        )
      }
    }

    if (isNewBrowserNeeded || !browserInstance) {
      isNewBrowserNeeded = false
      let browser = await puppeteerExtra.launch(options)
      browserInstance = browser
      return browser
    }

    return undefined
  } catch (error) {
    if (error.message.includes('Target closed')) {
      devLogger(
        `STOP signal received but Navigating frame was detached incorrectly.`,
        'warn'
      )
    }

    logger(`Setting up browser with proxy: ${error.message}`, 'error')

    let isSingletonError = error.message?.includes(
      'Failed to launch the browser process'
    )

    if (isSingletonError && isProduction) {
      devLogger(
        'Singleton: Browser integrity compromised - sanitizing in progress...',
        'warn'
      )
      logger(error.message, 'error')

      const tempProfile = `/app/puppeteer_profiles/temp_profile_${Date.now()}`
      await handleSingletonLock(tempProfile)

      options.userDataDir = tempProfile
      try {
        const browser = await puppeteerExtra.launch(options)
        return browser
      } catch (retryError) {
        logger(`Retry failed: ${retryError.message}`, 'error')
        return null
      }
    }

    if (isSingletonError) {
      let logMsg = `Singleton: Browser integrity compromised - sanitizing in progress...`

      devLogger(logMsg, 'warn')
      logger(error.message, 'error')

      await handleSingletonLock(customFolderName)
      return await createPuppeteerProfileFolder()
    }

    if (!useProxy) {
      logger(`Falling back to local browser instance...`, 'warning')
      options.userDataDir = customFolderName
      const browser = await puppeteerExtra.launch(options)
      return browser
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

    await fsPromises.mkdir(customFolderName, { recursive: true, mode: 0o755 })

    const subdirectories = [
      'Default',
      'Default/NetworkCache',
      'Default/Cookies',
      'Default/Local Storage'
    ]

    for (const subdir of subdirectories) {
      const subdirectoryPath = path.join(customFolderName, subdir)
      await fsPromises.mkdir(subdirectoryPath, { recursive: true })

      if (subdir === 'Default') {
        const preferencesContent =
          '{ "intl": { "accept_languages": "en-US,en" } }'
        const preferencesFilePath = path.join(subdirectoryPath, 'Preferences')
        await fsPromises.writeFile(preferencesFilePath, preferencesContent)
      } else if (subdir === 'Default/Cookies') {
        const cookiesFilePath = path.join(subdirectoryPath, 'Cookies')
        await fsPromises.writeFile(cookiesFilePath, '')
      }
    }

    await fsPromises.chmod(customFolderName, 0o755)

    const options = {
      headless: headless_mode && headless_mode,
      userDataDir: path.resolve(customFolderName),
      args: browser_agrs,
      defaultViewport: view_port_metrics
    }

    browser = await puppeteerExtra.launch(options)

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
    const entries = await fsPromises.readdir(basePath, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name !== newFolderName) {
        const folderPath = path.join(basePath, entry.name)
        const files = await fsPromises.readdir(folderPath)

        const containsRequiredFiles = folderContents.some(content =>
          files.includes(content)
        )

        if (containsRequiredFiles) {
          await fsPromises.rm(folderPath, { recursive: true, force: true })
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
  const retryLimit = 3
  let attempts = 0

  while (attempts < retryLimit) {
    try {
      await fsPromises.access(singletonLockPath)
      logger('Profile lock file exists. Attempting to delete...')

      await fsPromises.chmod(singletonLockPath, 0o666)

      await fsPromises.unlink(singletonLockPath)
      logger('Lock file removed successfully.', 'info')
      return true
    } catch (error) {
      attempts++
      if (error.code === 'ENOENT') {
        return true
      } else {
        logger(
          `Failed to delete lock file: ${error.message}. Attempt ${attempts} of ${retryLimit}.`,
          'error'
        )
        if (attempts >= retryLimit) {
          devLogger(
            `Failed to delete lock file after ${retryLimit} attempts. Aborting...`,
            'error'
          )
          return false
        }
        await new Promise(res => setTimeout(res, 1000))
      }
    }
  }
}
async function testBrowserIntegrity (browser) {
  try {
    devLogger(`Testing browser integrity....`, 'info')
    devLogger(`Visiting https://example.com ....`, 'info')

    const page = await browser.newPage()
    const url = 'https://example.com'
    await pageNavigator(page, url)

    const pageTitle = await page.title()
    const infoString = await page.evaluate(() => {
      const anchor = Array.from(document.querySelectorAll('a')).find(a =>
        a.textContent.includes('More information...')
      )

      return anchor
        ? `For more info visit: ${anchor.getAttribute('href')}`
        : 'Information not found'
    })
    const paragraph = await page.evaluate(() => {
      const bodyText = document.querySelectorAll('p')
      return Array.from(bodyText).map(p => p.textContent)
    })

    devLogger(`Page title: ${pageTitle}`, 'info')
    devLogger(`Page body: ${paragraph}`, 'info')
    devLogger(`${infoString}`, 'info')

    await browser.close()
    devLogger('Browser integrity established!', 'info')
    return {
      status: true,
      test_page_title: pageTitle,
      page_body: paragraph,
      more_info: infoString
    }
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
      let err_range = [
        'Protocol error',
        'Most likely the page has been closed',
        'Protocol error: Connection closed. Most likely the page has been closed'
      ]
      if (err_range.some(message => error.message.includes(message))) {
        devLogger(`Processed stopped`, 'warn')
        return false
      }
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
