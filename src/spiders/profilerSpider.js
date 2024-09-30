const cheerio = require('cheerio')
const PQueuePromise = import('p-queue')
const os = require('os')

const { toolRegistry } = require('../../tools/toolRegistry.js')
const {
  loadEndpoints,
  handleScreenshots,
  generateUUID,
  pageNavigator,
  ensureFilesExist,
  handleFrameDetachError
} = toolRegistry

const { logger, devLogger } = require('../../middleware/loggers.js')

const {
  setupBrowserWithProxy,
  shouldStop,
  clearStopSignal
} = require('../proxy/proxy.js')
const { saveData } = require('../storage/storageHandler.js')
const { handleExceptions } = require('../../middleware/errors.js')
const { loadConfigs } = require('../../configurations/ochestrator.js')
const { Pacer } = require('../../middleware/pacer.js')

const {
  findTotal,
  hasAmenity,
  cleanUpFAQs,
  extractHotelId,
  scriptProcessor,
  PropertyExternalId,
  extractRoomType,
  extractLanguages,
  generateTimestamp,
  extractPriceRange,
  bluePrintAmenities,
  extractSubratings,
  extractRankingInfo,
  parseRankingString,
  extractRoomFeatures,
  objectDataValidator,
  extractGeolocationId,
  getMainContentScript,
  reviewSummaryOverview,
  getTravelerChoiceAward,
  extractReviewCategories,
  extarctPropertyAmenities,
  filterAvailableAmenities,
  currentPropertyUnderProcession
} = require('../utils/utilities.js').utilityRegistry

const { HEADERS } = require('../../headers/headers.js')
const enrichedHeaders = require('../../middleware/prepUtils.js')
const { singleTA_propertyHeaders } = enrichedHeaders(HEADERS)

const maxRetryAttempts = 3

// MAIN HANDLER
async function collectSingleTripAdvisorData (req, res) {
  await ensureFilesExist()
  clearStopSignal()

  const configs_ = await handleExceptions(loadConfigs)()
  const { profile_count_depth, use_proxy, stop_crawling_in } = configs_

  const openBrowsers = []
  let isNewBrowserNeeded = true
  let depth = profile_count_depth

  const setBackoff = new Pacer(100, stop_crawling_in)

  try {
    const { data, profiles_file_path: propertyFilePath } = await loadEndpoints(
      true
    )

    let urlArray = data
      .split(',')
      .map(url => url.trim())
      .filter(Boolean)

    if (urlArray.length === 0) {
      throw new Error('No valid URLs found in the file.')
    }

    if (depth !== null && depth !== undefined) {
      const depthInt = parseInt(depth, 10)
      if (!isNaN(depthInt) && depthInt > 0) {
        urlArray = urlArray.slice(0, depthInt)
      }
    }

    const PQueue = (await PQueuePromise).default
    const customConcurrency = getDynamicConcurrency()
    const pagesPerInterval = getDynamicPagesPerInterval()
    const queue = new PQueue({ concurrency: customConcurrency })

    for (let i = 0; i < urlArray.length; i += pagesPerInterval) {
      if (shouldStop()) {
        devLogger('Process stopped', 'info')
        res.status(200).json({
          status: 'incomplete',
          isDone: false,
          message: 'Crawling process exited early - STOP signal accepted'
        })

        return { isStop: true }
      }

      const batchUrls = urlArray.slice(i, i + pagesPerInterval)

      await queue.add(async () => {
        const browser = await setupBrowserWithProxy(
          use_proxy,
          isNewBrowserNeeded
        )

        if (!browser) {
          devLogger(
            `Failed to setup browser. Skipping URLs: ${batchUrls}`,
            'error'
          )
          return
        }

        openBrowsers.push(browser)

        try {
          await Promise.all(
            batchUrls.map(async url => {
              currentPropertyUnderProcession(url)

              const page = await browser.newPage()
              await page.setExtraHTTPHeaders(singleTA_propertyHeaders)

              const result = await processPageWithBrowser(
                page,
                browser,
                url,
                propertyFilePath,
                configs_
              )

              await setBackoff.incrementPage(page)

              if (result && result.success) {
                logger(`Profile: (${url}) collected`, 'info')
              } else {
                logger(`Failed: (${url}) could not be collected`, 'info')
              }
            })
          )

          if (!isNewBrowserNeeded) {
            isNewBrowserNeeded = true
            devLogger('Launching new browser...', 'info')
          }
        } finally {
          if (isNewBrowserNeeded) {
            await browser.close()
            openBrowsers.shift()
            devLogger(`Closed browsers: >>${openBrowsers.length}<<`, 'info')
          }
        }
      })
    }

    await queue.onIdle()

    logger('Request processing completed.', 'info')

    return {
      status: 'success',
      message: 'All profiles have been collected and saved'
    }
  } catch (error) {
    await closeBrowsers(openBrowsers)
    let msg = 'Cannot destructure property'
    if (error instanceof TypeError && error.message.includes(msg)) {
      logger(
        `request failed. Check localData/ta_endpoints.txt and make sure endpoints are available`,
        'warn'
      )
      return null
    }

    devLogger(error.message, 'error')
    return {
      status: 'error',
      message: error?.message
    }
  }
}
// PAGE PROCESSOR
async function processPageWithBrowser (
  page,
  browser,
  property_url,
  propertyFilePath,
  configuration,
  retryAttempt = 0
) {
  try {
    const { save_to_fs, save_to_cloud, save_to_db } = configuration

    const response = await pageNavigator(page, property_url)
    const statusCode = response.status()

    if (statusCode === 403) {
      await handleScreenshots(page, 'blocked')
      devLogger(
        `CAPTCHA detected or you have been blocked by the client.`,
        'warn'
      )
      return
    }

    await page.waitForSelector('html')

    const responseHTML = await page.content()
    const parsedData = await parseTAPropertyHTML(responseHTML)

    if (!parsedData || !parsedData.success) {
      if (retryAttempt < maxRetryAttempts) {
        const regex = /-g(\d+)-d(\d+)-/
        const match = property_url.match(regex)
        let extractedPart = ''
        if (match) {
          extractedPart = `g${match[1]}-d${match[2]}` || property_url
        }

        devLogger(
          `Retry ${
            retryAttempt + 1
          }: Failed to parse data for (${extractedPart})`,
          'warn'
        )
        return processPageWithBrowser(
          page,
          browser,
          property_url,
          propertyFilePath,
          configuration,
          retryAttempt + 1
        )
      } else {
        devLogger(`Max retries reached for: ${property_url}.`, 'info')
        return { success: false }
      }
    }
    // Validate profile object
    const validObject = await objectDataValidator(parsedData.data)

    if (!validObject)
      return logger(
        `Invalid Object! Object missing mandatory fields. See details in logs/invalidObjectData.log`,
        'error'
      )
    // Save to GCS(cloud) OR fs OR database
    await saveData(validObject, propertyFilePath, [
      save_to_fs,
      save_to_cloud,
      save_to_db
    ])

    return { success: true }
  } catch (e) {
    if (e.name === 'TimeoutError') await handleScreenshots(page, 'captcha')

    const frameErrorResult = handleFrameDetachError(e)

    if (frameErrorResult) {
      frameErrorResult.success = false
      return frameErrorResult
    }

    devLogger(`Error processing ${property_url}: ${e.message}`, 'info')
    return { success: false }
  }
}
// ==== BROWSER CLOSING HANDLER ========
async function closeBrowsers (openBrowsers) {
  await Promise.all(openBrowsers.map(browser => browser.close()))
  openBrowsers.length = 0
}
function getDynamicConcurrency () {
  const cpuCount = os.cpus().length
  const memoryAvailable = os.totalmem() / (1024 * 1024 * 1024)
  let concurrency = 10

  if (cpuCount >= 8 && memoryAvailable > 16) {
    concurrency = 30
  } else if (cpuCount >= 4 && memoryAvailable > 8) {
    concurrency = 20
  } else {
    concurrency = 10
  }

  return concurrency
}
// Higher pages count processing with higher CPU count
function getDynamicPagesPerInterval () {
  const cpuCount = os.cpus().length
  return cpuCount >= 8 ? 15 : 10
}
// ==== PARSERS ========
async function parseTAPropertyHTML (element) {
  try {
    const $ = cheerio.load(element)
    const head = $('head')
    const main = $('#MAIN')
    const location_tab = $('#LOCATION')
    const about_tab = $('#ABOUT_TAB')
    const propertyName = $('#HEADING').text().trim()
    const tabOverview = $('#OVERVIEW_SUBSECTION div')
    //mischellenious
    const mischellenious = await getMainContentScript('body', $)
    // review Sammery Overview
    const reviewSummery = reviewSummaryOverview($)
    // review total
    const reviewTotal2 = findTotal(head, $)
    // traveler choice award
    const travelerChoiceAward = getTravelerChoiceAward($)
    //price range
    const priceRangeString = $(tabOverview)
      .find('div:contains("PRICE RANGE")')
      .next()
      .text()
      .trim()
    const priceRangeRegex = /\$(\d+)\s*-\s*\$(\d+)\s*\(Based on (.*?)\)/
    const priceRangeObject = extractPriceRange(
      priceRangeString,
      priceRangeRegex
    )
    //currently known as
    const currentNikname = $(tabOverview)
      .find('div:contains("ALSO KNOWN AS")')
      .next()
      .text()
      .trim()
    //previously known as
    const previousNikname =
      $(tabOverview)
        .find('div:contains("ALSO KNOWN AS")')
        .next()
        .text()
        .trim() || null
    //rooms
    const numberOfRooms =
      $(tabOverview)
        .find('div:contains("NUMBER OF ROOMS")')
        .next()
        .text()
        .trim() || null
    const Number_of_Rooms_ = parseInt(numberOfRooms)
    //meta description
    const metaDescription =
      $(head).find('meta[name="description"]').attr('content') || null

    const metaBaseUrl =
      $(head).find('link[rel="canonical"]').attr('href') || null
    const baseURL = mischellenious?.regionalEndpoint || metaBaseUrl || null
    const metapropertyUrl =
      $(head).find('meta[property="og:url"]').attr('content') || null
    //description
    const propertyDescription1 = $(about_tab)
      .find('div.ssr-init-26f div._T.FKffI div:first')
      .text()
      .trim()
    const propertyDescription2 = $(about_tab).find('div.fIrGe._T').text().trim()
    let propertyDescription = null
    if (propertyDescription1) {
      propertyDescription = propertyDescription1
    } else if (propertyDescription2) {
      propertyDescription = propertyDescription2
    }

    const gelocationID1 = extractGeolocationId(baseURL)
    const gelocationID2 = extractGeolocationId(metapropertyUrl)

    let gelocationID = null

    if (gelocationID1) {
      gelocationID = parseFloat(gelocationID1)
    } else if (gelocationID2) {
      gelocationID = parseFloat(gelocationID2)
    }

    //rating
    const starRating1 = $('div.grdwI.P span').first().text().trim()
    const starRating2 = $('span.kJyXc.P').first().text().trim()

    let starRating = null

    // Parse the first found star rating that is not an empty string
    if (starRating1) {
      starRating = parseInt(starRating1)
    } else if (starRating2) {
      starRating = parseInt(starRating2)
    }

    // Handle cases where star rating cannot be parsed
    if (isNaN(starRating)) {
      starRating = null
    }
    //amenities
    const propAmenities = $(about_tab).find(
      'div:contains("Property amenities")'
    )
    const amenityCount = $(propAmenities)
      .next()
      .find('div.gFttI.f.ME.Ci.H3._c')?.length

    const property_amenities = extarctPropertyAmenities(propAmenities, $)
    const availableAmenities = filterAvailableAmenities(
      property_amenities.amenityObject,
      hasAmenity
    )

    const blueprint_amenities = await bluePrintAmenities(availableAmenities, $)

    //room feature
    const roomFeartures = $(about_tab).find('div:contains("Room features")')
    const roomFeatureCount = $(roomFeartures)
      .next()
      .find('div.gFttI.f.ME.Ci.H3._c')?.length

    const room_features = extractRoomFeatures(roomFeartures, $)
    //room type
    const roomTypes = $(about_tab).find('div:contains("Room types")')
    const room_types = extractRoomType(roomTypes, $)

    //ranking
    const rankingString = $(element).find('span.Ci._R.S4.H3.MD').text().trim()
    const rankingObject = parseRankingString(rankingString)
    const rankingObject2 = extractRankingInfo(mischellenious.rankingString)

    //subratings
    const _subRatings_ = $(about_tab).find('div.tRIJU > .RZjkd')
    const subratings = extractSubratings(_subRatings_, $)
    //review categories
    const _review_category_ = $(main).find(
      '#hrReviewFilters:first div.ui_column:first'
    )
    const reviewObject = extractReviewCategories(_review_category_, $)
    //languages
    const languageContainer = $('div.MTDER:contains("Languages Spoken")')
    const languageText = languageContainer.next('div').text().trim() || null
    const languages = extractLanguages(languageText)

    //address
    const contactDetailsContainer = $(location_tab).find('.ui_columns').last()
    const contactAnchor = $(contactDetailsContainer).find('.ui_column:eq(0)')
    const propertyAddress =
      $(contactAnchor).find('.gZwVG:eq(0) span:eq(1) span').text() || null

    const locationIdentifier = extractHotelId(metaBaseUrl)
    //faq
    const faqs = scriptProcessor(element, 'FAQPage', $)
    const FAQs = cleanUpFAQs(faqs)
    let business = {}
    let acceptedAnswers = []

    if (FAQs && FAQs?.length > 0) {
      business.FAQs = FAQs[0]
      acceptedAnswers = FAQs[0].map(faq => faq.acceptedAnswer.trim())
    }
    //contact
    const phone_value =
      mischellenious.contact.formated || mischellenious.contact.row
    const accommodation_type = (
      mischellenious.accommodationType || ''
    ).toLowerCase()

    let cordinatesObject = mischellenious.Cordinates
    const hotelExternalId = PropertyExternalId(
      metapropertyUrl,
      cordinatesObject
    )

    const dataObject = {
      UUID: generateUUID(),
      Property_External_ID: hotelExternalId,
      SFDC_ID: null,
      Hotel_Id: null,
      Hotel_Name:
        propertyName || (mischellenious.brand && mischellenious.brand) || null,
      Accounter_ID: locationIdentifier || null,
      SFDC_Account_Name: null,
      City:
        mischellenious.city ||
        mischellenious.mainDressObj?.cityAlt ||
        mischellenious.city2 ||
        mischellenious.placeDetails.Place_Details_Town,
      Country:
        mischellenious.country || mischellenious.mainDressObj?.countryAlt,
      State: mischellenious.state || mischellenious.mainDressObj?.stateAlt,
      Street: mischellenious.street1 || mischellenious.mainDressObj?.streetAlt,
      Postal_Code:
        mischellenious?.postalCode ||
        mischellenious.mainDressObj.postalCode ||
        propertyAddress,
      Continent: mischellenious.mainDressObj.continentAlt,
      Accommodation_Type: accommodation_type || null,
      Number_of_Rooms: Number_of_Rooms_,
      Star_Rating: starRating,
      Total_Number_of_Reviews:
        (mischellenious.reviewTotal && mischellenious.reviewTotal) ||
        reviewTotal2 ||
        null,
      Place_Details: mischellenious.placeDetails,
      Hotel_Description: propertyDescription || null,
      Phone_Number: phone_value || null,
      Near_By_Airport: mischellenious.nearbyAirport,
      Geolocation_Id: mischellenious.geoId || gelocationID,
      Location_Identifier: locationIdentifier,
      Brand_Name:
        (mischellenious.brand && mischellenious.brand) || propertyName,
      Sub_Brand_Name: mischellenious.subBrand,
      Coordinates: cordinatesObject,
      Languages: languages,
      Property_Services: {
        Amenity_Count: (amenityCount && amenityCount) || null,
        Room_Feature_Count: (roomFeatureCount && roomFeatureCount) || null,
        Available_Room_Features:
          (availableAmenities?.length && availableAmenities.length) || null,
        Amenities: blueprint_amenities || null,
        Room_Features:
          (room_features?.hasOwnProperty('roomFeatureObject') &&
            room_features.roomFeatureObject) ||
          null,
        Room_Types: (room_types?.length && room_types) || null
      },
      Property_Styles:
        (mischellenious?.stylesArrayMatches.length &&
          mischellenious.stylesArrayMatches) ||
        null,
      Subratings: (subratings && subratings) || null,
      Number_of_Excellent_Reviews: reviewObject.Number_of_Excellent_Reviews,
      Number_of_Very_Good_Reviews: reviewObject.Number_of_Very_Good_Reviews,
      Number_of_Average_Reviews: reviewObject.Number_of_Average_Reviews,
      Number_of_Poor_Reviews: reviewObject.Number_of_Poor_Reviews,
      Number_of_Terrible_Reviews: reviewObject.Number_of_Terrible_Reviews,
      Currency: mischellenious.currencyName,
      Higher_Price_Range: priceRangeObject?.highestRate,
      Lower_Price_Range: priceRangeObject?.lowestRate,
      Average_Price_Range: priceRangeObject?.averageRate,
      Average_Price_Based_On: priceRangeObject?.basedOn,
      Property_Ranking: rankingObject || rankingObject2,
      Ranking_String: mischellenious.rankingString,
      Meta_Description: metaDescription,
      Has_Traveler_Choice_Award:
        (travelerChoiceAward && travelerChoiceAward) || false,
      Full_Address: mischellenious.fillAddress || propertyAddress,
      Known_As: currentNikname || propertyName || null,
      FAQs: (acceptedAnswers?.length && acceptedAnswers) || null,
      Review_Summary: mischellenious.reviewSummery,
      Review_Summary_Overview: (reviewSummery?.length && reviewSummery) || null,
      Formerly_Known_As: previousNikname || null,
      URL: metapropertyUrl,
      Regional_Base_URL: baseURL,
      Created_Date: generateTimestamp(),
      Updated_Date: generateTimestamp()
    }
    return { success: true, data: dataObject }
  } catch (e) {
    let msg1 = `Cannot read properties of null (reading 'match')`
    if (e.message.includes(msg1)) return null

    logger(e.message, 'warning')
  }
}

module.exports = { collectSingleTripAdvisorData }
