const { fsPromises, path } = require('../src/modules/nativeModules.js')

const { toolRegistry } = require('../tools/toolRegistry.js')
const { devLogger } = toolRegistry

// Helper function to validate and prepare configurations
async function validateAndPrepareConfigs (configs) {
  const REQUIRED_KEYS = [
    'headless_mode',
    'headless_custom_profile',
    'dev_port',
    'save_to_fs',
    'save_to_db',
    'use_proxy',
    'save_to_cloud',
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
  const INT_KEYS = ['dev_port', 'profile_count_depth']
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
    // throw new Error('Invalid integer value')
  }
  return intValue
}

function parseString (value) {
  if (typeof value === 'string') {
    return value
  }
  throw new Error(`Invalid string value: <${value}>`)
}

// Function to validate and save configurations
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
