const { router } = require('../modules/nativeModules.js')
const { collectTAregionalBaseUrl } = require('../spiders/searchSpider.js')

const {
  deduplicate,
  updateTAHeaders,
  setConfigurations,
  getCollectedProfiles,
  killbrowserInstance,
  collectPropertyUrls,
  serveConfigurations,
  handleProfileCreation,
  sanitizeChromeCustomProfile
} = require('../controllers/controllerRegistry.js').controllerRegistry

const { asyncMiddleware } = require('../../middleware/errors.js')

const routes = [
  {
    path: '/saleforce/api/v1/collect-ta-property-profiles',
    handler: handleProfileCreation
  },
  {
    path: '/saleforce/api/v1/deduplicate-data',
    handler: deduplicate
  },
  {
    path: '/saleforce/api/v1/get-regional-base-url',
    handler: collectTAregionalBaseUrl
  },
  {
    path: '/saleforce/api/v1/collect_ta_urls',
    handler: collectPropertyUrls
  },
  {
    path: '/saleforce/api/v1/update-ta-headers',
    handler: updateTAHeaders
  },
  {
    path: '/saleforce/api/v1/get-configurations',
    handler: serveConfigurations
  },
  {
    path: '/saleforce/api/v1/set-configurations',
    handler: setConfigurations
  },
  {
    path: '/saleforce/api/v1/get-collected-profiles',
    handler: getCollectedProfiles
  },
  {
    path: '/saleforce/api/v1/stop-process',
    handler: killbrowserInstance
  },
  {
    path: '/saleforce/api/v1/sanitize-chrome',
    handler: sanitizeChromeCustomProfile
  }
]

// Register routes dynamically
routes.forEach(route => {
  router.post(route.path, asyncMiddleware(route.handler))
})

module.exports = router
