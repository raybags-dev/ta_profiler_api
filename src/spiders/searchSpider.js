const { cheerio, fsPromises } = require('../modules/nativeModules.js')

const { toolRegistry } = require('../../tools/toolRegistry.js')
const { logger, devLogger, pageNavigator } = toolRegistry

const { HEADERS } = require('../../headers/headers.js')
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

const { getGoogleSearchHeaders } = HEADERS

async function collectTAregionalBaseUrl (req, res) {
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

  const baseUrlArray = []

  try {
    if (shouldStop()) {
      devLogger('Stop signal received. Regional search Process stopped', 'warn')
      throw new Error('process')
    }
    await fsPromises.truncate(baseUrlFilePath, 0)

    const configs_ = await handleExceptions(loadConfigs)()
    const custom_search_text = configs_._search_text

    let searchText = ''
    if (searchTerm && searchTerm !== undefined) {
      searchText = searchTerm
    } else {
      searchText = custom_search_text
    }

    const googleSextResult = await searchGoogleAndParse(
      searchText,
      getGoogleSearchHeaders
    )

    if (googleSextResult) {
      const allUrls = extractTripAdvisorUrls(googleSextResult)
      const urlsRegexp = /"urls":\[.*?()\]/
      const urlsMatch = googleSextResult.match(urlsRegexp)

      let urlsToAppend
      if (urlsMatch) {
        const urlsString = urlsMatch[1]
        baseUrlArray.push(JSON.parse(urlsString))
        const urlsArray = JSON.parse(`[${urlsString}]`)
        urlsToAppend = urlsArray.join('\n')
      }

      const collectedBaseUrls = urlsToAppend || allUrls

      if (collectedBaseUrls) {
        await fsPromises.writeFile(baseUrlFilePath, collectedBaseUrls, 'utf-8')
        devLogger(`Base URLs saved to ${baseUrlFilePath}`, 'info')
        return res.status(200).json({
          status: 'success',
          isDone: true,
          message: collectedBaseUrls
        })
      } else {
        devLogger('No "urls" array found.', 'info')
        return res.status(404).json({
          error: false,
          isDone: false,
          baseUrlArrays: 'No "BaseUrl" was collected for this search'
        })
      }
    } else {
      return res.status(404).json({
        error: false,
        isDone: false,
        message: 'BaseUrl could not be collected. Try again later'
      })
    }
  } catch (error) {
    devLogger(`Error: ${error.message}`, 'error')
    return res.status(500).json({
      error: true,
      isDone: false,
      message: error.message
    })
  }
}
function extractTripAdvisorUrls (text) {
  const regex = /https:\/\/www\.tripadvisor\.com\/Hotels-g\d+-.*?\.html/g
  const matches = text.match(regex) || []
  const uniqueUrls = [...new Set(matches)]

  return uniqueUrls.join(',\n')
}
async function searchGoogleAndParse (searchTerm, google_headers) {
  devLogger(
    `\n\n> Searching for '${searchTerm}' property baseUrs on google initiated... `,
    'info'
  )
  let isNewBrowserNeeded = true

  try {
    const configs_ = await handleExceptions(loadConfigs)()
    const use_proxy = configs_.use_proxy

    const browser = await setupBrowserWithProxy(use_proxy, isNewBrowserNeeded)
    if (!browser) {
      return devLogger(
        `Failed to launch browser in  <searchGoogleAndParse>`,
        'info'
      )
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
    let errMsg1 = 'Failed to launch the browser process!'
    let errMsg2 = 'Waiting for selector'
    let errMsg3 = `Navigating frame was detached`

    if (error.message?.includes(errMsg1)) {
      devLogger(`Failed to launch the browser process!`, 'error')
      return
    }
    if (error.message?.includes(errMsg2) || error.message?.includes(errMsg3)) {
      devLogger(`STOP signal received - request process stopped`, 'warn')
      return
    }

    devLogger(`Error in <searchGoogleAndParse>: ${error.message}`, 'error')
    logger(error.message, 'error')
  }
}
module.exports = {
  collectTAregionalBaseUrl,
  searchGoogleAndParse,
  extractTripAdvisorUrls
}
