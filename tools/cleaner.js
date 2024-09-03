const fs = require('fs').promises
const fsSync = require('fs')
const path = require('path')
const { devLogger } = require('./devLogger')

function replaceUnderscoreInKeys (obj) {
  if (typeof obj === 'object' && obj !== null) {
    if (Array.isArray(obj)) {
      return obj.map(function (item) {
        return replaceUnderscoreInKeys(item)
      })
    } else {
      return Object.fromEntries(
        Object.entries(obj).map(function (_a) {
          let key = _a[0],
            value = _a[1]
          return [key.replace(/_{2,}/g, '_'), replaceUnderscoreInKeys(value)]
        })
      )
    }
  } else {
    return obj
  }
}

function processObjectsInFile (inputFilePath, outputFilePath) {
  try {
    let fileContent = fsSync.readFileSync(inputFilePath, 'utf8')
    let arrayObjects = JSON.parse(fileContent)
    let cleanedArrayObjects = replaceUnderscoreInKeys(arrayObjects)

    fsSync.writeFileSync(
      outputFilePath,
      JSON.stringify(cleanedArrayObjects, null, 2)
    )
  } catch (error) {
    devLogger(`Error reading or processing the file: ${error.message}`, 'error')
  }
}

function filterCorruptedAndLogObjects (data) {
  const filteredData = data.filter(function (obj) {
    let invalidCity = obj.City?.includes('"}')
    let invalidCit2 = obj.City?.includes('\\"parents\\":[{\\"')
    let invalidPostalCode = obj.Postal_Code?.includes('"parents":[{"locationId')
    let invalidPostalCode2 = obj.Postal_Code?.includes('placeType')
    let InvalidCity = obj.Street?.includes('\\"}')

    if (
      invalidCity ||
      invalidPostalCode ||
      invalidCit2 ||
      InvalidCity ||
      invalidPostalCode2
    ) {
      try {
        let urlLogFile = fsSync.createWriteStream('logs/urls.log', {
          flags: 'a'
        })
        urlLogFile.write(obj.URL + ',\n')
        devLogger(obj.URL, 'info')
        urlLogFile.end()
      } catch (error) {
        devLogger(`Error logging URL: ${error.message}`, 'error')
      }
      return false
    }
    devLogger('Normal data object: ', 'info')
    return true
  })

  return filteredData
}

async function deleCustomFolder (folderPath) {
  try {
    if (fsSync.existsSync(folderPath)) {
      const files = await fs.readdir(folderPath)
      for (const file of files) {
        const curPath = path.join(folderPath, file)
        const stats = await fs.lstat(curPath)
        if (stats.isDirectory()) {
          await deleCustomFolder(curPath)
        } else {
          await fs.unlink(curPath)
        }
      }
      await fs.rmdir(folderPath)
      devLogger(`Folder ${folderPath} deleted successfully.`, 'info')
    }
  } catch (error) {
    devLogger(`Error deleting folder: ${error}`, 'error')
  }
}

module.exports = {
  processObjectsInFile: processObjectsInFile,
  filterCorruptedAndLogObjects: filterCorruptedAndLogObjects,
  deleCustomFolder
}
