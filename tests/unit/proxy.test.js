const {
  path,
  fsPromises,
  puppeteerExtra
} = require('../../src/modules/nativeModules.js')

const {
  handleSingletonLock,
  createPuppeteerProfileFolder,
  setupBrowserWithProxy,
  testBrowserIntegrity
} = require('../../src/proxy/proxy')
const { loadConfigs } = require('../../configurations/ochestrator.js')
const { logger } = require('../../tools/logger.js')
const { setupTestEnvironment, custom_folder } = require('../setup.js')

setupTestEnvironment()

jest.mock('puppeteer-extra')
jest.mock('puppeteer-extra-plugin-stealth')
jest.mock('fs/promises')
jest.mock('path')
jest.mock('../../configurations/ochestrator.js')
jest.mock('../../tools/logger.js')

describe('Proxy Module', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('handleSingletonLock', () => {
    it('should delete SingletonLock if it exists', async () => {
      //const customFolder = 'test-folder'
      const singletonLockPath = path.join(custom_folder, 'SingletonLock')

      fsPromises.access = jest.fn().mockResolvedValue()
      fsPromises.unlink = jest.fn().mockResolvedValue()

      const result = await handleSingletonLock(custom_folder)

      expect(fsPromises.access).toHaveBeenCalledWith(singletonLockPath)
      expect(fsPromises.unlink).toHaveBeenCalledWith(singletonLockPath)
      expect(result).toBe(true)
    })

    it('should return false if SingletonLock does not exist', async () => {
      //const customFolder = 'test-folder'
      const singletonLockPath = path.join(custom_folder, 'SingletonLock')

      fsPromises.access = jest.fn().mockRejectedValue({ code: 'ENOENT' })

      const result = await handleSingletonLock(custom_folder)

      expect(fsPromises.access).toHaveBeenCalledWith(singletonLockPath)
      expect(result).toBe(false)
    })
  })

  describe('createPuppeteerProfileFolder', () => {
    it('should create a new Puppeteer profile folder', async () => {
      loadConfigs.mockResolvedValue({
        headless_mode: true,
        headless_custom_profile: custom_folder
      })

      fsPromises.mkdir.mockResolvedValue()
      fsPromises.writeFile.mockResolvedValue()
      fsPromises.chmod.mockResolvedValue()

      // Mocking Puppeteer launch
      puppeteerExtra.launch.mockResolvedValue({
        newPage: jest.fn().mockResolvedValue({
          setUserAgent: jest.fn().mockResolvedValue(),
          setViewport: jest.fn().mockResolvedValue(),
          goto: jest.fn().mockResolvedValue(),
          title: jest.fn().mockResolvedValue('Example Domain')
        }),
        close: jest.fn().mockResolvedValue()
      })

      // Execute function
      const result = await createPuppeteerProfileFolder()

      // Assert expected result
      expect(result).toEqual({
        state: true,
        foldername: expect.stringMatching(/^customProfile/),
        test_page_title: 'Example Domain'
      })
    })
  })

  describe('setupBrowserWithProxy', () => {
    it('should setup and return a new browser instance with proxy', async () => {
      process.env.PROXY_ENDPOINT = 'http://proxy.example.com'
      loadConfigs.mockResolvedValue({
        headless_mode: true,
        headless_custom_profile: custom_folder
      })
      fsPromises.mkdir.mockResolvedValue()
      fsPromises.writeFile.mockResolvedValue()
      fsPromises.chmod.mockResolvedValue()
      puppeteerExtra.launch.mockResolvedValue({
        close: jest.fn().mockResolvedValue()
      })

      const result = await setupBrowserWithProxy(true, true)

      expect(result).toBeDefined()
    })

    it('should fallback to normal browser instance if proxy is not available', async () => {
      process.env.PROXY_ENDPOINT = undefined
      loadConfigs.mockResolvedValue({
        headless_mode: true,
        headless_custom_profile: custom_folder
      })
      fsPromises.mkdir.mockResolvedValue()
      fsPromises.writeFile.mockResolvedValue()
      fsPromises.chmod.mockResolvedValue()
      puppeteerExtra.launch.mockResolvedValue({
        close: jest.fn().mockResolvedValue()
      })

      const result = await setupBrowserWithProxy(true, true)

      expect(result).toBeDefined()
    })

    it('should handle errors during browser setup', async () => {
      process.env.PROXY_ENDPOINT = 'http://proxy.example.com'
      loadConfigs.mockResolvedValue({
        headless_mode: true,
        headless_custom_profile: custom_folder
      })
      fsPromises.mkdir.mockRejectedValue(new Error('Error creating folder'))
      puppeteerExtra.launch.mockResolvedValue({
        close: jest.fn().mockResolvedValue()
      })

      const result = await setupBrowserWithProxy(true, true)

      expect(result).toBeNull()
    })
  })

  describe('testBrowserIntegrity', () => {
    it('should test browser integrity and return status', async () => {
      const browser = {
        newPage: jest.fn().mockResolvedValue({
          setUserAgent: jest.fn().mockResolvedValue(),
          setViewport: jest.fn().mockResolvedValue(),
          goto: jest.fn().mockResolvedValue(),
          title: jest.fn().mockResolvedValue('Example Domain')
        }),
        close: jest.fn().mockResolvedValue()
      }

      const result = await testBrowserIntegrity(browser)

      expect(result).toEqual({
        status: true,
        test_page_title: 'Example Domain'
      })
    })

    it('should handle errors during browser integrity test', async () => {
      const browser = {
        newPage: jest.fn().mockRejectedValue(new Error('Page error')),
        close: jest.fn().mockResolvedValue()
      }

      const result = await testBrowserIntegrity(browser)

      expect(result).toEqual({ status: false, test_page_title: null })
    })
  })
})
