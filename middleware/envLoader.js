require('dotenv').config()

/**
 * Loads environment variables based on the provided names.
 * @param {string|string[]} variableNames - Single variable name or an array of names, or '*' to load all variables.
 * @param {any} defaultValue - Default value to use if the variable is not found.
 * @returns {object} - Object with environment variables or default values.
 */
module.exports = function envLoader (variableNames, defaultValue = null) {
  const { parsed: allConfigs } = require('dotenv').config()
  const envVars = allConfigs || process.env

  if (variableNames === '*') {
    return envVars
  }

  const variables = Array.isArray(variableNames)
    ? variableNames
    : [variableNames]
  const result = {}

  variables.forEach(varName => {
    const variable = envVars[varName] || defaultValue

    if (!envVars[varName] && defaultValue === null) {
      console.warn(
        `Environment variable '${varName}' not found in ${
          process.env.NODE_ENV === 'production' ? 'production' : 'development'
        } mode.`
      )
    }

    result[varName] = variable
  })

  return result
}
