const { cheerio, fsPromises } = require('../modules/nativeModules.js')

const { toolRegistry } = require('../../tools/toolRegistry.js')
const { devLogger, pageNavigator } = toolRegistry

const { HEADERS } = require('../../headers/headers.js')
const { getTAUrlHeaders } = HEADERS

const {
  setupBrowserWithProxy,
  shouldStop,
  clearStopSignal
} = require('../proxy/proxy.js')
const { handleExceptions } = require('../../middleware/errors.js')
const { loadConfigs } = require('../../configurations/ochestrator.js')

async function collect_TA_URLs (req, res) {
  clearStopSignal()
  // load configurations from local config file
  const configs_ = await handleExceptions(loadConfigs)()

  const limiter_from_configs = configs_.regional_property_total_count
  const use_proxy_config = configs_.use_proxy

  let use_proxy
  let limiter

  // conigs from client
  const {
    use_proxy: use_proxy_from_client,
    regional_property_total_count,
    url_index = '0'
  } = req?.body

  const parsed_url_index = parseInt(url_index, 10)

  const final_url_index = isNaN(parsed_url_index) ? 0 : parsed_url_index

  //use proxy from client config if null use from local config file
  use_proxy_from_client
    ? (use_proxy = use_proxy_from_client)
    : (use_proxy = use_proxy_config)

  //use depth from client config if null use from local config file
  regional_property_total_count
    ? (limiter = regional_property_total_count)
    : (limiter = limiter_from_configs)

  const propertyFilePath = 'localData/ta_endpoints.txt'
  await fsPromises.truncate(propertyFilePath, 0)

  let isNewBrowserNeeded = true
  let pageInterval = 30
  let currentPage = 0
  let concurrency = 5
  let pagesToProcessPerInterval = 6
  let totalSearchResultCount = Infinity
  const baseUrlContent = await fsPromises.readFile(
    'localData/ta_regionalEndpoint.txt',
    'utf-8'
  )

  if (!baseUrlContent) {
    devLogger(`baseUrl could not be found!`, 'warn')
    return {
      isDone: false,
      isContentPageAvailable: false,
      error: 'regional baseUrl could not be found!'
    }
  }

  const baseUrlArray = baseUrlContent.split('\n').filter(Boolean)
  const baseUrl =
    baseUrlArray.length > 0
      ? baseUrlArray[final_url_index] !== undefined
        ? baseUrlArray[final_url_index]
        : baseUrlArray[0]
      : null

  if (!baseUrl) {
    devLogger('No valid base URL found!', 'warn')
    return {
      isDone: false,
      isContentPageAvailable: false,
      error: 'No valid base URL found!'
    }
  }

  const browser = await setupBrowserWithProxy(use_proxy, isNewBrowserNeeded)

  try {
    const { default: PQueue } = await import('p-queue')

    const queue = new PQueue({ concurrency })
    devLogger('Processing page: 1', 'info')

    const page = await browser.newPage()
    await page.setExtraHTTPHeaders(getTAUrlHeaders)

    devLogger(`\n\n> Next Page URL: ${baseUrl}`, 'info')

    await pageNavigator(page, baseUrl)

    await page.waitForSelector('body')
    const responseHTML = await page.content()
    const $ = cheerio.load(responseHTML)

    totalSearchResultCount = extractTotalCount($, responseHTML, limiter)

    if (limiter !== null && limiter !== undefined) {
      const limiterInt = parseInt(limiter, 10)
      if (!isNaN(limiterInt) && limiterInt > 0) {
        totalSearchResultCount = limiter
      } else {
        totalSearchResultCount = totalSearchResultCount
      }
    }

    devLogger(`${totalSearchResultCount}`, 'info')

    const propertyUrls = []

    const element1 = $('div.WTWEM.w._Z')
    const element2 = $('.EJmPL._T.e.bADWL._T.PnJDh .NXAUb._T')

    const extractHref = elements => {
      elements.each((index, element) => {
        const anchorElement = $(element).find('a')
        if (anchorElement.length) {
          const url = anchorElement.attr('href')
          if (url) {
            propertyUrls.push(`https://www.tripadvisor.com${url}`)
          }
        }
      })
    }

    extractHref(element1)
    extractHref(element2)

    devLogger(`URLs processed: ${propertyUrls.length}`, 'info')

    if (propertyUrls.length > 0) {
      const uniqueUrlSet = new Set(propertyUrls)
      const uniqueUrlArray = [...uniqueUrlSet]
      const urlsToAppend = uniqueUrlArray.join(',\n')

      if (urlsToAppend.trim()) {
        await fsPromises.appendFile(propertyFilePath, urlsToAppend, 'utf-8')
      }

      devLogger(`Page 1 processed`, 'info')
    } else {
      devLogger('No URLs to append.', 'info')
    }

    await page.close()
    currentPage++

    while (currentPage * pageInterval < totalSearchResultCount) {
      if (shouldStop()) {
        devLogger('Process stopped', 'info')
        break
      }
      const tasks = []
      for (
        let i = 0;
        i < pagesToProcessPerInterval &&
        currentPage * pageInterval < totalSearchResultCount;
        i++
      ) {
        const pageToProcess = currentPage
        tasks.push(
          queue.add(async () => {
            const displayPage = pageToProcess === 0 ? 1 : pageToProcess
            devLogger(`Processing page: ${displayPage}`, 'info')

            const page = await browser.newPage()
            await page.setExtraHTTPHeaders(getTAUrlHeaders)

            let nextPageUrl = baseUrl
            if (pageToProcess > 0) {
              const pattern = /(-g\d+)-/
              nextPageUrl = nextPageUrl.replace(
                pattern,
                `$1-oa${pageToProcess * pageInterval}-`
              )
            }

            devLogger(`Next Page URL: ${nextPageUrl}`, 'info')

            await pageNavigator(page, nextPageUrl)

            await page.waitForSelector('body')
            const responseHTML = await page.content()
            const $ = cheerio.load(responseHTML)

            const propertyUrls = []

            const element1 = $('div.WTWEM.w._Z')
            const element2 = $('.EJmPL._T.e.bADWL._T.PnJDh .NXAUb._T')

            const extractHref = elements => {
              elements.each((index, element) => {
                const anchorElement = $(element).find('a')
                if (anchorElement.length) {
                  const url = anchorElement.attr('href')
                  if (url) {
                    propertyUrls.push(`https://www.tripadvisor.com${url}`)
                  }
                }
              })
            }

            extractHref(element1)
            extractHref(element2)

            devLogger(`URLs processed: ${propertyUrls.length}`, 'info')

            if (propertyUrls.length === 0) {
              devLogger('> No URLs to append.', 'info')
              await page.close()
              return
            }

            const uniqueUrlSet = new Set(propertyUrls)
            const uniqueUrlArray = [...uniqueUrlSet]

            const urlsToAppend = `,\n${uniqueUrlArray.join(',\n')}`

            if (urlsToAppend.trim()) {
              await fsPromises.appendFile(
                propertyFilePath,
                urlsToAppend,
                'utf-8'
              )
            }

            devLogger(`Page ${pageToProcess + 1} processed`, 'info')
            await page.close()
          })
        )
        currentPage++
      }

      await Promise.all(tasks)
    }

    const fileContent = await fsPromises.readFile(propertyFilePath, 'utf-8')
    const collectedUrls = fileContent.split('\n').filter(Boolean)

    devLogger(`Collected URLs: ${collectedUrls.length}`, 'info')

    return collectedUrls.length
      ? { error: false, isDone: true, data: collectedUrls }
      : { error: true, isDone: false, data: [] }
  } catch (error) {
    let testMsg1 = `Navigating frame was detached`
    let testMsg2 = `Waiting for selector`
    if (error.message.includes(testMsg1) || error.message.includes(testMsg2)) {
      devLogger(`STOP signal received - request process stopped`, 'warn')
      return { isDone: false, data: [], error: null }
    }
    devLogger(`Error: ${error.message}`, 'error')
    return { isDone: false, data: [], error: error.message }
  } finally {
    await browser.close()
  }
}

function extractTotalCount ($, entirePageHTML, limiter) {
  if (limiter && limiter > 0) {
    devLogger(`Limiting regional url collection to count: ${limiter}\n`, 'info')
    return
  }
  const totalCountRegexp1 =
    /totalLocationsInSearch%5C%5C%5C%22%3A(\d+)%2C%5C%5C%5C%22progress/
  const totalCountMatch1 = entirePageHTML.match(totalCountRegexp1)

  const totalCountRegexp2 =
    /totalLocationsFullMatch%5C%5C%5C%22%3A(\d+)%2C%5C%5C%5C%22availabilityPercentage/
  const totalCountMatch2 = entirePageHTML.match(totalCountRegexp2)

  const totalCount1 =
    totalCountMatch1 && totalCountMatch1[1] ? totalCountMatch1[1] : null
  const totalCount2 =
    totalCountMatch2 && totalCountMatch2[1] ? totalCountMatch2[1] : null

  const totalCount3Text = $('span.b')
    .filter((index, element) => {
      return $(element).text().includes('properties')
    })
    .text()
    .trim()

  const totalCount3Match = totalCount3Text.match(
    /(\d{1,3}(?:,\d{3})*|\d+) properties/
  )
  const totalCount3 =
    totalCount3Match && totalCount3Match[1]
      ? parseInt(totalCount3Match[1].replace(',', '').trim(), 10)
      : null

  let totalCount = null
  if (totalCount1 && !totalCount) totalCount = totalCount1
  if (totalCount2 && !totalCount) totalCount = totalCount2
  if (totalCount3 && !totalCount) totalCount = totalCount3

  devLogger(`Total search results: ${totalCount} `, 'info')
  return totalCount || null
}

module.exports = { collect_TA_URLs }
