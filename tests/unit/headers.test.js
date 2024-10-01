const path = require('path')
const fsPromises = require('fs').promises

const { HEADERS } = require('../../headers/headers.js')

describe('Headers file existence and content', () => {
  const headersPath = path.join(__dirname, '../../headers/headers.js')

  // Test if the headers file exists
  it('should check if headers.js file exists', async () => {
    await fsPromises.access(headersPath).catch(() => {
      throw new Error(`File does not exist: ${headersPath}`)
    })
  })

  // Test if the HEADERS object is defined and structured correctly
  it('should export a HEADERS object with specific keys', () => {
    expect(HEADERS).toBeDefined()
    expect(HEADERS).toHaveProperty('getTAUrlHeaders')
    expect(HEADERS).toHaveProperty('singleTA_propertyHeaders')
    expect(HEADERS).toHaveProperty('getGoogleSearchHeaders')
    expect(HEADERS).toHaveProperty('directTASearchHeaders')
  })

  // Test the structure of each header in HEADERS
  it('should have the correct structure for getTAUrlHeaders', () => {
    const expectedHeaders = {
      accept: expect.any(String),
      cookie: expect.any(String),
      'sec-fetch-user': expect.any(String),
      'user-agent': expect.any(String)
    }
    expect(HEADERS.getTAUrlHeaders).toMatchObject(expectedHeaders)
  })

  it('should have the correct structure for singleTA_propertyHeaders', () => {
    const expectedHeaders = {
      accept: expect.any(String),
      cookie: expect.any(String),
      'sec-fetch-user': expect.any(String),
      'user-agent': expect.any(String)
    }
    expect(HEADERS.singleTA_propertyHeaders).toMatchObject(expectedHeaders)
  })

  it('should have the correct structure for getGoogleSearchHeaders', () => {
    const expectedHeaders = {
      authority: expect.any(String),
      accept: expect.any(String),
      cookie: expect.any(String),
      'sec-fetch-user': expect.any(String),
      'user-agent': expect.any(String)
    }
    expect(HEADERS.getGoogleSearchHeaders).toMatchObject(expectedHeaders)
  })

  it('should have the correct structure for directTASearchHeaders', () => {
    const expectedHeaders = {
      accept: expect.any(String),
      cookie: expect.any(String),
      referer: expect.any(String),
      'accept-language': expect.any(String),
      'upgrade-insecure-requests': expect.any(String),
      'cache-control': expect.any(String),
      'user-agent': expect.any(String)
    }
    expect(HEADERS.directTASearchHeaders).toMatchObject(expectedHeaders)
  })
})
