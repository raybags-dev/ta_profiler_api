const cheerio = require('cheerio')
const fsPromises = require('fs').promises

const { logger, devLogger } = require('../../middleware/loggers.js')
const { throttleHandler } = require('../../middleware/throttle.js')

const { utilityRegistry } = require('../utils/utilities.js')
const { similarityThreshold } = utilityRegistry

const all_filters = require('../utils/utilityData/filters.js')

const { toolRegistry } = require('../../tools/toolRegistry.js')
const { pageNavigator, ensureFilesExist, handleFrameDetachError } = toolRegistry

const {
  setupBrowserWithProxy,
  shouldStop,
  clearStopSignal
} = require('../proxy/proxy.js')
const { handleExceptions } = require('../../middleware/errors.js')
const {
  acceptCookiesMiddleware
} = require('../../middleware/handleCookieChallenge.js')
const { loadConfigs } = require('../../configurations/ochestrator.js')

const { HEADERS } = require('../../headers/headers.js')
const enrichedHeaders = require('../../middleware/prepUtils.js')
const { getGoogleSearchHeaders } = enrichedHeaders(HEADERS)

async function collectTAregionalBaseUrl (req, res) {
  await throttleHandler(req, res, async (req, res) => {
    await ensureFilesExist()
    clearStopSignal()
    const baseUrlFilePath = 'localData/ta_regionalEndpoint.txt'

    if (!req.query.region) {
      return res.status(400).json({
        error: true,
        isDone: false,
        message: 'Search keyword required!'
      })
    }

    const searchTerm = req.query.region
    const filter_set = all_filters()
    const bridgeValue = filter_set['bridge']
    const req_filters = req.query.filters ? req.query.filters.split(',') : []

    // filter logic
    let filter_values = []
    // Process req_filters if it exists and has any values
    if (req_filters.length > 0) {
      req_filters.forEach(filter => {
        if (filter in filter_set) {
          filter_values.push(filter_set[filter])
        }
      })

      filter_values.unshift(bridgeValue)
    }

    const filterString = filter_values.join('-')
    const baseUrlArray = []

    try {
      if (shouldStop()) {
        devLogger('Process stopped', 'info')
        throw new Error('Search process voided..')
      }

      const configs_ = await handleExceptions(loadConfigs)()
      const custom_search_text = configs_._search_text

      let searchText = ''
      if (searchTerm && searchTerm !== undefined) {
        searchText = searchTerm
      } else {
        searchText = custom_search_text
      }

      // return available results
      const { baseUrlContent, baseUrl, regionName } = await getBaseUrl()
      if (baseUrlContent && regionName) {
        const isSimilar = similarityThreshold(searchText, regionName)

        if (isSimilar || regionName == searchText) {
          devLogger(`Loaded from cache...`, 'info')
          logger(`Loaded from cache...`, 'info')
          return res.status(200).json({
            status: 'success',
            isDone: true,
            message: baseUrlContent
          })
        }
      }

      const googleTextResult = await searchGoogleAndParse(
        searchText,
        getGoogleSearchHeaders
      )

      if (googleTextResult) {
        const allUrls = extractTripAdvisorUrls(googleTextResult)
        logger('Process stop')
        if (allUrls.error) {
          return res.status(200).json({
            status: 'success',
            isDone: false,
            message: 'Process stop'
          })
        }
        const urlsRegexp = /"urls":\[.*?()\]/
        const urlsMatch = googleTextResult?.match(urlsRegexp)

        let urlsToAppend
        if (urlsMatch) {
          const urlsString = urlsMatch[1]
          baseUrlArray.push(JSON.parse(urlsString))
          const urlsArray = JSON.parse(`[${urlsString}]`)
          urlsToAppend = urlsArray.join('\n')
        }

        const collectedBaseUrls = urlsToAppend || allUrls
        console.log(`\n\n${allUrls}\n\n`)

        if (collectedBaseUrls) {
          await saveBaseUrlToFile(
            baseUrlFilePath,
            collectedBaseUrls,
            filterString
          )

          devLogger(`Base URLs saved to ${baseUrlFilePath}`, 'info')

          return res.status(200).json({
            status: 'success',
            isDone: true,
            message: collectedBaseUrls
          })
        } else {
          devLogger('No "urls" array found.', 'info')
          logger('No "urls" array found', 'info')
          return res.status(404).json({
            error: false,
            isDone: false,
            baseUrlArrays: 'No "BaseUrl" was collected for this search'
          })
        }
      } else {
        logger('BaseUrl could not be collected. Try again later', 'warn')
        return res.status(404).json({
          error: false,
          isDone: false,
          message: 'BaseUrl could not be collected. Try again later'
        })
      }
    } catch (error) {
      const err = `Error in <collectTAregionalBaseUrl>:  ${error}`
      devLogger(err, 'error')
      logger(err, 'error')
      return res.status(500).json({
        error: true,
        isDone: false,
        message: error
      })
    }
  })
}
async function searchGoogleAndParse (searchTerm, google_headers) {
  devLogger(
    `\n> Search for '${searchTerm}' tripadvisor baseUrs initiated... `,
    'info'
  )
  let isNewBrowserNeeded = true

  try {
    const configs_ = await handleExceptions(loadConfigs)()
    const use_proxy = configs_.use_proxy

    const browser = await setupBrowserWithProxy(use_proxy, isNewBrowserNeeded)
    if (!browser) {
      devLogger(`Failed to launch browser in  <searchGoogleAndParse>`, 'info')
      return
    }

    const page = await browser.newPage()
    await page.setExtraHTTPHeaders(google_headers)

    await pageNavigator(page, 'https://www.google.com/')
    // resolve cookies
    await acceptCookiesMiddleware(page)
    // Search text
    const search_google_text = `all properties, hotels and resorts in ${searchTerm} on tripadvisor.com`
    logger(`searching... ${search_google_text}`, 'info')

    await page.waitForSelector('body')
    await page.type('textarea[name="q"]', search_google_text)
    await page.keyboard.press('Enter')
    await page.waitForSelector('.g')
    const htmlContent = await page.content()

    await browser.close()

    const $ = cheerio.load(htmlContent)

    devLogger(`${$('title').text()}`, 'info')

    return htmlContent
  } catch (error) {
    const frameErrorResult = handleFrameDetachError(error)

    if (frameErrorResult) return frameErrorResult

    devLogger(`Error in <searchGoogleAndParse>: ${error}`, 'error')
    logger(error.message, 'error')
  }
}
function extractTripAdvisorUrls (text) {
  try {
    const regex = /https:\/\/www\.tripadvisor\.[a-z.]+\/Hotels-g\d+-.*?\.html/g
    const matches = (text && text.match(regex)) || []

    const updatedUrls = matches.map(url => url.replace(/\.co\.[a-z]+/, '.com'))

    return [...new Set(updatedUrls)].join(',\n')
  } catch (e) {
    if (e instanceof TypeError && e.message.includes('text.match')) {
      devLogger(`Search process voided..`, 'info')
      return {
        error: true,
        isDone: false,
        message: ''
      }
    }

    logger(`Error in <extractTripAdvisorUrls>: ${e}`, 'error')
    throw e
  }
}
async function saveBaseUrlToFile (
  baseUrlFilePath,
  collectedBaseUrls,
  filterString
) {
  try {
    const regex =
      /^https:\/\/www\.tripadvisor\.com\/Hotels-g(\d+)-([a-zA-Z_]+)-.*\.html$/

    const urlsArray = collectedBaseUrls.split(',').map(url => url.trim())

    const updatedUrls = urlsArray.map(url => {
      const match = url.match(regex)

      if (match && filterString.trim() !== '') {
        const updatedUrlParts = url.split('-')
        const basePart = updatedUrlParts.slice(0, 3)

        const finalFilteredEndpoint = `${basePart[0]}-${basePart[1]}${
          filterString ? `-${filterString}` : ''
        }-${basePart[2]}-Hotels.html`

        return finalFilteredEndpoint
      } else {
        return url
      }
    })

    const fileContent = updatedUrls.join('\n')

    await fsPromises.truncate(baseUrlFilePath, 0)
    await fsPromises.writeFile(baseUrlFilePath, fileContent, 'utf-8')
    devLogger(`baseUrls saved in ${baseUrlFilePath}`, 'info')
  } catch (e) {
    devLogger(`Error in <saveBaseUrlToFile>: ${e}`)
  }
}

async function getBaseUrl (final_url_index = null) {
  try {
    let baseUrlContent = await fsPromises.readFile(
      'localData/ta_regionalEndpoint.txt',
      'utf-8'
    )

    const regex =
      /https:\/\/www\.tripadvisor\.com\/Hotels-g\d+-(?!\d+)(?:(?!-)[a-zA-Z]{5,}-(?!\d+)[a-zA-Z]+|[a-zA-Z]+)-Hotels\.html?/

    const baseUrlArray = baseUrlContent.split(/[\n,]+/).filter(Boolean)
    let baseUrl = null

    if (baseUrlArray.length > 0) {
      if (
        final_url_index !== null &&
        baseUrlArray[final_url_index] !== undefined
      ) {
        baseUrl = baseUrlArray[final_url_index]
      } else {
        const matchedUrls = baseUrlArray.filter(url => regex.test(url))
        baseUrl = matchedUrls.length > 0 ? matchedUrls[0] : baseUrlArray[0]
      }

      // generate name
      if (baseUrl) {
        const urlPattern =
          /^https:\/\/www\.tripadvisor\.com\/Hotels-g\d+-([^-]+)(?:-[^-]+)?-Hotels\.html$/
        const match = baseUrl.match(urlPattern)
        if (match) {
          let regionName = match[1]
          regionName = regionName.replace(/-/g, '_')
          regionName = regionName.toLowerCase()
          return { baseUrlContent, baseUrl, regionName }
        }
      }
    }
    return { baseUrl: null, regionName: null }
  } catch (error) {
    logger(`Error in <getBaseUrl> func: ${error}`, 'error')
    throw error
  }
}

module.exports = {
  collectTAregionalBaseUrl,
  searchGoogleAndParse,
  extractTripAdvisorUrls
}
