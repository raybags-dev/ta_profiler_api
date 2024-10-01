const { validateAndSaveConfigs } = require('../../configurations/setConfigs.js')
const { fsPromises } = require('../../src/modules/nativeModules.js')
const { devLogger } = require('../../middleware/loggers.js')

// Mocking dependencies
jest.mock('../../src/modules/nativeModules.js', () => ({
  fsPromises: {
    writeFile: jest.fn()
  },
  path: {
    resolve: jest.fn(() => '../../configurations/configs.json')
  }
}))

jest.mock('../../middleware/loggers.js', () => ({
  devLogger: jest.fn()
}))

describe('validateAndSaveConfigs', () => {
  const validConfigs = {
    headless_mode: true,
    headless_custom_profile: '',
    save_to_fs: false,
    save_to_db: true,
    use_proxy: false,
    save_to_cloud: false,
    stop_crawling_in: 500000,
    profile_count_depth: 5,
    regional_property_total_count: 100,
    _search_text: 'test'
  }

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('should save valid configs to a file', async () => {
    await validateAndSaveConfigs(validConfigs)

    expect(fsPromises.writeFile).toHaveBeenCalledWith(
      '../../configurations/configs.json',
      expect.any(String),
      'utf-8'
    )
    expect(devLogger).toHaveBeenCalledWith(
      'Configurations saved successfully',
      'info'
    )
  })

  it('should throw an error if a required key is missing', async () => {
    const incompleteConfigs = { ...validConfigs }
    delete incompleteConfigs.headless_mode

    const result = await validateAndSaveConfigs(incompleteConfigs)

    expect(result).toBe(false)
    expect(devLogger).toHaveBeenCalledWith(
      expect.stringContaining('Error saving configurations'),
      'error'
    )
  })

  it('should parse boolean values correctly', async () => {
    const testConfigs = {
      ...validConfigs,
      headless_mode: 'true',
      save_to_db: 'false'
    }

    await validateAndSaveConfigs(testConfigs)

    const savedConfigs = JSON.parse(fsPromises.writeFile.mock.calls[0][1])
    expect(savedConfigs.headless_mode).toBe(true)
    expect(savedConfigs.save_to_db).toBe(false)
  })

  it('should parse integer values correctly', async () => {
    const testConfigs = {
      ...validConfigs,
      profile_count_depth: '3',
      stop_crawling_in: '300000'
    }

    await validateAndSaveConfigs(testConfigs)

    const savedConfigs = JSON.parse(fsPromises.writeFile.mock.calls[0][1])
    expect(savedConfigs.profile_count_depth).toBe(3)
    expect(savedConfigs.stop_crawling_in).toBe(300000)
  })

  it('should set "null" for invalid integer values', async () => {
    const testConfigs = { ...validConfigs, profile_count_depth: 'invalid' }

    await validateAndSaveConfigs(testConfigs)

    const savedConfigs = JSON.parse(fsPromises.writeFile.mock.calls[0][1])
    expect(savedConfigs.profile_count_depth).toBe('null')
  })

  it('should throw an error for invalid boolean values', async () => {
    const testConfigs = { ...validConfigs, headless_mode: 'invalid' }

    const result = await validateAndSaveConfigs(testConfigs)

    expect(result).toBe(false)
    expect(devLogger).toHaveBeenCalledWith(
      expect.stringContaining('Error saving configurations'),
      'error'
    )
  })

  it('should set headless_custom_profile to "customProfile" if empty', async () => {
    const testConfigs = { ...validConfigs, headless_custom_profile: '' }

    await validateAndSaveConfigs(testConfigs)

    const savedConfigs = JSON.parse(fsPromises.writeFile.mock.calls[0][1])
    expect(savedConfigs.headless_custom_profile).toBe('customProfile')
  })

  it('should remove and rename exist custom_profile_folder if its not customProfile', async () => {
    const testConfigs = {
      ...validConfigs,
      headless_custom_profile: 'myCustomProfile'
    }

    await validateAndSaveConfigs(testConfigs)

    const savedConfigs = JSON.parse(fsPromises.writeFile.mock.calls[0][1])
    expect(savedConfigs.headless_custom_profile).toBe('customProfile')
  })
})
