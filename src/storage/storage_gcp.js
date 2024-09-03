const { Storage } = require('@google-cloud/storage')
const fs = require('fs').promises
const { logger } = require('../../tools/logger.js')
const { devLogger } = require('../../tools/devLogger.js')
const { saveProfileToDatabase } = require('./storageWorker.js')

/**
 * Saves data to local file system and/or cloud bucket based on flags.
 *
 * @param {Object} data - The data to save.
 * @param {string} filePath - The local file path where data should be saved.
 * @param {Object} [options] - Options object.
 * @param {boolean} [options.saveToFS=true] - Flag to save data to the fs.
 * @param {boolean} [options.saveToCloud=true] - Flag to save data to the cloud.
 * @returns {Promise<void>}
 */

async function writeToBucket (dataToSave) {
  if (!dataToSave) return
  try {
    const bucketName = 'revinate_ta_landing'
    const storage = await getServiceAccountStorage('auth/serviceAccountKey.txt')

    const bucket = storage.bucket(bucketName)
    const fileName = generateTimestampedFileName()
    const file = bucket.file(fileName)

    const [fileExists] = await file.exists()

    let existingDataJSON = []

    if (fileExists) {
      const [existingData] = await file.download()
      const existingDataString = existingData.toString()

      if (existingDataString.trim() !== '') {
        existingDataJSON = JSON.parse(existingDataString)
      }
    }

    // Check for existing object with the same Property_External_ID
    const existingDuplicate = existingDataJSON.find(
      obj => obj.Property_External_ID === dataToSave.Property_External_ID
    )
    let logObject

    if (existingDuplicate) {
      logObject = {
        status: 'failed',
        state: false,
        message: `Property with property_Id: '${dataToSave.Property_External_ID}' is a duplicate, skipping writing to bucket`,
        fileName: `${fileName}`,
        bucketName: `${bucketName}`
      }
      logger(logObject, 'error')
    } else {
      existingDataJSON.push(dataToSave)
      await file.save(JSON.stringify(existingDataJSON, null, 2))
      logObject = {
        status: 'completed',
        state: true,
        message: 'Object saved',
        fileName: fileName,
        bucketName: bucketName
      }
      logger(logObject, 'info')
    }
  } catch (error) {
    let msg = error.message
    if (msg.includes('The incoming JSON object does not contain')) {
      devLogger(
        `Storage credentials missing from <auth/serviceAccountKey.txt>`,
        'warn'
      )
      logger(
        `Storage credentials missing from <auth/serviceAccountKey.txt>`,
        'warn'
      )
      return
    }
    if (msg.includes('1E08010C:DECODER routines::unsupported')) {
      devLogger(
        `Invalid storage Credentials in <serviceAccountKey.txt>`,
        'warn'
      )
    }
    devLogger(`Error writing data to GCS bucket: ${error}`, 'warn')
    logger(`Error writing data to bucket: ${error}`, 'warn')
  }
}

function generateTimestampedFileName () {
  const currentDate = new Date()
  const formattedDate = currentDate
    .toISOString()
    .split('T')[0]
    .replace('-', '_')
  // return `test_dataset_${formattedDate}.json`
  return `test1_dataset_2024-08-07.json`
}
async function getServiceAccountStorage (serviceAccountKeyPath) {
  try {
    const serviceAccountKeyString = await fs.readFile(
      serviceAccountKeyPath,
      'utf-8'
    )
    const loadedCredsObject = await JSON.parse(serviceAccountKeyString)

    const storage = new Storage({
      projectId: loadedCredsObject.project_id,
      credentials: {
        type: loadedCredsObject.type,
        project_id: loadedCredsObject.project_id,
        private_key_id: loadedCredsObject.private_key_id,
        private_key: loadedCredsObject.private_key,
        client_email: loadedCredsObject.client_email,
        client_id: loadedCredsObject.client_id,
        auth_uri: loadedCredsObject.auth_uri,
        token_uri: loadedCredsObject.token_uri,
        auth_provider_x509_cert_url:
          loadedCredsObject.auth_provider_x509_cert_url,
        client_x509_cert_url: loadedCredsObject.client_x509_cert_url
      }
    })

    return storage
  } catch (error) {
    logger(`Error reading service account key: ${error}`, 'error')
    throw error
  }
}

async function saveToFileSystem (object, filePath) {
  try {
    await fs.appendFile(filePath, JSON.stringify(object, null, 2) + '\n')
    return true
  } catch (e) {
    console.log(e)
    logger(`Something went wrong: ${e}`)
    throw new Error(
      'Error in <saveToFileSystem>: Object could not be saved to local file'
    )
  }
}

async function saveData (data, filePath, flags) {
  if (!data || data == undefined) throw new Error('There is no data to save')
  try {
    const [saveToFS, saveToCloud, saveToDB] = flags

    if (saveToCloud) {
      await writeToBucket(data)
    }
    if (saveToFS) {
      await saveToFileSystem(data, filePath)
    }
    if (saveToDB) {
      await saveProfileToDatabase(data)
    }
  } catch (e) {
    let msg =
      'SQLITE_CONSTRAINT: UNIQUE constraint failed: main_table.Property_External_ID'
    if (e.message.includes(msg)) {
      return logger(
        `Duplicate detected for <${data.Property_External_ID}>, skipping save`,
        'warn'
      )
    }
    logger(`Something went wrong in <saveData func> ${e}`)
  }
}

module.exports = { saveData, writeToBucket, getServiceAccountStorage }
