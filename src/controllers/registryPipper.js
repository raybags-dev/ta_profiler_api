const { getServiceAccountStorage } = require('../storage/storageHandler.js')
const { validateAndSaveConfigs } = require('../../configurations/setConfigs.js')
const { loadConfigs } = require('../../configurations/ochestrator.js')
const {
  createPuppeteerProfileFolder,
  setupBrowserWithProxy,
  clearStopSignal,
  stopBrowser,
  shouldStop
} = require('../proxy/proxy.js')
const { handleExceptions } = require('../../middleware/errors.js')
const { collect_TA_URLs } = require('../spiders/urlsSpider.js')

const { toolRegistry } = require('../../tools/toolRegistry.js')
const {
  filterCorruptedAndLogObjects,
  deleteChromeCustomFolder,
  logger,
  devLogger
} = toolRegistry

const { collectSingleTripAdvisorData } = require('../spiders/profilerSpider.js')
const {
  searchGoogleAndParse,
  extractTripAdvisorUrls
} = require('../spiders/searchSpider.js')

module.exports = {
  filterCorruptedAndLogObjects,
  collectSingleTripAdvisorData,
  createPuppeteerProfileFolder,
  getServiceAccountStorage,
  deleteChromeCustomFolder,
  validateAndSaveConfigs,
  extractTripAdvisorUrls,
  setupBrowserWithProxy,
  searchGoogleAndParse,
  handleExceptions,
  collect_TA_URLs,
  clearStopSignal,
  stopBrowser,
  loadConfigs,
  shouldStop,
  devLogger,
  logger
}
