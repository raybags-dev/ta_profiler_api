const { getServiceAccountStorage } = require('../../src/storage/storage_gcp.js')
const { filterCorruptedAndLogObjects } = require('../../tools/cleaner.js')
const { devLogger } = require('../../tools/devLogger.js')

async function deduplicate (req, res) {
  let {
    'source-bucket': sourceBucketName,
    'target-bucket': targetBucketName,
    'source-file': sourceFileName,
    'target-file': targetFileName
  } = req.query

  let limit

  try {
    const storage = await getServiceAccountStorage('auth/serviceAccountKey.txt')
    const sourceBucket = storage.bucket(sourceBucketName)
    const targetBucket = storage.bucket(targetBucketName)
    devLogger('Initiating deduplication....', 'info')

    // Check for source file existence
    const [sourceFileExists] = await sourceBucket.file(sourceFileName).exists()
    if (!sourceFileExists) {
      throw new Error(`Source file ${sourceFileName} does not exist.`)
    }

    const [sourceFile] = await sourceBucket.file(sourceFileName).download()

    const existingDataJSON = JSON.parse(sourceFile.toString())

    // Apply filtering for invalid data on all objects
    const cleanedData = await filterCorruptedAndLogObjects(existingDataJSON)
    const seenObjects = {}

    let existingTargetData = []
    const [targetFileExists] = await targetBucket.file(targetFileName).exists()

    if (targetFileExists) {
      const [targetFileData] = await targetBucket
        .file(targetFileName)
        .download()
      existingTargetData = JSON.parse(targetFileData.toString())
    }

    let uniqueObjects = cleanedData.filter((obj, index) => {
      if (limit && index >= limit) return false

      const key = `${obj.UUID}_${obj.Property_External_ID}`

      if (
        !existingTargetData.some(
          existingObj =>
            `${existingObj.UUID}_${existingObj.Property_External_ID}` === key
        ) &&
        !seenObjects[key]
      ) {
        obj.SFDC_ID = null
        // Check and replace empty fields with null
        if (
          obj.Property_Services &&
          isEmptyObject(obj.Property_Services.Amenities)
        ) {
          obj.Property_Services.Amenities = null
        }
        if (
          obj.Property_Services &&
          isEmptyObject(obj.Property_Services.Room_Features)
        ) {
          obj.Property_Services.Room_Features = null
        }
        if (isEmptyObject(obj.Subratings)) {
          obj.Subratings = null
        }
        if (isEmptyObject(obj.Property_Ranking)) {
          obj.Property_Ranking = null
        }

        seenObjects[key] = true
        devLogger(`Object '${obj.Property_External_ID}' saved.`, 'info')
        return true
      } else {
        devLogger(
          `Skipping object '${obj.Property_External_ID}', duplication detected`,
          'info'
        )
        return false
      }
    })

    const mergedData = existingTargetData.concat(uniqueObjects)

    if (JSON.stringify(existingTargetData) !== JSON.stringify(mergedData)) {
      const targetFile = targetBucket.file(targetFileName)
      await targetFile.save(JSON.stringify(mergedData, null, 2))
      devLogger(
        `Deduplication completed - Data successfully appended to ${targetFileName} in bucket ${targetBucketName}`
      )
    } else {
      devLogger('No new data appended to target file.', 'info')
    }

    // Send back a response with updates
    res.status(200).json({
      success: true,
      message: 'Data successfully deduplicated and written to target file',
      sourceBucket: sourceBucketName,
      targetBucket: targetBucketName,
      sourceFileName,
      targetFileName
    })
  } catch (error) {
    devLogger(
      `Error reading and writing data to GCS bucket: ${error.message}`,
      'error'
    )
    // Send back an error response
    res.status(500).json({
      success: false,
      error: 'Error reading and writing data to GCS bucket',
      message: error.message
    })
  }
}
function isEmptyObject (obj) {
  return obj && Object.keys(obj).length === 0 && obj.constructor === Object
}
module.exports = { deduplicate }
