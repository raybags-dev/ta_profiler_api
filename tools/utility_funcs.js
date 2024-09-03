const fs = require('fs').promises
const path = require('path')
const { logger } = require('../tools/logger.js')

async function loadEndpoints (clear_file = false) {
  try {
    const url_file_path = 'localData/ta_endpoints.txt'
    const profiles_file_path = 'localData/ta_collected_profiles.txt'

    const data = await fs.readFile(url_file_path, 'utf-8')

    if (!data) {
      throw new Error(`Invalid input: Urls missing - check <${url_file_path}>`)
    }

    if (clear_file) {
      await fs.writeFile(profiles_file_path, '', { flag: 'w' })
    }

    return {
      data,
      profiles_file_path
    }
  } catch (e) {
    logger(`Error in loadEndpoints: ${e}`, 'error')
    return null
  }
}

const deleteFolderWithRetry = async (folderPath, retries = 3, delay = 1000) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await fs.rm(folderPath, { recursive: true, force: true })
      logger(`Successfully deleted folder: ${folderPath}`)
      return true
    } catch (err) {
      if (err.code === 'EBUSY' && attempt < retries) {
        logger(`Retry attempt ${attempt} for deleting folder: ${folderPath}`)
        await new Promise(resolve => setTimeout(resolve, delay))
      } else {
        logger(
          `Error deleting folder on attempt ${attempt}: ${err.message}`,
          'error'
        )
        return false
      }
    }
  }
}

async function deleteChromeCustomFolder () {
  const basePath = path.resolve(__dirname, '../')
  const chromeExecutableFiles = ['chrome', 'chrome.exe', 'chromium']
  const expectedSubdirectories = [
    'Default',
    'BrowserMetrics',
    'GrShaderCache',
    'segmentation_platform',
    'ShaderCache'
  ]

  try {
    const entries = await fs.readdir(basePath, { withFileTypes: true })

    for (const entry of entries) {
      if (entry.isDirectory() && entry.name.startsWith('customProfile')) {
        const folderPath = path.join(basePath, entry.name)

        // Check if the folder exists
        if (await fs.stat(folderPath)) {
          const subdirEntries = await fs.readdir(folderPath)

          // valid browser executable check
          const containsChromeExecutable = chromeExecutableFiles.some(exec =>
            subdirEntries.includes(exec)
          )

          const hasRequiredSubdirs = expectedSubdirectories.some(subdir =>
            subdirEntries.includes(subdir)
          )

          if (containsChromeExecutable || hasRequiredSubdirs) {
            const success = await deleteFolderWithRetry(folderPath)
            if (success) {
              logger(
                `Browser instance in '${folderPath}' detached and deleted successfully.`
              )
              return true
            } else {
              logger(
                `Failed to delete folder '${folderPath}' after retries.`,
                'error'
              )
              return false
            }
          }
        }
      }
    }

    logger('No browser instance found.', 'info')
    return false
  } catch (error) {
    logger(`Error in <deleteChromeCustomFolder>: ${error.message}`, 'error')
    return false
  }
}

async function takeScreenshot (page, folderPath, fileNamePrefix) {
  try {
    try {
      await fs.access(folderPath)
    } catch {
      await fs.mkdir(folderPath, { recursive: true })
    }

    const screenshotPath = path.join(folderPath, `${fileNamePrefix}.png`)

    await page.screenshot({ path: screenshotPath, fullPage: true })
    console.log(`Screenshot taken: ${screenshotPath}.`)
    return true
  } catch (error) {
    console.warn('Screenshot could not be taken:', error)
    return false
  }
}

async function handleScreenshots (page, type) {
  try {
    const screenshotsFolder = path.join(__dirname, '..', 'screenshots')

    if (type === 'blocked') {
      return await takeScreenshot(page, screenshotsFolder, `${type}_screenshot`)
    }
    if (type === 'captcha') {
      const captchaFound = await page.waitForFunction(
        () => document.querySelector('#ddv1-captcha-container') !== null,
        { timeout: 1000 }
      )
      if (captchaFound) {
        return await takeScreenshot(
          page,
          screenshotsFolder,
          `${type}_screenshot`
        )
      }
    }

    console.error(`Unsupported type provided: ${type}`)
    return false
  } catch (error) {
    if (error.name === 'TimeoutError') {
      console.log('Captcha container not found within the timeout.')
    } else {
      console.error(`An error occurred in <handleScreenshots>: ${error}`)
    }
    return false
  }
}

module.exports = {
  loadEndpoints,
  deleteChromeCustomFolder,
  handleScreenshots
}
