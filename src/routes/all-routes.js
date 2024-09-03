const express = require('express')
const router = express.Router()

const { handleProfileCreation } = require('../controllers/profileHandler.js')
const { deduplicate } = require('../controllers/deduplicationHandler.js')
const {
  collect_TA_Regional_baseUrl
} = require('../controllers/searchHandler.js')
const { collectPropertyUrls } = require('../controllers/urlCollector.js')
const { parseCurlForHeaders } = require('../controllers/updateHeaders.js')

const { serveConfigurations } = require('../controllers/serveConfigsHandler.js')

const { setConfigurations } = require('../controllers/setConfigsHandler.js')

const { killbrowserInstance } = require('../controllers/killbrowserInstance.js')

const {
  sanitizeChromeCustomProfile
} = require('../controllers/sanitizeChromeCustomProfile.js')

const {
  getCollectedProfiles
} = require('../controllers/getCollectedProfiles.js')

const { asyncMiddleware } = require('../../middleware/errors.js')
// collects tripadvisor property profiles
router.post(
  '/saleforce/api/v1/collect-ta-property-profiles',
  asyncMiddleware(handleProfileCreation)
)
// runs deduplication pipeline on collected data for a given GCS bucket
router.post('/saleforce/api/v1/deduplicate-data', asyncMiddleware(deduplicate))
// Searches and collects baseUrs for a given region
router.post(
  '/saleforce/api/v1/get-regional-base-url',
  asyncMiddleware(collect_TA_Regional_baseUrl)
)
// collectes tripadvisor porperty profiles
router.post(
  '/saleforce/api/v1/collect_ta_urls',
  asyncMiddleware(collectPropertyUrls)
)
// writes headers to headers
router.post(
  '/saleforce/api/v1/update-ta-headers',
  asyncMiddleware(parseCurlForHeaders)
)
// Fetches and returns set configurations to client
router.post(
  '/saleforce/api/v1/get-configurations',
  asyncMiddleware(serveConfigurations)
)
// Sets/writes configurations sent from client
router.post(
  '/saleforce/api/v1/set-configurations',
  asyncMiddleware(setConfigurations)
)

// get collected profiles
router.post(
  '/saleforce/api/v1/get-collected-profiles',
  asyncMiddleware(getCollectedProfiles)
)
// stop process
router.post(
  '/saleforce/api/v1/stop-process',
  asyncMiddleware(killbrowserInstance)
)
// sanitize chrome custom profile
router.post(
  '/saleforce/api/v1/sanitize-chrome',
  asyncMiddleware(sanitizeChromeCustomProfile)
)

module.exports = router
