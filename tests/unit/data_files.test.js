const puppeteer = require('puppeteer-extra')
const path = require('path')
const fs = require('fs').promises

const { findProjectRoot } = require('../../tools/handleDataFiles.js')
const { testBrowserIntegrity } = require('../../src/proxy/proxy.js')

describe('findProjectRoot function', () => {
  let currentDir = './'

  it('should return the project root directory when package.json is found', async () => {
    jest.spyOn(fs, 'access').mockResolvedValue()

    const projectRoot = await findProjectRoot(currentDir)
    expect(projectRoot).toBe(currentDir)
  })

  it('should throw an error when package.json is not found in any parent directory', async () => {
    jest.spyOn(fs, 'access').mockRejectedValue(new Error('File not found'))

    await expect(findProjectRoot(currentDir)).rejects.toThrowError(
      'Could not find project root.'
    )
  })

  it('should traverse parent directories until package.json is found', async () => {
    jest
      .spyOn(fs, 'access')
      .mockRejectedValueOnce(new Error('File not found'))
      .mockResolvedValueOnce()

    const projectRoot = await findProjectRoot(currentDir)
    expect(projectRoot).toBe('.')
  })
})
