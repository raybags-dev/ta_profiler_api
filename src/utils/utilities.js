const fs = require('fs')
const axios = require('axios')
const { createWriteStream } = fs
const similarityCheck = require('string-similarity')

const { logger, devLogger } = require('../../middleware/loggers.js')

const utilityRegistry = {
  PropertyExternalId: function (url, cordinatesObject) {
    try {
      if (!cordinatesObject) throw new Error('cordinatesObject required!')
      if (!url) throw new Error('URL is missing...')

      if (cordinatesObject) {
        const { Latitude, Longitude } = cordinatesObject

        const regex = /-g(\d+)-d(\d+)-Reviews-(.*?)(?=\.html)/
        const match = url.match(regex)

        if (match && match.length === 4) {
          const [, locationId, hotelId, hotelName] = match
          const formattedHotelName = hotelName
            ?.replace(/_/g, '')
            .replace(/-/g, '')

          // Generate unique identifier from latitude and longitude
          const cleanLatitude = Latitude.toString().replace(/[^0-9]/g, '')
          const cleanLongitude = Longitude.toString().replace(/[^0-9]/g, '')
          const uniqueIdentifier = `${cleanLatitude}${cleanLongitude}`

          // Incorporate unique identifier into hotelIdString
          let hotelIdString =
            `${locationId}${hotelId}${uniqueIdentifier}${formattedHotelName}`.toLowerCase()

          return hotelIdString.substring(0, 45)
        } else {
          throw new Error('Hotel Id could not be extracted')
        }
      }
    } catch (e) {
      devLogger(e.message, 'error')
      throw e
    }
  },
  getLocationDetails: async function (latitude, longitude) {
    if (
      isNaN(latitude) ||
      isNaN(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      devLogger('Invalid latitude or longitude values provided', 'error')
      return null
    }

    const apiUrl = `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`

    try {
      if (!latitude || !longitude) return

      const response = await axios.get(apiUrl, {
        headers: {
          'User-Agent': 'EnrichProfileData',
          'Content-Type': 'application/json',
          'Accept-Encoding': 'gzip, compress, deflate, br'
        }
      })

      if (response.status === 200) {
        const place_data = {
          Display_Name: response.data?.display_name,
          Details: response.data?.address
        }
        let results = this.flattenObject(place_data)
        return results
      } else {
        let resCode = response.status == 400
        if (resCode)
          return devLogger(
            `request to <nominatim> failed with status code: ${response.status}`
          )
        return null
      }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        devLogger(
          `Error in <getLocationDetails>: location details unavailable`,
          'warn'
        )
        return null
      }
      devLogger(`Error: ${error} `, 'warn')
      return null
    }
  },
  flattenObject: function (obj) {
    const result = {}

    function flattenRecursively (obj, prefix = '') {
      for (const key in obj) {
        if (typeof obj[key] === 'object' && obj[key] !== null) {
          flattenRecursively(obj[key], prefix)
        } else {
          result[prefix + key.charAt(0).toUpperCase() + key.slice(1)] = obj[key]
        }
      }
    }

    flattenRecursively(obj, 'Place_Details_')
    return result
  },
  decodeEncodedString: function (encodedString) {
    try {
      const decodedString = decodeURIComponent(encodedString)
      const onceEscaped = decodedString.replace(/\\{2}/g, '\\')
      const finalString = onceEscaped.replace(/\\\\/g, '\\')

      return finalString
    } catch (error) {
      devLogger(`Error decoding string: ${error.message}`, 'error')
      return encodedString
    }
  },
  objectDataValidator: async function (obj) {
    const logFilePath = 'logs/invalidUrls.log'
    const invalidObjectDataFilePath = 'logs/invalidObjectData.log'

    if (
      !obj.Property_External_ID ||
      !obj.Hotel_Name ||
      !obj.Accounter_ID ||
      (!obj.Coordinates.Latitude && !obj.Coordinates.Longitude)
    ) {
      try {
        const urlLogFile = createWriteStream(logFilePath, { flags: 'a' })
        const invalidObjectDataFile = createWriteStream(
          invalidObjectDataFilePath,
          { flags: 'a' }
        )

        urlLogFile.write(
          `{\n state: 'Invalid',\n uuid: ${JSON.stringify(
            obj.UUID
          )},\n propertyName: ${JSON.stringify(obj.Hotel_Name)},\n url: "${
            obj.URL
          }" \n },\n`
        )
        invalidObjectDataFile.write(`${JSON.stringify(obj)},\n\n`)

        urlLogFile.end()
        invalidObjectDataFile.end()

        logger(
          `Validation Error: \n -  Object with accountID < ${obj.Accounter_ID} > has failed validation test.`,
          'warn'
        )
      } catch (error) {
        devLogger(`Error logging URL: ${error.message}`, 'error')
      }
      return null
    } else {
      return obj
    }
  },
  extractAddressInfo: async function (htmlString) {
    try {
      const fullAddressRegexp =
        /\\"localizedStreetAddress\\":\{\\"fullAddress\\":\\"([^,]*),([^,]*),([^,]*)\\"/
      const countryRegExpAlt =
        /\\"placeType\\":\\"COUNTRY\\",\\"name\\":\\"([^\"]*)\\"/
      const continentRegExpAlt =
        /\\"placeType\\":\\"CONTINENT\\",\\"name\\":\\"([^\"]*)\\"/

      const stateRegExpAlt =
        /\\"placeType\\":\\"STATE\\",\\"name\\":\\"([^\"]*)\\"/

      //** regexp for non-us countries  */
      const otherAddressRegexp =
        /\\"localizedStreetAddress\\":\{\\"fullAddress\\":\\"([^\"]*)\\"/
      const otherStateDistrictRegexp =
        /\\"placeType\\":\\"DISTRICT\\",\\"name\\":\\"([^\"]*)\\"/

      const otherCountryAltRegexp = /":\\"NATION\\",\\"([^\"]*)\\"/
      const otherCityAltRegexp =
        /\\"placeType\\":\\"CITY\\",\\"name\\":\\"([^\"]*)\\"/
      const postalCodeAltRegexp =
        /\\"localizedStreetAddress\\":\{\\"fullAddress\\":\\"([^\"]*)\\"/

      const fullAddressRegexpMatch = htmlString?.match(fullAddressRegexp)
      const countryMatchAlt = htmlString?.match(countryRegExpAlt)
      const continentMatchAlt = htmlString?.match(continentRegExpAlt)
      const stateAltMatch = htmlString?.match(stateRegExpAlt)

      const otherAddressMatch = htmlString?.match(otherAddressRegexp)
      const otherStateDistrictMatch = htmlString?.match(
        otherStateDistrictRegexp
      )
      const otherCountryAltMatch = htmlString?.match(otherCountryAltRegexp)
      const otherCityAltMatch = htmlString?.match(otherCityAltRegexp)
      const postalCodeAltMatch = htmlString?.match(postalCodeAltRegexp)

      const mainDressObj = {}

      const country =
        countryMatchAlt && countryMatchAlt[1] ? countryMatchAlt[1] : null
      const continent =
        continentMatchAlt && continentMatchAlt[1] ? continentMatchAlt[1] : null
      const state = stateAltMatch && stateAltMatch[1] ? stateAltMatch[1] : null

      const otherAddress =
        otherAddressMatch && otherAddressMatch[1] ? otherAddressMatch[1] : null

      const otherStateDistrict =
        otherStateDistrictMatch && otherStateDistrictMatch[1]
          ? otherStateDistrictMatch[1]
          : null

      const otherCountryAlt =
        otherCountryAltMatch && otherCountryAltMatch[1]
          ? otherCountryAltMatch[1]
          : null

      const otherCityAlt =
        otherCityAltMatch && otherCityAltMatch[1] ? otherCityAltMatch[1] : null

      const postalCodeAlt =
        postalCodeAltMatch && postalCodeAltMatch[1]
          ? postalCodeAltMatch[1]
          : null

      if (country?.toLowerCase() === 'united states') {
        const countryAlt = 'United States'
        const continentAlt = continent || ''
        const stateMatchAlt = state

        mainDressObj.streetAlt = fullAddressRegexpMatch[1]
        mainDressObj.cityAlt = fullAddressRegexpMatch[2]?.match(/\\\"}/)
          ? otherCityAlt
          : fullAddressRegexpMatch[2]?.trim()

        mainDressObj.postalCode = fullAddressRegexpMatch[3]?.match(/[{\[]/)
          ? otherAddress?.trim()
          : fullAddressRegexpMatch[3]?.trim()
        mainDressObj.countryAlt = countryAlt || null
        mainDressObj.stateAlt = stateMatchAlt || null
        mainDressObj.continentAlt = continentAlt || null
        return mainDressObj
      }

      const countryAlt = country?.trim() || otherCountryAlt?.trim()
      const continentAlt = continent?.trim()
      const stateMatchAlt = otherStateDistrict?.trim()

      mainDressObj.streetAlt = otherAddress?.trim() || null
      mainDressObj.cityAlt = otherCityAlt || null
      mainDressObj.postalCode = extractPostalCode(postalCodeAlt) || null
      mainDressObj.countryAlt =
        countryAlt?.trim() || otherCountryAlt?.trim() || null
      mainDressObj.stateAlt = stateMatchAlt || null
      mainDressObj.continentAlt = continentAlt?.trim() || null

      function extractPostalCode (str) {
        if (!str) return null
        const parts = str?.split(',').map(part => part.trim())
        return parts?.length > 1 ? parts[1] : null
      }
      return mainDressObj
    } catch (e) {
      devLogger(e.message, 'warn')
      return null
    }
  },
  extractGeolocationId: function (url) {
    const regex = /-g(\d+)-/
    const match = url.match(regex)
    if (match && match[1]) return match[1]
    return null
  },
  getTravelerChoiceAward: function ($) {
    const awardTextDiv = $('div.P').text().trim()
    return awardTextDiv && awardTextDiv.includes(`Travelers' Choice`)
  },
  findTotal: function (htmlString, $) {
    const description1 = $('meta[name="description"]').attr('content')
    const description2 = $('meta[property="og:description"]').attr('content')

    const description = (description1 && description1) || description2

    const match = description?.match(/See (\d{1,3}(,\d{3})*) traveler reviews/)

    if (match && match[1]) {
      let totalReviews = match[1]
      totalReviews = totalReviews.replace(/,/g, '')
      return parseInt(totalReviews, 10)
    }
    return null
  },
  reviewSummaryOverview: function ($) {
    const results = []

    const parentDivs = $('div.XdKoR > div.zQDwR')

    parentDivs.each((index, element) => {
      const div = $(element)
      const category = div.find('.biGQs').text().trim()
      const value = div.find('.fOtGX').text().trim()

      const categoryParts = category.split(/(?=[A-Z])/)

      const summaryObj = {}
      summaryObj[categoryParts[0]] = value
      results.push(summaryObj)
    })

    return results
  },
  getMainContentScript: async function (selector, $) {
    if (!selector) return
    try {
      let scriptText = $(selector).html()

      const regExp = scriptText.match(
        /<script\s+async=""\s+src="data:text\/javascript,([^"]+)"><\/script>/
      )
      const target_string = regExp && regExp[1] ? regExp[1] : 'nothing found'
      const decodedString = await this.decodeEncodedString(target_string)
      scriptText = decodedString
      // await fs.writeFile('localData/ta_collected_profiles.txt', scriptText)

      const accommodationTypeRegexp = /\\"accommodationType\\":\\"([^"]*)\\"/

      const displayPhoneRegex = /\\"displayPhone\\":\\"([^"]*)\\"/
      const rawPhoneRegex = /\\"rawPhone\\":\\"([^"]*)\\"/
      const nearbyairportregexp = /\\"locationName\\":\\"([^"]*)\\"/
      const nameAddressregexp = /,"Detail","([^"]*)",/
      const geoIdregexp = /\{"geoId":(\d+),"/
      const hotelIdregexp = /\{"hotelId":(\d+),"/

      const currencyReexp = /"preferences":\{"currency":"([^"]*)/

      const regionalEndpointRegexp =
        /\{\\"locationId\\":\d+,\\"hotelsUrl\\":\\"([^"]*)\\"/

      const reviewSummeryRegex =
        /\{\\"overallSummary\\":\{\\"summaryText\\":\\"([^"]*)\\"/

      const cordinatesRegexp =
        /\\"latitude\\":(-?\d+\.\d+),\\"longitude\\":(-?\d+\.\d+),/

      const streetAddressRegexp =
        /\\"streetAddress\\":\{\\"fullAddress\\":\\"([^"]*)\\"\}/

      const reviewTotalRegexp = /{\\"reviewSummary\\":\{\\"count\\":(\d+),\\"/

      const accountNameRegexp1 = /,"Detail","([^"]*)-\d+/
      const accountNameRegexp2 = /"h1":"([^"]*)"/

      const styleRegexp = /tagName\\":\\"([^\\"]*)\\"/g

      const fillAddressRegexp = /{\\"fullAddress\\":\\"([^"]*)\\"/

      const cityRegexp = /\{\\"city\\":\\"([^"]*)\\"/
      const countryRegexp = /\\"country\\":\\"([^"]*)\\"/
      const stateRegexp = /\\"state\\":\\"([^"]*)\\"/
      const postalCodeRegexp = /\\"postalCode\\":\\"([^"]*)\\"/
      const street1Regexp = /\\"street1\\":\\"([^"]*)\\"/
      const street2Regexp = /\\"street2\\":\\"([^"]*)\\"/

      const rankingStringRegexp =
        /"localizedCategoryPopIndexString\\":\\"([^"]*)\\"/

      const brandRegexp = /\\"brand\\":\\"([^"]*)\\"/
      // const subBrandRegexp = /\\"sub_brand\\":\\"([^"]*)\\"/
      const subBrandRegexp = /\\"sub_brand\\"\},\{\\"value\\":\[\\"([^"]*)\\"/

      const altCityRegExp =
        /\\"placeType\\":\\"REGION\\",\\"name\\":\\"([^"]*)\\"/

      const regionalEndpointMatch = scriptText?.match(regionalEndpointRegexp)

      const cityMatch = scriptText?.match(cityRegexp)
      const altCityMatch = scriptText?.match(altCityRegExp)
      const countryMatch = scriptText?.match(countryRegexp)
      const stateMatch = scriptText?.match(stateRegexp)
      const postalCodeMatch = scriptText?.match(postalCodeRegexp)
      const street1Match = scriptText?.match(street1Regexp)
      const street2Match = scriptText?.match(street2Regexp)

      const currencyMatch = scriptText?.match(currencyReexp)
      const accommodationTypeMatch = scriptText?.match(accommodationTypeRegexp)
      const reviewSummeryMatch = scriptText?.match(reviewSummeryRegex)
      const rankingStringMatch = scriptText?.match(rankingStringRegexp)

      const city = cityMatch && cityMatch[1] ? cityMatch[1] : null
      const city2 = altCityMatch && altCityMatch[1] ? altCityMatch[1] : null
      const country = countryMatch && countryMatch[1] ? countryMatch[1] : null
      const state = stateMatch && stateMatch[1] ? stateMatch[1] : null
      const postalCode =
        postalCodeMatch && postalCodeMatch[1] ? postalCodeMatch[1] : null
      const street1 = street1Match && street1Match[1] ? street1Match[1] : null
      const street2 = street2Match && street2Match[1] ? street2Match[1] : null

      const displayPhoneMatch = scriptText?.match(displayPhoneRegex)
      const rawPhoneMatch = scriptText?.match(rawPhoneRegex)
      const nearbyairportMatch = scriptText?.match(nearbyairportregexp)
      const nameAddressMatch = scriptText?.match(nameAddressregexp)
      const geoIdMatch = scriptText?.match(geoIdregexp)
      const hotelIdMatch = scriptText?.match(hotelIdregexp)
      const cordinatesMatch = scriptText?.match(cordinatesRegexp)
      const streetAddressMatch = scriptText?.match(streetAddressRegexp)

      const reviewTotalMatch = scriptText?.match(reviewTotalRegexp)

      const accountNameMatch1 = scriptText?.match(accountNameRegexp2)
      const accountNameMatch2 = scriptText?.match(accountNameRegexp1)
      const fillAddressMatch = scriptText?.match(fillAddressRegexp)

      const brandMatch = scriptText?.match(brandRegexp)
      const subBrandMatch = scriptText?.match(subBrandRegexp)

      const displayPhone =
        displayPhoneMatch && displayPhoneMatch[1] ? displayPhoneMatch[1] : null
      const rawPhone =
        rawPhoneMatch && rawPhoneMatch[1] ? rawPhoneMatch[1] : null
      const nearbyAirport =
        nearbyairportMatch && nearbyairportMatch[1]
          ? nearbyairportMatch[1]
          : null
      const nameAddress =
        nameAddressMatch && nameAddressMatch[1] ? nameAddressMatch[1] : null
      const geoId = geoIdMatch && geoIdMatch[1] ? parseInt(geoIdMatch[1]) : null
      const hotelId =
        hotelIdMatch && hotelIdMatch[1] ? parseInt(hotelIdMatch[1]) : null

      const latitude =
        cordinatesMatch && cordinatesMatch[1] ? cordinatesMatch[1] : null
      const longitude =
        cordinatesMatch && cordinatesMatch[2] ? cordinatesMatch[2] : null

      // reverse geolocation search | enrich data
      const placeDetails = await this.getLocationDetails(latitude, longitude)

      const streetaddress =
        streetAddressMatch && streetAddressMatch[1]
          ? streetAddressMatch[1]
          : null

      const reviewTotal1 =
        reviewTotalMatch && reviewTotalMatch[1]
          ? parseInt(reviewTotalMatch[1])
          : null

      const reviewTotal = (reviewTotal1 && reviewTotal1) || null

      const accountName1 =
        accountNameMatch1 && accountNameMatch1[1] ? accountNameMatch1[1] : null
      const accountName2 =
        accountNameMatch2 && accountNameMatch2[1] ? accountNameMatch2[1] : null

      const accountName =
        accountName1 && accountName1 ? accountName1 : accountName2

      const fillAddress =
        fillAddressMatch && fillAddressMatch[1] ? fillAddressMatch[1] : null

      const reviewSummery =
        reviewSummeryMatch && reviewSummeryMatch[1]
          ? reviewSummeryMatch[1]
          : null

      const rankingString =
        rankingStringMatch && rankingStringMatch[1]
          ? rankingStringMatch[1]
          : null

      const stylesArrayMatches = []
      let stylesMatch
      while ((stylesMatch = styleRegexp.exec(scriptText)) !== null) {
        stylesArrayMatches.push(stylesMatch[1])
      }

      const accommodationTypeString =
        accommodationTypeMatch && accommodationTypeMatch[1]
          ? accommodationTypeMatch[1]
          : null
      const accommodationType =
        accommodationTypeString &&
        accommodationTypeString.replace('T_', '').trim()

      const brand = brandMatch && brandMatch[1] ? brandMatch[1] : null
      const subBrand =
        subBrandMatch && subBrandMatch[1] ? subBrandMatch[1] : null

      const regionalEndpoint =
        regionalEndpointMatch && regionalEndpointMatch[1]
          ? `https://www.tripadvisor.com${regionalEndpointMatch[1]}`
          : null

      const currencyName =
        currencyMatch && currencyMatch[1] ? currencyMatch[1] : '$'

      const mainDressObj = await this.extractAddressInfo(scriptText)

      const mischellenious = {
        city,
        city2,
        country,
        state,
        postalCode,
        street1,
        street2,
        geoId,
        brand,
        mainDressObj,
        currencyName,
        subBrand,
        hotelId,
        accountName,
        reviewSummery,
        rankingString,
        accommodationType,
        externalPropertyId: `g${geoId}-d${hotelId}`,
        reviewTotal,
        placeDetails,
        contact: {
          formated: displayPhone,
          row: rawPhone
        },
        streetaddress,
        Cordinates: {
          Latitude: parseFloat(latitude),
          Longitude: parseFloat(longitude)
        },
        nearbyAirport,
        nameAddress,
        fillAddress,
        stylesArrayMatches,
        regionalEndpoint
      }
      return mischellenious
    } catch (e) {
      logger(e.message, 'error')
    }
  },
  extractRankingInfo: function (inputString) {
    const modifiedString = inputString?.replace(',', '')
    const regex = /#(\d+) of (\d+) (.+)/
    const match = modifiedString?.match(regex)

    if (match) {
      const localRanking = parseInt(match[1], 10)
      const outOf = parseInt(match[2], 10)
      const region = match[3]

      return {
        Local_Ranking: localRanking,
        Out_Of: outOf,
        Region: region
      }
    } else {
      return null
    }
  },
  cleanUpFAQs: function (mainEntities) {
    if (!mainEntities) return devLogger('missing main-entries array', 'info')
    const deepClean = text => {
      const anchorTagRegex = /<a\b[^>]*>(.*?)<\/a>/g
      const textWithoutAnchors = text.replace(anchorTagRegex, '')
      return textWithoutAnchors
    }
    return mainEntities.map(questions => {
      return questions.map(question => {
        const processedQuestion = {
          Question: question.name || '',
          acceptedAnswer: question.acceptedAnswer
            ? deepClean(question.acceptedAnswer.text) || ''
            : ''
        }
        return processedQuestion
      })
    })
  },
  scriptProcessor: function (element, type, $) {
    try {
      const scriptSelector = 'script[type="application/ld+json"]'
      const allScripts = $(element).find(scriptSelector)

      const matchingScripts = []

      allScripts.each((index, scriptElement) => {
        const jsonString = $(scriptElement).text()
        try {
          const parsedData = JSON.parse(jsonString)
          if (parsedData['@type'] == type && parsedData.mainEntity) {
            matchingScripts.push(parsedData.mainEntity)
          }
          if (parsedData['@type'] == type && parsedData.address) {
            matchingScripts.push(parsedData.address)
          }
        } catch (error) {
          devLogger(
            `Failed to parse JSON in script ${index + 1}: ${jsonString}`,
            'info'
          )
        }
      })

      if (matchingScripts?.length === 0) {
        devLogger(`No valid data found for type: ${type}`, 'warn')
        return null
      }
      return matchingScripts
    } catch (e) {
      logger(e.message, 'warning')
    }
  },
  extractLanguages: function (inputString) {
    const languagesArray = inputString?.split(',').map(lang => lang.trim())

    return languagesArray?.length ? languagesArray : ['English']
  },
  extractReviewCategories: function (anchorEle, $) {
    if (!anchorEle) return

    const reviewCategories = {}

    $(anchorEle)
      .find('ul.LojWi > li.ui_checkbox')
      .each((index, element) => {
        const categoryName = $(element).find('label').text().trim()
        const categoryValue = parseInt(
          $(element).find('span.NLuQa').text().trim().replace(',', ''),
          10
        )

        reviewCategories[`Number_of_${categoryName}_Reviews`] = isNaN(
          categoryValue
        )
          ? null
          : categoryValue
      })

    return reviewCategories
  },
  extractSubratings: function (html, $) {
    const ratings = {}

    html.each((index, element) => {
      const categoryElement = $(element).find(
        '.RZjkd > div:first-child > div > div'
      )
      const ratingElement = $(element).find('.RZjkd > div:last-child > div')

      const category = categoryElement.text().trim()
      const rating = parseFloat(ratingElement.text().trim())

      ratings[category] = rating
    })

    return Object.keys(ratings)?.length ? ratings : null
  },
  parseRankingString: function (rankingString) {
    const cleanedString = rankingString.replace(',', '').trim()
    const regex = /^#(\d+)\sof\s(\d+)\shotels\sin\s(.+)$/

    const match = cleanedString?.match(regex)

    if (!match) return null

    const [, ranking, outOf, benchmarkRegion] = match

    return {
      Local_Ranking: parseInt(ranking),
      Out_Of: parseInt(outOf),
      Region: benchmarkRegion
    }
  },
  extractRoomType: function (anchorEle, $) {
    if (!anchorEle) return []
    const roomTypeArray = $(anchorEle)
      .next()
      .find('div[data-test-target="amenity_text"]')
      .map((index, element) => $(element).text().trim())
      .get()

    return roomTypeArray
  },
  extractHotelId: function (url) {
    const regex = /-d(\d+)-Reviews-/
    const match = url?.match(regex)
    if (match && match[1]) {
      const numericValue = parseInt(match[1], 10)
      return numericValue
    } else {
      return null
    }
  },
  hasAmenity: function (amenity) {
    return Object.values(amenity)[0] === true ? true : false
  },
  hasRoomFeature: function (roomFeature) {
    return Object.values(roomFeature)[0] === true ? true : false
  },
  filterAvailableAmenities: function (amenitiesObject, checkFunction) {
    try {
      if (!amenitiesObject) return null

      const filteredArray = []
      Object.entries(amenitiesObject).forEach(([key, value]) => {
        if (checkFunction({ [key]: value })) {
          filteredArray.push({ [key]: value })
        }
      })
      return filteredArray
    } catch (e) {
      devLogger(e.message, 'info')
      return null
    }
  },
  bluePrintAmenities: async function (availableAmenities) {
    try {
      const specifiedWords = [
        'restaurant',
        'golf course',
        'spa',
        'conference facilities',
        'concierge services',
        'banquet room facilities',
        'tennis court facilities',
        'free parking',
        'free breakfast',
        'massage',
        'bbq facilities'
      ]

      const result = {}

      specifiedWords.forEach(word => {
        const formattedName = word
          .toLowerCase()
          .replace(/[-/]/g, '_')
          .split(' ')
          .map(word => word.charAt(0).toUpperCase() + word.slice(1))
          .join('_')

        const hasWord = availableAmenities.some(amenity => {
          const key = Object.keys(amenity)[0]
          return key === `Has_${formattedName}` && amenity[key]
        })

        result[`Has_${formattedName}`] = hasWord
      })

      return Object.keys(result)?.length ? result : null
    } catch (error) {
      devLogger(`Error: ${error.message}`, 'error')
      return null
    }
  },
  extarctPropertyAmenities: function (anchorEle, $) {
    try {
      if (!anchorEle) {
        devLogger(
          'No anchor element provided. Returning empty object.',
          'error'
        )
        return { amenityObject: {}, amenity_array: [] }
      }

      const amenityObject = {}
      const amenity_array = []

      const specifiedWords = [
        'restaurant',
        'golf course',
        'spa',
        'conference facilities',
        'concierge services',
        'banquet room facilities',
        'tennis court facilities',
        'free parking',
        'free breakfast',
        'massage',
        'bbq facilities'
      ]

      specifiedWords.forEach(word => {
        const formattedName =
          'Has_' +
          word
            .toLowerCase()
            .replace(/[-/]/g, '_')
            ?.split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join('_')

        amenityObject[formattedName] = false
      })

      $(anchorEle)
        .next()
        .find('div[data-test-target="amenity_text"]')
        .each((index, element) => {
          const amenityName = $(element).text().trim().toLowerCase()

          if (amenityName) {
            amenity_array.push(amenityName)

            specifiedWords.forEach(word => {
              const formattedWord =
                'Has_' +
                word
                  .toLowerCase()
                  .replace(/[-/]/g, '_')
                  ?.split(' ')
                  .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                  .join('_')

              if (amenityName.includes(word)) {
                amenityObject[formattedWord] = true
              }
            })
          } else {
            devLogger('Amenity name is empty. Skipping.', 'error')
          }
        })

      return { amenityObject, amenity_array }
    } catch (error) {
      devLogger(`Error: ${error.message}`, 'error')
      return { amenityObject: {}, amenity_array: [] }
    }
  },
  extractRoomFeatures: function (anchorEle, $) {
    try {
      if (!anchorEle) {
        devLogger(
          'No anchor element provided. Returning empty object.',
          'error'
        )
        return {}
      }

      const roomFeatureObject = {}
      const roomFeatureArray = []
      $(anchorEle)
        .next()
        .find('div[data-test-target="amenity_text"]')
        .each((index, element) => {
          const roomFeatureName = $(element).text().trim().toLowerCase()

          if (roomFeatureName) {
            roomFeatureArray.push(roomFeatureName)
            const formattedName = roomFeatureName
              .toLowerCase()
              .replace(/[-/]/g, '')
              ?.split(' ')
              .map(word => word.charAt(0).toUpperCase() + word.slice(1))
              .join('_')
              .replace('__', '_')

            const prefixedName = 'Has_' + formattedName

            roomFeatureObject[prefixedName] = true
          } else {
            devLogger('Room feature name is empty. Skipping.', 'warn')
          }
        })

      return roomFeatureArray?.length > 0
        ? { roomFeatureObject, roomFeatureArray }
        : null
    } catch (e) {
      devLogger(e.message, 'info')
    }
  },
  extractPriceRange: function (inputString, priceRangeRegex) {
    try {
      const match = inputString?.match(priceRangeRegex)

      if (match) {
        const currency = 'USD' || null
        const lowestRate = parseInt(match[1]) || null
        const highestRate = parseInt(match[2]) || null
        const averageRate =
          parseFloat(((lowestRate + highestRate) / 2)?.toFixed(1)) || null

        const basedOn = match[3] || 'Unknown'

        return {
          currency,
          lowestRate,
          highestRate,
          averageRate,
          basedOn
        }
      } else {
        devLogger('Price range could not be extracted.', 'info')
        return null
      }
    } catch (e) {
      let msg = e?.message
      if (msg.includes('Cannot read properties of null'))
        return devLogger('element text is missing', 'info')

      devLogger(e.message, 'warn')
    }
  },
  generateTimestamp: function () {
    return new Date().toISOString()
  },
  currentPropertyUnderProcession: function (endpoint) {
    if (!endpoint) return
    const propertyNameRegexp = /d\d+-Reviews-([^"]*)-.*?/
    const propName = endpoint?.match(propertyNameRegexp)
    if (propName && propName[1]) {
      const cleanProp = propName[1].replace(/[_-]/g, ' ').trim().toString()
      devLogger(`processing "${cleanProp}"...`, 'info')
    } else {
      const identifierRegexp = /\d+/g
      const identifiers = endpoint?.match(identifierRegexp)
      if (identifiers && identifiers.length > 0) {
        const identifier = identifiers.join('-')
        devLogger(`processing "${identifier}"...`, 'info')
      } else {
        devLogger(`Identifier not found in url`, 'info')
      }
    }
  },
  similarityThreshold: function (searchText, regionName, threshold = 0.8) {
    try {
      const searchWords = searchText.toLowerCase().split('_')
      const regionWords = regionName.toLowerCase().split('_')

      const firstSearchWord = searchWords[0]
      const firstRegionWord = regionWords[0]

      const similarity = similarityCheck.compareTwoStrings(
        firstSearchWord,
        firstRegionWord
      )
      return similarity >= threshold
    } catch (e) {
      devLogger(`error in <similarityThreshold>: ${e.message}`, 'error')
    }
  }
}

Object.keys(utilityRegistry).forEach(
  key =>
    typeof utilityRegistry[key] === 'function' &&
    (utilityRegistry[key] = utilityRegistry[key].bind(utilityRegistry))
)

module.exports = {
  utilityRegistry
}
