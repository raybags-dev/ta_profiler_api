const path = require('path')
const fsPromises = require('fs').promises

const { HEADERS } = require('../../headers/headers.js')
const enrichedHeaders = require('../../middleware/prepUtils.js')

const { getGoogleSearchHeaders, getTAUrlHeaders } = enrichedHeaders(HEADERS)

const {
  filterCorruptedAndLogObjects,
  collectSingleTripAdvisorData,
  createPuppeteerProfileFolder,
  getServiceAccountStorage,
  validateAndSaveConfigs,
  extractTripAdvisorUrls,
  collectTAPropertyUrls,
  setupBrowserWithProxy,
  searchGoogleAndParse,
  handleExceptions,
  clearStopSignal,
  stopBrowser,
  loadConfigs,
  shouldStop
} = require('./registryPipper.js')

const { toolRegistry } = require('../../tools/toolRegistry.js')
const { deleteChromeCustomFolder, pageNavigator, loadFallbackUrlData } =
  toolRegistry

const { logger, devLogger } = require('../../middleware/loggers.js')
const { throttleHandler } = require('../../middleware/throttle.js')

const controllerRegistry = {
  deduplicate: async function (req, res) {
    let {
      'source-bucket': sourceBucketName,
      'target-bucket': targetBucketName,
      'source-file': sourceFileName,
      'target-file': targetFileName
    } = req.query

    let limit

    try {
      const storage = await getServiceAccountStorage(
        'auth/serviceAccountKey.txt'
      )
      const sourceBucket = storage.bucket(sourceBucketName)
      const targetBucket = storage.bucket(targetBucketName)
      devLogger('Initiating deduplication....', 'info')

      // Check for source file existence
      const [sourceFileExists] = await sourceBucket
        .file(sourceFileName)
        .exists()
      if (!sourceFileExists) {
        throw new Error(`Source file ${sourceFileName} does not exist.`)
      }

      const [sourceFile] = await sourceBucket.file(sourceFileName).download()

      const existingDataJSON = JSON.parse(sourceFile.toString())

      // Apply filtering for invalid data on all objects
      const cleanedData = await filterCorruptedAndLogObjects(existingDataJSON)
      const seenObjects = {}

      let existingTargetData = []
      const [targetFileExists] = await targetBucket
        .file(targetFileName)
        .exists()

      if (targetFileExists) {
        const [targetFileData] = await targetBucket
          .file(targetFileName)
          .download()
        existingTargetData = JSON.parse(targetFileData.toString())
      }

      let uniqueObjects = cleanedData.filter((obj, index) => {
        if (limit && index >= limit) return false

        const key = `${obj.UUID}_${obj.Property_External_ID}`

        if (
          !existingTargetData.some(
            existingObj =>
              `${existingObj.UUID}_${existingObj.Property_External_ID}` === key
          ) &&
          !seenObjects[key]
        ) {
          obj.SFDC_ID = null
          // Check and replace empty fields with null
          if (
            obj.Property_Services &&
            this.isEmptyObject(obj.Property_Services.Amenities)
          ) {
            obj.Property_Services.Amenities = null
          }
          if (
            obj.Property_Services &&
            this.isEmptyObject(obj.Property_Services.Room_Features)
          ) {
            obj.Property_Services.Room_Features = null
          }
          if (this.isEmptyObject(obj.Subratings)) {
            obj.Subratings = null
          }
          if (this.isEmptyObject(obj.Property_Ranking)) {
            obj.Property_Ranking = null
          }

          seenObjects[key] = true
          devLogger(`Object '${obj.Property_External_ID}' saved.`, 'info')
          return true
        } else {
          devLogger(
            `Skipping object '${obj.Property_External_ID}', duplication detected`,
            'info'
          )
          return false
        }
      })

      const mergedData = existingTargetData.concat(uniqueObjects)

      if (JSON.stringify(existingTargetData) !== JSON.stringify(mergedData)) {
        const targetFile = targetBucket.file(targetFileName)
        await targetFile.save(JSON.stringify(mergedData, null, 2))
        devLogger(
          `Deduplication completed - Data successfully appended to ${targetFileName} in bucket ${targetBucketName}`
        )
      } else {
        devLogger('No new data appended to target file.', 'info')
      }

      // Send back a response with updates
      res.status(200).json({
        success: true,
        message: 'Data successfully deduplicated and written to target file',
        sourceBucket: sourceBucketName,
        targetBucket: targetBucketName,
        sourceFileName,
        targetFileName
      })
    } catch (error) {
      if (error.message.includes('routines::unsupported')) {
        devLogger(`Invalid GCS credentials:`, 'error')
        return res.status(500).json({
          success: false,
          error: error.message,
          message: `Error reading and writing data to GCS bucket. Invalid GCS credentials. Update <serviceAccountKey.txt>`
        })
      }
      devLogger(
        `Error reading and writing data to GCS bucket: ${error.message}`,
        'error'
      )
      // Send back an error response
      res.status(500).json({
        success: false,
        error: 'Error reading and writing data to GCS bucket',
        message: error.message
      })
    }
  },
  isEmptyObject: function (obj) {
    return obj && Object.keys(obj).length === 0 && obj.constructor === Object
  },
  getCollectedProfiles: async function (req, res) {
    try {
      if (!req.body) {
        return res.status(400).json('Invalid request')
      }

      const { save_to_fs, save_to_cloud, page = 1, pageSize = 500 } = req.body

      if (save_to_fs !== true || save_to_cloud !== false) {
        return res.status(400).json({
          status: 400,
          message: 'Data peeping is only possible if save_to_fs is enabled.'
        })
      }

      // Always load fresh data from the file
      const cachedData = await this.loadData()

      const total = cachedData.length
      const totalPages = Math.ceil(total / pageSize)
      const currentPage = Math.min(Math.max(page, 1), totalPages)
      const startIndex = (currentPage - 1) * pageSize
      const endIndex = Math.min(startIndex + pageSize, total)

      const pageData = cachedData.slice(startIndex, endIndex)

      return res.status(200).json({
        status: 200,
        total_count: total,
        currentPage,
        totalPages,
        message: `${
          (total && total > 0 && 'Successfully retrieved data.') ||
          'No data available at this moment.'
        }`,
        data: pageData
      })
    } catch (error) {
      devLogger(`Error in <getCollectedProfiles>: ${error}`, 'error')
      return res.status(500).json({
        status: 500,
        message: 'Something went wrong!'
      })
    }
  },
  loadData: async function () {
    const filePath = 'localData/ta_collected_profiles.txt'

    try {
      const data = await fsPromises.readFile(filePath, 'utf8')
      if (!data) {
        return []
      }

      const objects = data
        .trim()
        .split(/}\s*{/)
        .map((obj, index, array) => {
          if (index === 0) {
            return JSON.parse(obj + '}')
          } else if (index === array.length - 1) {
            return JSON.parse('{' + obj)
          } else {
            return JSON.parse('{' + obj + '}')
          }
        })

      return objects
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error('File not found!')
      }
      devLogger(error.message, 'error')
      return error
    }
  },
  killbrowserInstance: async function (req, res) {
    try {
      const success = await stopBrowser()
      if (success) {
        res.status(200).send('Process stopped')
      } else {
        res.status(200).json('No active browser instance detected')
      }
    } catch (error) {
      devLogger(
        `Error stopping process in <killbrowserInstance>: ${error.message}`,
        'error'
      )
      logger('Error Occured: Process could not be stopped', 'error')
      res.status(500).send('Error stopping process')
    }
  },
  handleProfileCreation: async function (req, res) {
    await throttleHandler(req, res, async (req, res) => {
      try {
        logger('Crawling individual properties initiated....')

        const process_res = await this.startCrawling(req, res)
        if (process_res && process_res.isStop) {
          return devLogger(
            `Crawling process exited early - STOP signal accepted`,
            'info'
          )
        }

        return res.status(200).json({
          status: 'spider running...',
          isDone: false,
          message: 'profile collection underway. Check back later'
        })
      } catch (error) {
        devLogger(`Error in profile creation: ${error.message}`, 'error')
        return res.status(500).json({
          status: 'failed',
          message: error.message || 'Something went wrong'
        })
      }
    })
  },
  startCrawling: async function (req, res) {
    try {
      const requestStatus = await collectSingleTripAdvisorData(req, res)

      if (requestStatus.isStop) return requestStatus

      if (requestStatus.status === 'failed') {
        logger(requestStatus.message, 'error')
      }
      logger('Crawling process completed.')
    } catch (error) {
      const msg = 'Cannot read properties of null'

      if (error.message.includes(msg)) {
        logger(
          `Urls could not be loaded. Check localData/ta_endpoints.txt`,
          'warn'
        )
        return null
      }

      devLogger(
        `Error during crawling in <startCrawling>: ${error.message}`,
        'warn'
      )
    }
  },
  sanitizeChromeCustomProfile: async function (req, res) {
    try {
      logger('Processing request to sanitize browser...')
      await stopBrowser()

      const maxRetries = 3
      let attempt = 0
      let isDetached = false

      while (attempt < maxRetries) {
        isDetached = await deleteChromeCustomFolder()
        if (isDetached) {
          break
        }
        attempt++
        logger(`Retry attempt ${attempt} for deleting custom folder...`)
      }

      if (!isDetached) {
        throw new Error(
          `Failed to delete custom folder after ${maxRetries} attempts.`
        )
      }

      logger('Creating new custom profile...')
      const response = await createPuppeteerProfileFolder()

      if (response.state) {
        logger('Profile folder created and cleaned up successfully.')
        res.status(200).json({
          state: 'success',
          message: 'chrome-custom-profile sanitized'
        })
      } else {
        logger('Failed to reset chrome custom profile.', 'error')
        res.status(400).json({
          state: 'failed',
          message: 'chrome-custom-profile did not reset successfully'
        })
      }
    } catch (error) {
      devLogger(`Error during sanitization process: ${error.message}`)
      logger(
        'Error in <sanitizeChromeCustomProfile>: Failed to sanitize custom folder!',
        'error'
      )
      res.status(500).json({
        state: 'error',
        message: 'Failed to sanitize chrome custom profile.'
      })
    }
  },
  serveConfigurations: async function (req, res) {
    try {
      const configs = await handleExceptions(loadConfigs)()

      logger('Sending configurations to client.', 'info')

      return res.status(200).json(configs)
    } catch (error) {
      devLogger(`Error in <serveConfigurations>: ${error.message}`, 'error')
      return res.status(500).json({
        status: 'failed',
        message: error.message || 'Something went wrong'
      })
    }
  },
  setConfigurations: async function (req, res) {
    try {
      const requiredFields = [
        'headless_mode',
        'headless_custom_profile',
        'save_to_fs',
        'save_to_db',
        'use_proxy',
        'stop_crawling_in',
        'save_to_cloud',
        'profile_count_depth',
        'regional_property_total_count',
        '_search_text'
      ]

      // Check if request body exists
      if (!req.body) {
        return res.status(404).json({
          status: 'failed',
          message: 'Invalid configurations json object'
        })
      }

      const client_configs = req.body

      // Find missing fields
      const missingFields = requiredFields.filter(
        field => !(field in client_configs)
      )

      if (missingFields.length > 0) {
        let msg = `Missing required fields: [ ${missingFields.join(', ')} ]`
        devLogger(`invalid configuration object: ${msg}`, 'error')
        return res.status(400).json({
          status: 'failed',
          message: msg
        })
      }

      // Find extra fields that are not in requiredFields
      const extraFields = Object.keys(client_configs).filter(
        field => !requiredFields.includes(field)
      )

      if (extraFields.length > 0) {
        const msg = `Invalid config entries: [${extraFields.join(
          ', '
        )}]. Remove these fields and try again.`
        devLogger(`Error in <setConfigurations> | ${msg}`, 'error')
        return res.status(400).json({
          status: 'failed',
          message: msg
        })
      }

      const savedConfigs = await handleExceptions(loadConfigs)()

      // Check if the new configurations are identical to the current ones
      const hasChanges = requiredFields.some(
        field => client_configs[field] !== savedConfigs[field]
      )

      if (!hasChanges) {
        return res.status(200).json({
          status: 'done',
          message: 'request acknowledged.'
        })
      }

      // If changes are detected, proceed with saving the new configurations
      const isConfigsSaved = await handleExceptions(validateAndSaveConfigs)(
        client_configs
      )

      if (!isConfigsSaved) {
        logger(
          'Configuration validation error - for details see error logs',
          'error'
        )
        return res.status(400).json({
          status: 'Failed',
          message:
            'Configuration validation error - for details see error logs',
          object: {}
        })
      }

      logger('Configurations saved', 'info')
      return res.status(200).json({
        status: 'success',
        message: 'Configurations saved successfully.',
        object: client_configs
      })
    } catch (error) {
      logger(`Error: ${error.message}`, 'error')
      return res.status(500).json({
        status: 'failed',
        message: error.message || 'Something went wrong'
      })
    }
  },
  updateTAHeaders: async function (req, res) {
    await throttleHandler(req, res, async (req, res) => {
      clearStopSignal()
      const { type, key_word: searchTerm } = req.body

      // *** SEARCH TYPE NOT IMPLIMENTED ***//
      if (type !== 'regional_search') {
        return res.status(501).json({
          status: 'incomplete',
          isHeadersUpdated: false,
          message: {}
        })
      }
      // *** NOT IMPLIMENTED ***//

      let isNewBrowserNeeded = true
      const headers_file = 'headers/headers.js'

      if (!type || !searchTerm) {
        devLogger(`Invalid input. expected argument count (2)`, 'error')
        return res.status(403).json({
          status: 'error',
          message:
            'Invalid input in <updateTAHeaders> - expected argument count (2)'
        })
      }

      try {
        if (shouldStop()) {
          devLogger(
            'Stop signal received. Regional search process stopped',
            'warn'
          )
          return res
            .status(400)
            .json({ status: 'error', message: 'Process stopped' })
        }

        const { _search_text: defaultSearchText, use_proxy } =
          await handleExceptions(loadConfigs)()

        const searchText = searchTerm || defaultSearchText

        const googleSearchResult = await searchGoogleAndParse(
          searchText,
          getGoogleSearchHeaders
        )

        if (!googleSearchResult) {
          return res.status(404).json({
            status: 'error',
            message: 'Failed to collect BaseUrl, try again'
          })
        }

        const allUrls = extractTripAdvisorUrls(googleSearchResult)
        const urlsRegexp = /"urls":\[(.*?)\]/
        const urlsMatch = googleSearchResult.match(urlsRegexp)

        const collectedBaseUrls = urlsMatch
          ? JSON.parse(`[${urlsMatch[1]}]`).join('\n')
          : allUrls

        if (!collectedBaseUrls) {
          devLogger(
            'Header extraction failed | Could not get regional baseUrl.',
            'info'
          )
          return res.status(404).json({
            status: 'error',
            message: 'Header extraction failed | Could not get regional baseUrl'
          })
        }

        const targetUrl = this.getTargetUrl(collectedBaseUrls)()

        const extracted_headers = await this.extractTripAdvisorHeaders(
          use_proxy,
          isNewBrowserNeeded,
          targetUrl,
          type,
          headers_file
        )

        clearStopSignal()

        if (extracted_headers && Object.keys(extracted_headers)) {
          return res.status(200).json({
            status: 'success',
            isHeadersUpdated: true,
            message: extracted_headers
          })
        }

        return res.status(201).json({
          status: 'success',
          isHeadersUpdated: true,
          message: 'your request has been acknoledged'
        })
      } catch (error) {
        devLogger(error.message, 'error')
        return res.status(500).json({
          status: 'error',
          message: error.message
        })
      }
    })
  },
  extractTripAdvisorHeaders: async function (
    use_proxy,
    isNewBrowserNeeded,
    region_ta_url,
    type,
    headers_file,
    retries = 3
  ) {
    let attempts = 0
    let browsers = []
    let newHeadersExtracted = false
    let headersObject = {}

    while (attempts < retries && !newHeadersExtracted) {
      let browser = null

      try {
        // Setup the browser with proxy
        browser = await setupBrowserWithProxy(use_proxy, isNewBrowserNeeded)
        browsers.push(browser)
        const page = await browser.newPage()

        const old_headers = await this.loadHeadersFromFile(headers_file)

        await page.setExtraHTTPHeaders(getTAUrlHeaders)

        devLogger(`Extracting regional headers...`)

        page.on('request', request => {
          if (
            request.url() === region_ta_url &&
            request.resourceType() === 'document'
          ) {
            if (type === 'regional_search') {
              headersObject = { ...request.headers() }
            }
          }
        })

        const response = await pageNavigator(page, region_ta_url)
        const status = response.status()

        if (
          status === 200 &&
          type === 'regional_search' &&
          Object.keys(headersObject).length > 0
        ) {
          newHeadersExtracted = true

          old_headers.getTAUrlHeaders = headersObject

          await this.saveHeadersToFile(headers_file, old_headers)

          devLogger(
            `Headers extracted and update completed: ${JSON.stringify(
              Object.keys(headersObject)
            )}`
          )
          return headersObject
        } else {
          devLogger(`Attempt ${attempts + 1} failed with status: ${status}`)
        }

        await page.close()
      } catch (e) {
        devLogger(`Attempt ${attempts + 1} failed with error: ${e}`)
      } finally {
        if (browser) {
          await browser.close()
        }
      }

      attempts++
      if (attempts < retries && !newHeadersExtracted) {
        devLogger(`Retrying... (${attempts + 1}/${retries})`, 'warn')
      }
    }

    if (!newHeadersExtracted) {
      devLogger('Max retries reached. Could not extract headers.', 'warn')
    }
    await Promise.all(browsers.map(browser => browser.close()))

    return null
  },
  getTargetUrl: function (urlString) {
    const urlList = urlString.split(',').map(url => url.trim())
    let currentIndex = 0
    return () => {
      const url = urlList[currentIndex]
      currentIndex = (currentIndex + 1) % urlList.length

      return url
    }
  },
  loadHeadersFromFile: async function (filePath) {
    if (!filePath) throw new Error('Headers file missing!')
    try {
      const absolutePath = path.resolve(filePath)
      const fileContent = await fsPromises.readFile(absolutePath, 'utf-8')
      const headers = eval(fileContent)
      return headers
    } catch (error) {
      devLogger(`Error reading file: ${error.message}`, 'error')
    }
  },
  saveHeadersToFile: async function (filePath, headers) {
    if (!filePath || !headers)
      throw new Error('Headers file missing OR headers object missing')

    try {
      const absolutePath = path.resolve(filePath)
      const fileContent = `const HEADERS = ${JSON.stringify(
        headers.HEADERS,
        null,
        2
      )};\n\nmodule.exports = { HEADERS };`

      await fsPromises.writeFile(absolutePath, fileContent, 'utf-8')
      devLogger(`Headers updated and saved to ${filePath}`)
    } catch (error) {
      devLogger(`Error saving headers: ${error.message}`, 'error')
    }
  },
  collectPropertyUrls: async function (req, res) {
    await throttleHandler(req, res, async (req, res) => {
      try {
        const response = await collectTAPropertyUrls(req, res)

        if (response.isDone && response.data.length) {
          return res.status(202).json({
            message: 'Url collection completed',
            data: response.data
          })
        }
        // if process terminated early, return urls response data already collected.
        if (!response?.isDone && !response.data?.length) {
          let readyData = null
          const alreadyCollectedUrlData = await loadFallbackUrlData()

          if (alreadyCollectedUrlData && alreadyCollectedUrlData != '') {
            readyData = alreadyCollectedUrlData
          }

          return res.status(206).json({
            message: `${
              (readyData &&
                'Url collection process exited early | this is the currently available data') ||
              'No data was collected'
            }`,
            data: [readyData]
          })
        }
        // incase prxy errors occure, return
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
    })
  }
}

Object.keys(controllerRegistry).forEach(
  key =>
    typeof controllerRegistry[key] === 'function' &&
    (controllerRegistry[key] = controllerRegistry[key].bind(controllerRegistry))
)

module.exports = { controllerRegistry }
