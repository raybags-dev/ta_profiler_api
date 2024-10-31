const fsPromises = require('fs').promises

const { devLogger } = require('../../middleware/loggers.js')
/*
 * Loads collected profile data from <ta_collected_profiles.txt>.
 *
 * @param {number|null} maxObjects - The maximum number of entries to return.
 *                                    If null, all entries will be returned.
 */
module.exports = {
  profileDataLoader: async function (maxObjects = null) {
    const filePath = 'localData/ta_collected_profiles.txt'

    try {
      const data = await fsPromises.readFile(filePath, 'utf8')
      if (!data) {
        return []
      }

      const objects = data
        .trim()
        .split(/}\s*{/)
        .map((obj, index, array) => {
          if (index === 0) {
            return JSON.parse(obj + '}')
          } else if (index === array.length - 1) {
            return JSON.parse('{' + obj)
          } else {
            return JSON.parse('{' + obj + '}')
          }
        })

      if (maxObjects !== null) {
        return objects.slice(0, maxObjects)
      }

      return objects
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error('File not found!')
      }
      devLogger(error.message, 'error')
      return error
    }
  }
}
