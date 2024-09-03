const fs = require('fs').promises
const path = require('path')
const crypto = require('crypto')
const { logger } = require('./logger.js')
const { credentialsPlaceholder } = require('../middleware/placeholders.js')
const { findProjectRoot } = require('./handleDataFiles.js')
const { devLogger } = require('../tools/devLogger.js')

require('dotenv').config()

let encryptionKey = process.env?.AUTH_ENCRYPTION_KEY

async function processSecrets (encryptContent) {
  const filePath = 'auth/serviceAccountKey.txt'
  try {
    const content = await fs.readFile(filePath, 'utf-8')
    if (!content.trim())
      throw new Error('Auth content is missing in "auth/serviceAccountKey.txt"')

    // Check if content is currently encrypted
    const isEncrypted = isContentEncrypted(content)

    if (encryptContent && !isEncrypted) {
      const encryptedContent = encrypt(encryptionKey, content)
      await fs.writeFile(filePath, encryptedContent)
      devLogger(`Processing authorization... ${filePath}`, 'info')
    } else if (!encryptContent && isEncrypted) {
      const decryptedContent = decrypt(encryptionKey, content)
      await fs.writeFile(filePath, decryptedContent)
      filePath(`Processing authorization... ${filePath}`, 'info')
    } else {
      devLogger(
        `Auth state intact: ${encryptContent ? 'encrypted' : 'decrypted'}`,
        'info'
      )
    }
  } catch (error) {
    devLogger(`Error processing file: ${error}`, 'error')
  }
}
// Decryption/encryption state test
const isContentEncrypted = content => /^[0-9A-Fa-f]{32}/.test(content)

function encrypt (key, text) {
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv(
    'aes-256-cbc',
    Buffer.from(key, 'hex'),
    iv
  )
  let encrypted = cipher.update(text, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  const encryptedContent = iv.toString('hex') + encrypted
  return encryptedContent
}
function decrypt (key, text) {
  const iv = Buffer.from(text.slice(0, 32), 'hex')
  // Extract the encrypted text
  const encryptedText = text.slice(32)
  const decipher = crypto.createDecipheriv(
    'aes-256-cbc',
    Buffer.from(key, 'hex'),
    iv
  )
  let decrypted = decipher.update(encryptedText, 'hex', 'utf8')
  decrypted += decipher.final('utf8')
  return decrypted
}

async function checkAuthExists () {
  const filePath = 'auth/serviceAccountKey.txt'

  try {
    await fs.access(filePath)
    const fileContent = await fs.readFile(filePath, 'utf8')
    if (!fileContent.trim()) {
      logger('Cloud storage credentials missing.', 'warn')
    }
  } catch (err) {
    if (err.code === 'ENOENT') {
      let msg = `>>> Auth credentials missing. Resolving file path...`
      logger(msg, 'warn')
      const isAuth = await createAuthFolder('auth/serviceAccountKey.txt')

      if (isAuth) return logger('Auth file created.', 'info')
      else logger('Failed to create auth folder/file.')
    } else {
      throw err
    }
  }
}
async function createAuthFolder (filePath) {
  try {
    const currentModuleDir = path.dirname(__filename)
    const projectRoot = await findProjectRoot(currentModuleDir)

    const absolutePath = path.resolve(projectRoot, filePath)
    const parentDir = path.dirname(absolutePath)

    // get placeholder creds
    const testCreds = credentialsPlaceholder()
    await fs.mkdir(parentDir, { recursive: true })
    await fs.writeFile(absolutePath, testCreds, 'utf-8')
    logger(
      `File '${absolutePath}' created. Make sure you replace contents of this file with valid authentication credentials to access could storage.`,
      'info'
    )
    return true
  } catch (error) {
    devLogger(`Error creating file '${filePath}': ${error.message}`, 'error')
    return false
  }
}

module.exports = { processSecrets, checkAuthExists }
