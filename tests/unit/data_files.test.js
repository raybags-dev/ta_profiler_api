const {
  fsPromises,
  puppeteerExtra
} = require('../../src/modules/nativeModules.js')

const { toolRegistry } = require('../../tools/toolRegistry.js')
const { findProjectRoot } = toolRegistry

const { testBrowserIntegrity } = require('../../src/proxy/proxy.js')

describe('findProjectRoot function', () => {
  let currentDir = './'

  it('should return the project root directory when package.json is found', async () => {
    jest.spyOn(fsPromises, 'access').mockResolvedValue()

    const projectRoot = await findProjectRoot(currentDir)
    expect(projectRoot).toBe(currentDir)
  })

  it('should throw an error when package.json is not found in any parent directory', async () => {
    jest
      .spyOn(fsPromises, 'access')
      .mockRejectedValue(new Error('File not found'))

    await expect(findProjectRoot(currentDir)).rejects.toThrowError(
      'Could not find project root.'
    )
  })

  it('should traverse parent directories until package.json is found', async () => {
    jest
      .spyOn(fsPromises, 'access')
      .mockRejectedValueOnce(new Error('File not found'))
      .mockResolvedValueOnce()

    const projectRoot = await findProjectRoot(currentDir)
    expect(projectRoot).toBe('.')
  })
})
