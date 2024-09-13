const {
  fsPromises,
  constants,
  fsSync,
  uuidv4,
  crypto,
  path,
  URL
} = require('../src/modules/nativeModules.js')

const { credentialsPlaceholder } = require('../middleware/placeholders.js')
const { getWinstonConfig, formatLogMessage } = require('./sub_conigs.js')
const db = require('../src/storage/clients/dbConnector.js')

require('dotenv').config()
let encryptionKey = process.env?.AUTH_ENCRYPTION_KEY

/**
 * Navigates to a given URL and returns the page response.
 * @param {puppeteer.Page} page - The Puppeteer page object.
 * @param {string} url - The URL to navigate to.
 * @returns {Promise<puppeteer.Response>} - The response object from the page navigation.
 */

const toolRegistry = {
  replaceUnderscoreInKeys: function (obj) {
    if (typeof obj === 'object' && obj !== null) {
      if (Array.isArray(obj)) {
        return obj.map(function (item) {
          return this.replaceUnderscoreInKeys(item)
        })
      } else {
        return Object.fromEntries(
          Object.entries(obj).map(function (_a) {
            let key = _a[0],
              value = _a[1]
            return [
              key.replace(/_{2,}/g, '_'),
              this.replaceUnderscoreInKeys(value)
            ]
          })
        )
      }
    } else {
      return obj
    }
  },
  logger: async function (message, level = 'info') {
    const winston = getWinstonConfig()

    try {
      const logMessage = await formatLogMessage(message, level)

      switch (level.toLowerCase()) {
        case 'info':
          winston.info(logMessage)
          break
        case 'warn':
          winston.warn(logMessage)
          break
        case 'error':
          winston.error(logMessage)
          break
        default:
          winston.info(logMessage)
      }
    } catch (error) {
      console.error('Error loading chalk:', error)
      console.log(message)
      winston.info(message)
    }
  },
  devLogger: function (message, logLevel = 'info') {
    const timestamp = new Date().toISOString()
    const formattedMessage = `[${timestamp}] ${message}`

    switch (logLevel.toLowerCase()) {
      case 'info':
        console.log(`${formattedMessage}`)
        break
      case 'warn':
        console.warn(`${formattedMessage}`)
        break
      case 'error':
        console.error(`${formattedMessage}`)
        break
      case 'table':
        if (
          Array.isArray(message) &&
          message.length > 0 &&
          typeof message[0] === 'object'
        ) {
          console.table(message)
        } else {
          console.log(`${formattedMessage}`)
        }
        break
      default:
        console.warn(`> Unknown log level: ${logLevel}`)
        throw new Error('Invalid log level in <devLogger>')
    }
  },
  processObjectsInFile: function (inputFilePath, outputFilePath) {
    try {
      let fileContent = fsSync.readFileSync(inputFilePath, 'utf8')
      let arrayObjects = JSON.parse(fileContent)
      let cleanedArrayObjects =
        toolRegistry.replaceUnderscoreInKeys(arrayObjects)

      fsSync.writeFileSync(
        outputFilePath,
        JSON.stringify(cleanedArrayObjects, null, 2)
      )
    } catch (error) {
      toolRegistry.devLogger(
        `Error reading or processing the file: ${error.message}`,
        'error'
      )
    }
  },
  filterCorruptedAndLogObjects: function (data) {
    const filteredData = data.filter(function (obj) {
      let invalidCity = obj.City?.includes('"}')
      let invalidCit2 = obj.City?.includes('\\"parents\\":[{\\"')
      let invalidPostalCode = obj.Postal_Code?.includes(
        '"parents":[{"locationId'
      )
      let invalidPostalCode2 = obj.Postal_Code?.includes('placeType')
      let InvalidCity = obj.Street?.includes('\\"}')

      if (
        invalidCity ||
        invalidPostalCode ||
        invalidCit2 ||
        InvalidCity ||
        invalidPostalCode2
      ) {
        try {
          let urlLogFile = fsSync.createWriteStream('logs/urls.log', {
            flags: 'a'
          })
          urlLogFile.write(obj.URL + ',\n')
          toolRegistry.devLogger(obj.URL, 'info')
          urlLogFile.end()
        } catch (error) {
          toolRegistry.devLogger(`Error logging URL: ${error.message}`, 'error')
        }
        return false
      }
      toolRegistry.devLogger('Normal data object: ', 'info')
      return true
    })

    return filteredData
  },
  deleCustomFolder: async function (folderPath) {
    try {
      if (fsSync.existsSync(folderPath)) {
        const files = await fsPromises.readdir(folderPath)
        for (const file of files) {
          const curPath = path.join(folderPath, file)
          const stats = await fsPromises.lstat(curPath)
          if (stats.isDirectory()) {
            await this.deleCustomFolder(curPath)
          } else {
            await fsPromises.unlink(curPath)
          }
        }
        await fsPromises.rmdir(folderPath)
        toolRegistry.devLogger(
          `Folder ${folderPath} deleted successfully.`,
          'info'
        )
      }
    } catch (error) {
      toolRegistry.devLogger(`Error deleting folder: ${error}`, 'error')
    }
  },
  loadEndpoints: async function (clear_file = false) {
    try {
      const url_file_path = 'localData/ta_endpoints.txt'
      const profiles_file_path = 'localData/ta_collected_profiles.txt'

      const data = await fsPromises.readFile(url_file_path, 'utf-8')

      if (!data) {
        throw new Error(
          `Invalid input: Urls missing - check <${url_file_path}>`
        )
      }

      if (clear_file) {
        await fsPromises.writeFile(profiles_file_path, '', { flag: 'w' })
      }

      return {
        data,
        profiles_file_path
      }
    } catch (e) {
      toolRegistry.logger(`Error in loadEndpoints: ${e}`, 'error')
      return null
    }
  },
  deleteFolderWithRetry: async function (
    folderPath,
    retries = 3,
    delay = 1000
  ) {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await fsPromises.rm(folderPath, { recursive: true, force: true })
        toolRegistry.logger(`Successfully deleted folder: ${folderPath}`)
        return true
      } catch (err) {
        if (err.code === 'EBUSY' && attempt < retries) {
          toolRegistry.logger(
            `Retry attempt ${attempt} for deleting folder: ${folderPath}`
          )
          await new Promise(resolve => setTimeout(resolve, delay))
        } else {
          toolRegistry.logger(
            `Error deleting folder on attempt ${attempt}: ${err.message}`,
            'error'
          )
          return false
        }
      }
    }
  },
  deleteChromeCustomFolder: async function () {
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
      const entries = await fsPromises.readdir(basePath, {
        withFileTypes: true
      })

      for (const entry of entries) {
        if (entry.isDirectory() && entry.name.startsWith('customProfile')) {
          const folderPath = path.join(basePath, entry.name)

          // Check if the folder exists
          if (await fsPromises.stat(folderPath)) {
            const subdirEntries = await fsPromises.readdir(folderPath)

            // valid browser executable check
            const containsChromeExecutable = chromeExecutableFiles.some(exec =>
              subdirEntries.includes(exec)
            )

            const hasRequiredSubdirs = expectedSubdirectories.some(subdir =>
              subdirEntries.includes(subdir)
            )

            if (containsChromeExecutable || hasRequiredSubdirs) {
              const success = await toolRegistry.deleteFolderWithRetry(
                folderPath
              )
              if (success) {
                toolRegistry.logger(
                  `Browser instance in '${folderPath}' detached and deleted successfully.`
                )
                return true
              } else {
                toolRegistry.logger(
                  `Failed to delete folder '${folderPath}' after retries.`,
                  'error'
                )
                return false
              }
            }
          }
        }
      }

      toolRegistry.logger('No browser instance found.', 'info')
      return false
    } catch (error) {
      toolRegistry.logger(
        `Error in <deleteChromeCustomFolder>: ${error.message}`,
        'error'
      )
      return false
    }
  },
  takeScreenshot: async function (page, folderPath, fileNamePrefix) {
    try {
      await fsPromises.mkdir(folderPath, { recursive: true })

      const screenshotPath = path.join(folderPath, `${fileNamePrefix}.jpeg`)

      const { width, height } = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight
      }))

      // Capture screenshot
      const image_configs = {
        path: screenshotPath,
        type: 'jpeg',
        quality: 50,
        fullPage: false
      }
      await page.screenshot(image_configs)

      console.log(`Screenshot taken: ${screenshotPath}`)
      return true
    } catch (error) {
      console.warn('Screenshot could not be taken:', error.message)
      return false
    }
  },
  handleScreenshots: async function (page, type) {
    try {
      const screenshotsFolder = path.join(__dirname, '..', 'screenshots')

      if (type === 'blocked') {
        return await toolRegistry.takeScreenshot(
          page,
          screenshotsFolder,
          `${type}_screenshot`
        )
      }
      if (type === 'captcha') {
        const captchaFound = await page.waitForFunction(
          () => document.querySelector('#ddv1-captcha-container') !== null,
          { timeout: 1000 }
        )
        if (captchaFound) {
          return await toolRegistry.takeScreenshot(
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
  },
  generateUUID: function () {
    return uuidv4()
  },
  processSecrets: async function (encryptContent) {
    const filePath = 'auth/serviceAccountKey.txt'
    try {
      const content = await fsPromises.readFile(filePath, 'utf-8')
      if (!content.trim())
        throw new Error(
          'Auth content is missing in "auth/serviceAccountKey.txt"'
        )

      // Check if content is currently encrypted
      const isEncrypted = toolRegistry.isContentEncrypted(content)

      if (encryptContent && !isEncrypted) {
        const encryptedContent = toolRegistry.encrypt(encryptionKey, content)
        await fsPromises.writeFile(filePath, encryptedContent)
        toolRegistry.devLogger(
          `Processing authorization... ${filePath}`,
          'info'
        )
      } else if (!encryptContent && isEncrypted) {
        const decryptedContent = toolRegistry.decrypt(encryptionKey, content)
        await fsPromises.writeFile(filePath, decryptedContent)
        filePath(`Processing authorization... ${filePath}`, 'info')
      } else {
        toolRegistry.devLogger(
          `Auth state intact: ${encryptContent ? 'encrypted' : 'decrypted'}`,
          'info'
        )
      }
    } catch (error) {
      toolRegistry.devLogger(`Error processing file: ${error}`, 'error')
    }
  },
  isContentEncrypted: function (content) {
    return /^[0-9A-Fa-f]{32}/.test(content)
  },

  encrypt: function (key, text) {
    const iv = crypto.randomBytes(16)
    const cipher = crypto.createCipheriv(
      'aes-256-cbc',
      Buffer.from(key, 'hex'),
      iv
    )
    let encrypted = cipher.update(text, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    const encryptedContent = iv.toString('hex') + encrypted
    return encryptedContent
  },
  decrypt: function (key, text) {
    const iv = Buffer.from(text.slice(0, 32), 'hex')
    // Extract the encrypted text
    const encryptedText = text.slice(32)
    const decipher = crypto.createDecipheriv(
      'aes-256-cbc',
      Buffer.from(key, 'hex'),
      iv
    )
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8')
    decrypted += decipher.final('utf8')
    return decrypted
  },

  checkAuthExists: async function () {
    const filePath = 'auth/serviceAccountKey.txt'

    try {
      await fsPromises.access(filePath)
      const fileContent = await fsPromises.readFile(filePath, 'utf8')
      if (!fileContent.trim()) {
        toolRegistry.logger('Cloud storage credentials missing.', 'warn')
      }
    } catch (err) {
      if (err.code === 'ENOENT') {
        let msg = `>>> Auth credentials missing. Resolving file path...`
        toolRegistry.logger(msg, 'warn')
        const isAuth = await toolRegistry.createAuthFolder(
          'auth/serviceAccountKey.txt'
        )

        if (isAuth) return toolRegistry.logger('Auth file created.', 'info')
        else toolRegistry.logger('Failed to create auth folder/file.')
      } else {
        throw err
      }
    }
  },
  createAuthFolder: async function (filePath) {
    try {
      const currentModuleDir = path.dirname(__filename)
      const projectRoot = await toolRegistry.findProjectRoot(currentModuleDir)

      const absolutePath = path.resolve(projectRoot, filePath)
      const fileName = path.basename(absolutePath)
      const parentDir = path.dirname(absolutePath)

      // get placeholder creds
      const testCreds = credentialsPlaceholder()
      await fsPromises.mkdir(parentDir, { recursive: true })
      await fsPromises.writeFile(absolutePath, testCreds, 'utf-8')
      toolRegistry.logger(
        `File '${fileName}' created. Replace contents of this file with valid GCS auth object`,
        'info'
      )
      return true
    } catch (error) {
      toolRegistry.devLogger(
        `Error creating file '${filePath}': ${error.message}`,
        'error'
      )
      return false
    }
  },
  findProjectRoot: async function (currentDir) {
    const knownFile = 'package.json'

    while (true) {
      try {
        await fsPromises.access(
          path.join(currentDir, knownFile),
          fsPromises.constants.F_OK
        )
        return currentDir
      } catch (error) {
        const parentDir = path.dirname(currentDir)
        if (parentDir === currentDir) {
          throw new Error(`Could not find project root.`)
        }
        currentDir = parentDir
      }
    }
  },
  ensureFilesExist: async function () {
    // folders to esnure exist
    const foldersToEnsure = ['screenshots']
    // files to esnure exist
    const filesToEnsure = [
      'localData/ta_collected_profiles.txt',
      'localData/ta_regionalEndpoint.txt',
      'localData/ta_endpoints.txt',
      'logs/invalidObjectData.log',
      'logs/invalidUrls.log',
      'logs/urls.log',
      'logs/error.log',
      'logs/info.log',
      'logs/warn.log',
      'logs/logfile.log'
    ]

    const currentModuleUrl = require.resolve('path')
    const currentModuleDir = path.dirname(currentModuleUrl)
    const projectRoot = await toolRegistry.findProjectRoot(currentModuleDir)

    try {
      await toolRegistry.removeCustomPuppeteerProfile()

      for (const folderPath of foldersToEnsure) {
        const absolutePath = path.resolve(projectRoot, folderPath)
        try {
          await fsPromises.mkdir(absolutePath, { recursive: true })
        } catch (error) {
          toolRegistry.devLogger(
            `Error creating folder '${absolutePath}': ${error.message}`,
            'error'
          )
        }
      }

      // Ensure files are created within those folders
      for (const filePath of filesToEnsure) {
        const absolutePath = path.resolve(projectRoot, filePath)

        const fileName = path.basename(absolutePath)

        try {
          // Check if the file already exists
          await fsPromises.access(absolutePath)
        } catch (error) {
          // Create the file if it does not exist
          const parentDir = path.dirname(absolutePath)
          try {
            await fsPromises.mkdir(parentDir, { recursive: true })
            await fsPromises.writeFile(absolutePath, '', 'utf-8')
            toolRegistry.devLogger(`File '${fileName}' created.`, 'info')
          } catch (err) {
            toolRegistry.devLogger(
              `Error creating file '${fileName}': ${err.message}`,
              'error'
            )
          }
        }
      }
    } catch (error) {
      toolRegistry.devLogger(
        `Error during file and folder setup: ${error.message}`,
        'error'
      )
    }
  },
  updateFolderPermissions: async function (folderPath) {
    try {
      await fsPromises.chmod(
        folderPath,
        constants.S_IRWXU |
          constants.S_IRGRP |
          constants.S_IXGRP |
          constants.S_IROTH
      )
      return true
    } catch (error) {
      toolRegistry.devLogger(
        `Error updating folder permissions: ${error.message}`,
        'error'
      )
      return false
    }
  },
  removeCustomPuppeteerProfile: async function () {
    const folderPath = path.join(process.cwd(), 'custom_puppeteer_profile')
    try {
      const stat = await fsPromises.stat(folderPath)
      if (stat.isDirectory()) {
        await fsPromises.rm(folderPath, { recursive: true, force: true })
        return true
      } else {
        return false
      }
    } catch (error) {
      if (error.code === 'ENOENT') {
        return false
      } else {
        toolRegistry.devLogger(
          'Error occured in <removeCustomPuppeteerProfile>',
          'warn'
        )
      }
    }
  },
  confirmFolderPermissions: async function () {
    const folders = ['customProfile', 'localData', 'logs', 'screenshots']

    const currentModuleUrl = require.resolve('path')
    const currentModuleDir = path.dirname(currentModuleUrl)
    const projectRoot = await toolRegistry.findProjectRoot(currentModuleDir)

    for (const folder of folders) {
      const folderPath = path.join(projectRoot, folder)

      try {
        await fsPromises.chmod(
          folderPath,
          constants.S_IRWXU |
            constants.S_IRGRP |
            constants.S_IXGRP |
            constants.S_IROTH
        )
      } catch (error) {
        console.error(
          `Failed to set permissions for '${folderPath}': ${error.message}`
        )
        return false
      }
    }
  },
  testDatabase: async function () {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        try {
          // Check column count in the main table
          db.all('PRAGMA table_info(main_table);', [], (err, columns) => {
            if (err) {
              toolRegistry.devLogger(
                `db_integrity: false, ${err.message}`,
                'error'
              )
              reject(err)
            } else {
              toolRegistry.devLogger(`db_integrity: true`, 'info')
              const expectedColumnCount = 50
              if (columns.length !== expectedColumnCount) {
                const errorMessage = `Expected ${expectedColumnCount} columns but found ${columns.length}`
                toolRegistry.devLogger(errorMessage, 'error')
                reject(new Error(errorMessage))
                return
              }
              const column_count = columns.length
              db.get(
                'SELECT COUNT(*) AS rowCount FROM main_table;',
                [],
                (err, result) => {
                  if (err) {
                    const errorMsg = `Error counting rows: ${err.message}`
                    toolRegistry.logger(errorMsg, 'error')
                    toolRegistry.devLogger(errorMsg, 'error')
                    reject(err)
                  } else {
                    const row_count = result?.rowCount || 0

                    const msg = {
                      db_connected: true,
                      db_storage_state: 'ready',
                      column_count: column_count,
                      row_count: row_count
                    }
                    // logger(JSON.stringify(msg), 'info')

                    if (row_count === 0) {
                      toolRegistry.logger('Database is empty', 'info')
                      resolve('')
                    } else {
                      resolve(`Database contains ${row_count} records`)
                    }
                  }
                }
              )
            }
          })
        } catch (error) {
          const errorMsg = `Error in database test: ${error.message}`
          // toolRegistry.devLogger(errorMsg, 'error')
          reject(error)
        }
      })
    })
  },
  pageNavigator: async function (page, url) {
    if (!page || !url) {
      throw new Error('Invalid inputs in <navigateAndGetResponse>')
    }

    try {
      new URL(url)

      const response = await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: 30000
      })

      return response
    } catch (error) {
      let errmsg = 'Navigating frame was detached'
      if (error.message.includes(errmsg)) {
        return toolRegistry.logger(
          `STOP signal received in <navigateAndGetResponse>, nagivation terminated`,
          'warn'
        )
      }
      toolRegistry.logger(
        `Navigate to ${url} failed. in <navigateAndGetResponse>: ${error.message}`,
        'warn'
      )
      throw error
    }
  }
}

module.exports = { toolRegistry }
