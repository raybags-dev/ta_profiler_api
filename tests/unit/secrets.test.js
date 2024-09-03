const fs = require('fs').promises
const crypto = require('crypto')
const {
  processSecrets,
  checkAuthExists
} = require('../../tools/secretsProcessor.js')
const { devLogger } = require('../../tools/devLogger.js')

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
    fs.access.mockRejectedValueOnce(new Error('access-error'))

    await expect(checkAuthExists()).rejects.toThrow(new Error('access-error'))
  })
})

describe('processSecrets', () => {
  it('should handle auth state intact', async () => {
    fs.readFile.mockResolvedValueOnce('content')
    crypto.randomBytes.mockReturnValueOnce('iv')

    await processSecrets(false)

    expect(devLogger).toHaveBeenCalledWith(
      'Auth state intact: decrypted',
      'info'
    )
  })

  it('should handle auth state intact', async () => {
    fs.readFile.mockResolvedValueOnce('content')
    crypto.randomBytes.mockReturnValueOnce('iv')

    await processSecrets(false)

    expect(devLogger).toHaveBeenCalledWith(
      'Auth state intact: decrypted',
      'info'
    )
  })

  it('should handle errors gracefully', async () => {
    fs.readFile.mockRejectedValueOnce(new Error('read-error'))

    await processSecrets(true)

    expect(devLogger).toHaveBeenCalledWith(
      'Error processing file: Error: read-error',
      'error'
    )
  })
})

// const fs = require('fs').promises
// const crypto = require('crypto')
// const {
//   processSecrets,
//   checkAuthExists
// } = require('../../tools/secretsProcessor.js')
// const { devLogger } = require('../../tools/devLogger.js')

// jest.mock('fs', () => ({
//   promises: {
//     readFile: jest.fn(),
//     writeFile: jest.fn(),
//     access: jest.fn()
//   }
// }))
// jest.mock('crypto', () => ({
//   randomBytes: jest.fn(),
//   createCipheriv: jest.fn(() => ({
//     update: jest.fn(() => 'encrypted'),
//     final: jest.fn(() => 'final')
//   })),

//   createDecipheriv: jest.fn(() => ({
//     update: jest.fn(() => 'decrypted'),
//     final: jest.fn(() => 'final')
//   }))
// }))

// jest.mock('../../tools/logger.js', () => ({
//   logger: jest.fn()
// }))

// jest.mock('dotenv', () => ({
//   config: jest.fn()
// }))

// // Mock console.error
// const originalConsoleError = console.error
// beforeEach(() => {
//   console.error = jest.fn()
// })
// afterEach(() => {
//   console.error = originalConsoleError
// })
// // Mock console.log
// const originalConsoleLog = console.log
// beforeEach(() => {
//   console.log = jest.fn()
// })
// afterEach(() => {
//   console.log = originalConsoleLog
// })

// describe('checkAuthExists', () => {
//   it('should handle other errors gracefully', async () => {
//     fs.access.mockRejectedValueOnce(new Error('access-error'))

//     await expect(checkAuthExists()).rejects.toThrow(new Error('access-error'))
//   })
// })

// describe('processSecrets', () => {
//   it('should handle auth state intact', async () => {
//     fs.readFile.mockResolvedValueOnce('content')
//     crypto.randomBytes.mockReturnValueOnce('iv')
//     await processSecrets(false)
//     expect(console.log).toHaveBeenCalledWith('Auth state intact: decrypted')
//   })
//   it('should handle auth state intact', async () => {
//     fs.readFile.mockResolvedValueOnce('content')
//     crypto.randomBytes.mockReturnValueOnce('iv')

//     await processSecrets(false)

//     expect(console.log).toHaveBeenCalledWith('Auth state intact: decrypted')
//   })
//   it('should handle errors gracefully', async () => {
//     fs.readFile.mockRejectedValueOnce(new Error('read-error'))

//     await processSecrets(true)

//     expect(console.error).toHaveBeenCalledWith(
//       'Error processing file:',
//       new Error('read-error')
//     )
//   })
// })
