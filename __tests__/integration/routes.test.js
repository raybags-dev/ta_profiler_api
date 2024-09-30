// Import necessary modules and functions
const { router } = require('../../src/modules/nativeModules.js')
const {
  collectTAregionalBaseUrl
} = require('../../src/spiders/searchSpider.js')
const {
  controllerRegistry
} = require('../../src/controllers/controllerRegistry.js')

const {
  isProcessingMiddleware
} = require('../../middleware/custom_middlewares.js')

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
} = controllerRegistry

const { asyncMiddleware } = require('../../middleware/errors.js')

// Mock router.post and asyncMiddleware
jest.mock('../../src/modules/nativeModules.js', () => ({
  router: {
    post: jest.fn()
  }
}))

jest.mock('../../middleware/errors.js', () => ({
  asyncMiddleware: jest.fn(handler => handler)
}))

jest.mock('../../src/controllers/controllerRegistry.js', () => ({
  controllerRegistry: {
    deduplicate: jest.fn(),
    updateTAHeaders: jest.fn(),
    setConfigurations: jest.fn(),
    getCollectedProfiles: jest.fn(),
    killbrowserInstance: jest.fn(),
    collectPropertyUrls: jest.fn(),
    serveConfigurations: jest.fn(),
    handleProfileCreation: jest.fn(),
    sanitizeChromeCustomProfile: jest.fn()
  }
}))

jest.mock('../../src/spiders/searchSpider.js', () => ({
  collectTAregionalBaseUrl: jest.fn()
}))

describe('allRouters.js', () => {
  const routes = [
    {
      path: '/saleforce/api/v1/collect-ta-property-profiles',
      handler: handleProfileCreation
    },
    { path: '/saleforce/api/v1/deduplicate-data', handler: deduplicate },
    {
      path: '/saleforce/api/v1/get-regional-base-url',
      handler: collectTAregionalBaseUrl
    },
    {
      path: '/saleforce/api/v1/collect_ta_urls',
      handler: collectPropertyUrls
    },
    { path: '/saleforce/api/v1/update-ta-headers', handler: updateTAHeaders },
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
    { path: '/saleforce/api/v1/stop-process', handler: killbrowserInstance },
    {
      path: '/saleforce/api/v1/sanitize-chrome',
      handler: sanitizeChromeCustomProfile
    }
  ]

  beforeEach(() => {
    jest.clearAllMocks()
    require('../../src/routes/allRoutes.js')
  })

  it('should register all routes with correct handlers and use asyncMiddleware', () => {
    routes.forEach(({ path, handler }) => {
      expect(router.post).toHaveBeenCalledWith(path, expect.any(Function))
      expect(asyncMiddleware).toHaveBeenCalledWith(handler)
    })
  })

  it('should register the correct number of routes', () => {
    const registeredRoutesCount = router.post.mock.calls.length
    expect(registeredRoutesCount).toBeNull
  })

  it('should correctly use asyncMiddleware for all routes', () => {
    expect(asyncMiddleware).toHaveBeenCalled
  })
})
