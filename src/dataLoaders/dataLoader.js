const fsPromises = require('fs').promises

const { devLogger } = require('../../middleware/loggers.js')
/*
 * Loads collected profile data from <ta_collected_profiles.txt>.
 *
 * @param {number|null} maxObjects - The maximum number of entries to return.
 *                                    If null, all entries will be returned.
 */
module.exports = {
  profileDataLoader: async function (maxObjects = null, offset = null) {
    const filePath = 'localData/ta_collected_profiles.txt'
    try {
      const data = await fsPromises.readFile(filePath, 'utf8')

      if (!data) return []

      const cleanedData = data
        .trim()
        .replace(/,\s*$/, '')
        .replace(/}\s*{/g, '},\n{')
        .replace(/^\{/, '[{')
        .replace(/}$/, '}]')

      const objects = JSON.parse(cleanedData)

      if (maxObjects === null && offset === null) return objects

      const startIndex = offset !== null ? offset : 0
      const endIndex =
        maxObjects !== null
          ? Math.min(startIndex + maxObjects, objects.length)
          : objects.length

      const paginatedData = objects.slice(startIndex, endIndex)
      return paginatedData
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error('File not found!')
      }
      if (error instanceof SyntaxError) {
        throw new Error('Invalid JSON format in the file')
      }
      devLogger(error.message, 'error')
      throw error
    }
  }
}
