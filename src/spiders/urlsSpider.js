const cheerio = require('cheerio')
const fsPromises = require('fs').promises

const { toolRegistry } = require('../../tools/toolRegistry.js')
const { pageNavigator, ensureFilesExist, handleFrameDetachError } = toolRegistry

const { devLogger } = require('../../middleware/loggers.js')

const { HEADERS } = require('../../headers/headers.js')
const enrichedHeaders = require('../../middleware/prepUtils.js')

const { getTAUrlHeaders } = enrichedHeaders(HEADERS)

const {
  setupBrowserWithProxy,
  shouldStop,
  clearStopSignal
} = require('../proxy/proxy.js')
const { handleExceptions } = require('../../middleware/errors.js')
const { loadConfigs } = require('../../configurations/ochestrator.js')

async function collectTAPropertyUrls (req, res) {
  await ensureFilesExist()

  clearStopSignal()
  // load configurations from local config file
  const configs_ = await handleExceptions(loadConfigs)()

  const limiter_from_configs = configs_.regional_property_total_count
  const use_proxy_config = configs_.use_proxy

  let use_proxy
  let limiter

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

  await appendPropertyUrlData(false, {}, true)

  let isNewBrowserNeeded = true
  let pageInterval = 30
  let currentPage = 0
  let concurrency = 5
  let pagesToProcessPerInterval = 6
  let totalSearchResultCount = Infinity

  const baseUrlContent = await getBaseUrls('ta_regionalEndpoint.txt')

  if (!baseUrlContent) {
    devLogger(`baseUrl could not be found!`, 'warn')
    return {
      isDone: false,
      isContentPageAvailable: false,
      error: 'regional baseUrl could not be found!'
    }
  }

  const { baseUrl, regionName } = computeBaseUrl(
    baseUrlContent,
    final_url_index
  )

  devLogger(`Extracting property urls from ${baseUrl} in ${regionName}`)

  if (!baseUrl) {
    devLogger('unable to retrieve baseUrl from <computeBaseUrl>', 'warn')
    return {
      isDone: false,
      isContentPageAvailable: false,
      error: 'no valid baseUrl found!'
    }
  }

  const browser = await setupBrowserWithProxy(use_proxy, isNewBrowserNeeded)

  try {
    const { default: PQueue } = await import('p-queue')

    const queue = new PQueue({ concurrency })
    devLogger('processing page: 1', 'info')

    const page = await browser.newPage()
    await page.setExtraHTTPHeaders(getTAUrlHeaders)

    devLogger(`\n\n> next page: ${baseUrl}`, 'info')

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

    // extract property urls
    const propertyUrls = extractPropertyUrls($, [
      'div.WTWEM.w._Z',
      '.EJmPL._T.e.bADWL._T.PnJDh .NXAUb._T',
      'div[data-automation="hotel-card-title"]',
      'div.biGQs._P.pZUbB.hmDzD'
    ])

    devLogger(`URLs processed: ${propertyUrls.length}`, 'info')

    if (propertyUrls.length > 0) {
      const uniqueUrlSet = new Set(propertyUrls)
      const uniqueUrlArray = [...uniqueUrlSet]
      const urlsToAppend = uniqueUrlArray.join(',\n')

      if (urlsToAppend.trim()) {
        await appendPropertyUrlData(
          false,
          { processData: true, data: urlsToAppend },
          false
        )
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

            const propertyUrls = extractPropertyUrls($, [
              'div.WTWEM.w._Z',
              '.EJmPL._T.e.bADWL._T.PnJDh .NXAUb._T',
              'div[data-automation="hotel-card-title"]',
              'div.biGQs._P.pZUbB.hmDzD'
            ])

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
              await appendPropertyUrlData(
                false,
                { processData: true, data: urlsToAppend },
                false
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

    const collectedUrls = await appendPropertyUrlData(true, {}, false)

    devLogger(`Collected URLs: ${collectedUrls.length}`, 'info')

    return collectedUrls.length
      ? { error: false, isDone: true, data: collectedUrls }
      : { error: true, isDone: false, data: [] }
  } catch (error) {
    const frameErrorResult = handleFrameDetachError(error)

    if (frameErrorResult) return frameErrorResult

    devLogger(`${error.message}`, 'error')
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
async function getBaseUrls (filePath) {
  if (!filePath)
    throw new Error(
      'baseUrl file path required | Expected 1 argument, received null'
    )
  try {
    const content = await fsPromises.readFile(`localData/${filePath}`, 'utf-8')
    return content ? content : null
  } catch (e) {
    devLogger(`Could not get baseUrls content | ${e}`, 'error')
  }
}
async function appendPropertyUrlData (
  read_data = false,
  { processData = false, data = '' } = {},
  trunc_file = false
) {
  try {
    const filepath = `localData/ta_endpoints.txt`
    if (!filepath || filepath == undefined)
      throw new Error(
        'error in <appendPropertyUrlData>, filepath returned null '
      )

    if (read_data) {
      const data_string = await fsPromises.readFile(filepath, 'utf-8')
      const filtered_data = data_string.split('\n').filter(Boolean)
      devLogger(`URL file object count: ${filtered_data.length}`, 'info')
      return filtered_data
    }

    if (trunc_file) {
      devLogger(`Preparing file ${filepath} for writes...`, 'info')
      await fsPromises.truncate(filepath, 0)
      devLogger(`File ready`, 'info')
      return
    }

    if (processData && data !== '') {
      await fsPromises.appendFile(filepath, data, 'utf-8')
      devLogger(`Data appended to file ${filepath} successfully.`, 'info')
    } else {
      devLogger(`No data processed for file ${filepath}`, 'info')
    }

    return true
  } catch (error) {
    devLogger(
      `Failed to append data to file ${filepath}: ${error.message}`,
      'error'
    )
    return false
  }
}
function extractPropertyUrls ($, elementSelectors) {
  const propertyUrls = new Set()
  try {
    const extractHref = elements => {
      let foundUrl = false
      elements.each((index, element) => {
        const anchorElement = $(element).find('a')
        if (anchorElement.length) {
          const url = anchorElement.attr('href')
          if (url && url.startsWith('/Hotel_Review')) {
            propertyUrls.add(`https://www.tripadvisor.com${url}`)
            foundUrl = true
          }
        }
      })
      return foundUrl
    }

    for (const selector of elementSelectors) {
      const elements = $(selector)
      if (elements.length) {
        if (extractHref(elements)) {
          break
        }
      }
    }
  } catch (error) {
    devLogger(
      `Error extracting property urls in <extractPropertyUrls>: ${error.message}`,
      'error'
    )
  }
  return propertyUrls.size > 0 ? Array.from(propertyUrls) : []
}
function computeBaseUrl (baseUrlContent, final_url_index = null) {
  try {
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

      // Extract regionName from baseUrl
      if (baseUrl) {
        const urlPattern =
          /^https:\/\/www\.tripadvisor\.com\/Hotels-g\d+-([^-]+)(?:-[^-]+)?-Hotels\.html$/
        const match = baseUrl.match(urlPattern)
        if (match) {
          let regionName = match[1]
          regionName = regionName.replace(/-/g, '_')
          regionName = `${regionName}_region_set_group`.toLowerCase()
          return { baseUrl, regionName }
        } else {
          return { baseUrl, regionName: 'filtered_group' }
        }
      }
    }
    return { baseUrl: null, regionName: null }
  } catch (error) {
    logger(`Error in <computeBaseUrl> func: ${error.message}`, 'error')
    throw error
  }
}
module.exports = { collectTAPropertyUrls }
