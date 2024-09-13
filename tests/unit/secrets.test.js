const { crypto, fsPromises } = require('../../src/modules/nativeModules.js')

const { toolRegistry } = require('../../tools/toolRegistry.js')
const { devLogger, processSecrets, checkAuthExists } = toolRegistry

jest.mock('fs', () => ({
  promises: {
    readFile: jest.fn(),
    writeFile: jest.fn(),
    access: jest.fn()
  }
}))
jest.mock('crypto', () => ({
  randomBytes: jest.fn(),
  createCipheriv: jest.fn(() => ({
    update: jest.fn(() => 'encrypted'),
    final: jest.fn(() => 'final')
  })),
  createDecipheriv: jest.fn(() => ({
    update: jest.fn(() => 'decrypted'),
    final: jest.fn(() => 'final')
  }))
}))

jest.mock('../../tools/logger.js', () => ({
  logger: jest.fn()
}))

jest.mock('dotenv', () => ({
  config: jest.fn()
}))

jest.mock('../../tools/devLogger.js', () => ({
  devLogger: jest.fn()
}))

// Mock devLogger for 'error' and 'info' levels
beforeEach(() => {
  devLogger.mockClear()
})

// Tests
describe('checkAuthExists', () => {
  it('should handle other errors gracefully', async () => {
    fsPromises.access.mockRejectedValueOnce(new Error('access-error'))

    await expect(checkAuthExists()).rejects.toThrow(new Error('access-error'))
  })
})

describe('processSecrets', () => {
  it('should handle auth state intact', async () => {
    fsPromises.readFile.mockResolvedValueOnce('content')
    crypto.randomBytes.mockReturnValueOnce('iv')

    await processSecrets(false)

    expect(devLogger).toHaveBeenCalledWith(
      'Auth state intact: decrypted',
      'info'
    )
  })

  it('should handle auth state intact', async () => {
    fsPromises.readFile.mockResolvedValueOnce('content')
    crypto.randomBytes.mockReturnValueOnce('iv')

    await processSecrets(false)

    expect(devLogger).toHaveBeenCalledWith(
      'Auth state intact: decrypted',
      'info'
    )
  })

  it('should handle errors gracefully', async () => {
    fsPromises.readFile.mockRejectedValueOnce(new Error('read-error'))

    await processSecrets(true)

    expect(devLogger).toHaveBeenCalledWith(
      'Error processing file: Error: read-error',
      'error'
    )
  })
})
