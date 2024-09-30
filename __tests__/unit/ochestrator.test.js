const { loadConfigs } = require('../../configurations/ochestrator.js')
const { fsPromises } = require('../../src/modules/nativeModules.js')

jest.mock('../../src/modules/nativeModules.js', () => ({
  fsPromises: {
    readFile: jest.fn()
  },
  path: {
    resolve: jest.fn(() => '../../configurations/configs.json')
  }
}))

describe('loadConfigs', () => {
  const VALID_CONFIGS = {
    headless_custom_profile: 'customProfile',
    headless_mode: true,
    save_to_fs: true,
    save_to_db: true,
    save_to_cloud: false,
    use_proxy: false,
    stop_crawling_in: 180000,
    profile_count_depth: 'null',
    regional_property_total_count: 'null',
    _search_text: ''
  }

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('should load and validate configs successfully', async () => {
    fsPromises.readFile.mockResolvedValueOnce(JSON.stringify(VALID_CONFIGS))

    const result = await loadConfigs()

    expect(result).toEqual(VALID_CONFIGS)
  })

  it('should throw an error if config file is missing', async () => {
    fsPromises.readFile.mockRejectedValueOnce({ code: 'ENOENT' })

    await expect(loadConfigs()).rejects.toThrow(
      "The configuration file '../../configurations/configs.json' does not exist or is empty"
    )
  })

  it('should throw an error if config file is empty', async () => {
    fsPromises.readFile.mockResolvedValueOnce('')

    await expect(loadConfigs()).rejects.toThrow(
      "The configuration file '../../configurations/configs.json' does not exist or is empty"
    )
  })

  it('should throw an error if config file is malformed', async () => {
    fsPromises.readFile.mockResolvedValueOnce('{ malformed json }')

    await expect(loadConfigs()).rejects.toThrow(SyntaxError)
  })

  it('should validate all required keys are present', async () => {
    const incompleteConfig = { ...VALID_CONFIGS }
    delete incompleteConfig.headless_mode
    fsPromises.readFile.mockResolvedValueOnce(JSON.stringify(incompleteConfig))

    await expect(loadConfigs()).rejects.toThrow(
      "Configuration key 'headless_mode' is missing or empty"
    )
  })

  it('should parse boolean values correctly', async () => {
    const configWithBooleanStrings = {
      ...VALID_CONFIGS,
      headless_mode: 'true',
      save_to_fs: 'false'
    }
    fsPromises.readFile.mockResolvedValueOnce(
      JSON.stringify(configWithBooleanStrings)
    )

    const result = await loadConfigs()

    expect(result.headless_mode).toBe(true)
    expect(result.save_to_fs).toBe(false)
  })

  it('should throw an error for invalid boolean values', async () => {
    const invalidBooleanConfig = { ...VALID_CONFIGS, headless_mode: 'invalid' }
    fsPromises.readFile.mockResolvedValueOnce(
      JSON.stringify(invalidBooleanConfig)
    )

    await expect(loadConfigs()).rejects.toThrow(
      'Invalid boolean value: <invalid>'
    )
  })

  it('should parse integer values correctly', async () => {
    const configWithIntStrings = {
      ...VALID_CONFIGS,
      stop_crawling_in: '180000'
    }
    fsPromises.readFile.mockResolvedValueOnce(
      JSON.stringify(configWithIntStrings)
    )

    const result = await loadConfigs()

    expect(result.stop_crawling_in).toBe(180000)
  })

  it('should return "null" for invalid integer values', async () => {
    const invalidIntegerConfig = {
      ...VALID_CONFIGS,
      stop_crawling_in: 'invalid'
    }
    fsPromises.readFile.mockResolvedValueOnce(
      JSON.stringify(invalidIntegerConfig)
    )

    const result = await loadConfigs()

    expect(result.stop_crawling_in).toBe('null')
  })

  it('should throw an error if all save options are false', async () => {
    const invalidSaveOptionsConfig = {
      ...VALID_CONFIGS,
      save_to_fs: false,
      save_to_db: false,
      save_to_cloud: false
    }
    fsPromises.readFile.mockResolvedValueOnce(
      JSON.stringify(invalidSaveOptionsConfig)
    )

    await expect(loadConfigs()).rejects.toThrow(
      'Invalid configuration build - all storage options maynot be false.'
    )
  })

  it('should set a default profile folder if headless_custom_profile is empty', async () => {
    const configWithEmptyProfile = {
      ...VALID_CONFIGS,
      headless_custom_profile: ''
    }
    fsPromises.readFile.mockResolvedValueOnce(
      JSON.stringify(configWithEmptyProfile)
    )

    const result = await loadConfigs()

    expect(result.headless_custom_profile).toBe('')
  })
})
