const fs = require('fs').promises
const path = require('path')
const { constants } = require('fs')
const { devLogger } = require('../tools/devLogger.js')

async function findProjectRoot (currentDir) {
  const knownFile = 'package.json'

  while (true) {
    try {
      await fs.access(path.join(currentDir, knownFile), fs.constants.F_OK)
      return currentDir
    } catch (error) {
      const parentDir = path.dirname(currentDir)
      if (parentDir === currentDir) {
        throw new Error(`Could not find project root.`)
      }
      currentDir = parentDir
    }
  }
}

async function ensureFilesExist () {
  const filesToEnsure = [
    'localData/ta_collected_profiles.txt',
    'localData/ta_regionalEndpoint.txt',
    'localData/ta_endpoints.txt',
    'logs/invalidObjectData.log',
    'logs/invalidUrls.log',
    'logs/urls.log',
    'logs/error.log',
    'logs/info.log',
    'logs/warn.log',
    'logs/logfile.log'
  ]

  const currentModuleUrl = require.resolve('path')
  const currentModuleDir = path.dirname(currentModuleUrl)
  const projectRoot = await findProjectRoot(currentModuleDir)

  try {
    await removeCustomPuppeteerProfile()
    for (const filePath of filesToEnsure) {
      const absolutePath = path.resolve(projectRoot, filePath)
      await fs.access(absolutePath, fs.constants.F_OK)
    }
  } catch (error) {
    for (const filePath of filesToEnsure) {
      const absolutePath = path.resolve(projectRoot, filePath)
      const parentDir = path.dirname(absolutePath)

      try {
        await fs.mkdir(parentDir, { recursive: true })
        await fs.writeFile(absolutePath, '', 'utf-8')
        devLogger(`File '${absolutePath}' created.`, 'info')
      } catch (error) {
        devLogger(
          `Error creating file '${absolutePath}': ${error.message}`,
          'error'
        )
      }
    }
  }
}
async function updateFolderPermissions (folderPath) {
  try {
    await fs.chmod(
      folderPath,
      constants.S_IRWXU |
        constants.S_IRGRP |
        constants.S_IXGRP |
        constants.S_IROTH
    )
    return true
  } catch (error) {
    devLogger(`Error updating folder permissions: ${error.message}`, 'error')
    return false
  }
}
async function removeCustomPuppeteerProfile () {
  const folderPath = path.join(process.cwd(), 'custom_puppeteer_profile')
  try {
    const stat = await fs.stat(folderPath)
    if (stat.isDirectory()) {
      await fs.rm(folderPath, { recursive: true, force: true })
      return true
    } else {
      return false
    }
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false
    } else {
      throw error
    }
  }
}

module.exports = {
  findProjectRoot,
  ensureFilesExist,
  updateFolderPermissions
}
