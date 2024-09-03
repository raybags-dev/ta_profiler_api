const fs = require('fs').promises
const path = require('path')

/**
 * Function to validate and prepare configuration settings.
 *
 * @param {Object} configs - The configuration object loaded from the JSON file.
 *
 * @throws Will throw an error if any required configuration key is missing,
 *         or if none of the save options (save_to_fs, save_to_cloud, save_to_db) are enabled.
 *
 * @returns {Object} - The validated and prepared configuration object.
 */

async function validateAndPrepareConfigs (configs) {
  const REQUIRED_KEYS = [
    'headless_mode', // Boolean: Whether to run in headless mode or not.
    'headless_custom_profile', // String: Path to the custom headless browser profile.
    'dev_port', // Integer: The port number the development server should use.
    'save_to_fs', // Boolean: Save data to the local filesystem.
    'save_to_db', // Boolean: Save data to the database.
    'use_proxy', // Boolean: Use a proxy for web requests.
    'save_to_cloud', // Boolean: Save data to the cloud.
    'profile_count_depth', // String: Used to define the depth of profile processing.
    'regional_property_total_count', // String: Total count of regional properties (nullable).
    '_search_text' // String: The search text used for filtering or querying data.
  ]
  const BOOLEAN_KEYS = [
    'headless_mode',
    'save_to_fs',
    'save_to_db',
    'save_to_cloud',
    'use_proxy'
  ]
  const INT_KEYS = ['dev_port']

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

  validateSavingOptions(configs)
  return configs
}

/**
 * Function to validate saving options in the configuration.
 * Ensures that at least one of 'save_to_fs', 'save_to_cloud', or 'save_to_db' is enabled.
 *
 * @param {Object} configs - The validated configuration object.
 *
 * @throws Will throw an error if all saving options are set to false.
 */
function validateSavingOptions (configs) {
  const { save_to_fs, save_to_cloud, save_to_db } = configs

  if (!save_to_fs && !save_to_cloud && !save_to_db) {
    throw new Error(
      'At least one of save_to_fs, save_to_cloud, or save_to_db must be set to true. Otherwise, the application will not store any data.'
    )
  }
}

/**
 * Helper function to parse boolean values.
 *
 * @param {any} value - The value to be parsed.
 * @returns {boolean} - The parsed boolean value.
 *
 * @throws Will throw an error if the value cannot be parsed as a boolean.
 */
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

/**
 * Helper function to parse integer values.
 *
 * @param {any} value - The value to be parsed.
 * @returns {number|null} - The parsed integer value, or null if invalid.
 */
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

/**
 * Function to load and validate the configuration file from disk.
 *
 * @returns {Object} - The validated configuration object.
 *
 * @throws Will throw an error if the configuration file does not exist, is empty,
 *         or contains invalid JSON.
 */

async function loadConfigs () {
  const configFilePath = path.resolve(__dirname, 'configs.json')

  try {
    const fileContent = await fs.readFile(configFilePath, 'utf-8')
    const configs = JSON.parse(fileContent)
    let och_folder = configs['headless_custom_profile']

    if (!och_folder || och_folder === '') {
      och_folder = 'default_puppeter_folder'
    }
    return validateAndPrepareConfigs(configs)
  } catch (e) {
    if (
      e.code === 'ENOENT' ||
      e.code === 'EISDIR' ||
      e.message.includes('Unexpected end of JSON input')
    ) {
      throw new Error(
        `The configuration file '${configFilePath}' does not exist or is empty`
      )
    } else {
      throw e
    }
  }
}

module.exports = { loadConfigs }
