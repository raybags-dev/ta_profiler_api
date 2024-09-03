const path = require('path')
const { beforeAll } = require('@jest/globals')

const { handleExceptions } = require('../middleware/errors.js')
const { loadConfigs } = require('../configurations/ochestrator.js')
const { deleCustomFolder } = require('../tools/cleaner.js')

let custom_folder

async function setupTestEnvironment () {
  beforeAll(async () => {
    try {
      const configs_ = await handleExceptions(loadConfigs)()
      custom_folder = configs_.headless_custom_profile

      const folderPath = path.resolve(__dirname, custom_folder)
      await deleCustomFolder(folderPath)
    } catch (error) {
      console.error('Error during setup:', error)
      throw error
    }
  })
}

module.exports = { setupTestEnvironment, custom_folder }
