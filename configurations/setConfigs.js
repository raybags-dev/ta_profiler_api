const { fsPromises, path } = require('../src/modules/nativeModules.js')

const { devLogger } = require('../middleware/loggers.js')

// Helper function to validate and prepare configurations
async function validateAndPrepareConfigs (configs) {
  const REQUIRED_KEYS = [
    'headless_mode',
    'headless_custom_profile',
    'save_to_fs',
    'save_to_db',
    'use_proxy',
    'save_to_cloud',
    'stop_crawling_in',
    'profile_count_depth',
    'regional_property_total_count',
    '_search_text'
  ]
  const BOOLEAN_KEYS = [
    'headless_mode',
    'save_to_fs',
    'save_to_db',
    'save_to_cloud',
    'use_proxy'
  ]
  const INT_KEYS = ['profile_count_depth', 'stop_crawling_in']
  const STRING_KEYS = ['_search_text', 'headless_custom_profile']

  REQUIRED_KEYS.forEach(key => {
    if (!(key in configs)) {
      throw new Error(`Configuration key '${key}' is missing or empty`)
    }
  })

  BOOLEAN_KEYS.forEach(key => {
    if (configs.hasOwnProperty(key)) {
      configs[key] = parseBoolean(configs[key])
    }
  })

  INT_KEYS.forEach(key => {
    if (configs.hasOwnProperty(key)) {
      configs[key] = parseInteger(configs[key])
    }
  })
  INT_KEYS.forEach(key => {
    if (configs.hasOwnProperty(key)) {
      let parsedValue = parseInteger(configs[key])
      configs[key] = backOffDefaultSetter(key, parsedValue)
    }
  })

  STRING_KEYS.forEach(key => {
    if (configs.hasOwnProperty(key)) {
      configs[key] = parseString(configs[key])
    }
  })
  return configs
}
function parseBoolean (value) {
  if (typeof value === 'boolean') {
    return value
  }
  if (typeof value === 'string') {
    if (value.toLowerCase() === 'true') {
      return true
    } else if (value.toLowerCase() === 'false') {
      return false
    }
  }
  throw new Error(`Invalid boolean value: <${value}>`)
}
function parseInteger (value) {
  if (value === null || value === undefined) {
    return null
  }
  const intValue = parseInt(value, 10)
  if (isNaN(intValue)) {
    return 'null'
  }
  return intValue
}
function parseString (value) {
  if (typeof value === 'string') {
    return value
  }
  throw new Error(`Invalid string value: <${value}>`)
}
function backOffDefaultSetter (key, value) {
  const DEFAULT_VALUE = 180000 // 3 minutes in milliseconds
  const MAX_VALUE = 86400000 // 24 hours in milliseconds

  if (key === 'stop_crawling_in') {
    const numericValue = Number(value)

    if (isNaN(numericValue)) return DEFAULT_VALUE

    if (numericValue < DEFAULT_VALUE) return DEFAULT_VALUE

    if (numericValue > MAX_VALUE) return MAX_VALUE

    return numericValue
  }

  return value
}
// validate and save configurations
async function validateAndSaveConfigs (configs) {
  const configFilePath = path.resolve(__dirname, 'configs.json')

  try {
    const validatedConfigs = await validateAndPrepareConfigs(configs)

    validatedConfigs.headless_custom_profile = 'customProfile'

    await fsPromises.writeFile(
      configFilePath,
      JSON.stringify(validatedConfigs, null, 2),
      'utf-8'
    )
    devLogger('Configurations saved successfully', 'info')
    return true
  } catch (error) {
    devLogger(`Error saving configurations: ${error}`, 'error')
    return false
  }
}
module.exports = { validateAndSaveConfigs }
