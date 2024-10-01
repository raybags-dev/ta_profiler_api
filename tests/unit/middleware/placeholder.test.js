const enrichHeaders = require('../../../middleware/prepUtils.js')

describe('Header Enrichment Function', () => {
  test('should enrich headers with default values', () => {
    const inputHeaders = {
      header1: {},
      header2: {}
    }

    const enrichedHeaders = enrichHeaders(inputHeaders)

    expect(enrichedHeaders).toEqual({
      header1: {
        'accept-language': 'en-GB,en-US;q=0.9,en;q=0.8',
        'upgrade-insecure-requests': '1',
        'cache-control': 'max-age=0',
        pragma: 'no-cache',
        priority: 'u=0, i',
        'sec-ch-prefers-color-scheme': 'dark',
        'sec-ch-ua':
          '"Chromium";v="128", "Not;A=Brand";v="24", "Google Chrome";v="128"',
        'sec-ch-ua-arch': '"arm"',
        'sec-ch-ua-bitness': '"64"',
        'sec-ch-ua-form-factors': '"Desktop"',
        'sec-ch-ua-full-version': '"128.0.6613.138"',
        'sec-ch-ua-full-version-list':
          '"Chromium";v="128.0.6613.138", "Not;A=Brand";v="24.0.0.0", "Google Chrome";v="128.0.6613.138"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-model': '""',
        'sec-ch-ua-platform': '"macOS"',
        'sec-ch-ua-platform-version': '"14.6.1"',
        'sec-ch-ua-wow64': '?0',
        'sec-fetch-dest': 'document',
        'sec-fetch-mode': 'navigate',
        'sec-fetch-site': 'same-origin',
        'sec-fetch-user': '?1',
        'user-agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
      },
      header2: {
        'accept-language': 'en-GB,en-US;q=0.9,en;q=0.8',
        'upgrade-insecure-requests': '1',
        'cache-control': 'max-age=0',
        pragma: 'no-cache',
        priority: 'u=0, i',
        'sec-ch-prefers-color-scheme': 'dark',
        'sec-ch-ua':
          '"Chromium";v="128", "Not;A=Brand";v="24", "Google Chrome";v="128"',
        'sec-ch-ua-arch': '"arm"',
        'sec-ch-ua-bitness': '"64"',
        'sec-ch-ua-form-factors': '"Desktop"',
        'sec-ch-ua-full-version': '"128.0.6613.138"',
        'sec-ch-ua-full-version-list':
          '"Chromium";v="128.0.6613.138", "Not;A=Brand";v="24.0.0.0", "Google Chrome";v="128.0.6613.138"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-model': '""',
        'sec-ch-ua-platform': '"macOS"',
        'sec-ch-ua-platform-version': '"14.6.1"',
        'sec-ch-ua-wow64': '?0',
        'sec-fetch-dest': 'document',
        'sec-fetch-mode': 'navigate',
        'sec-fetch-site': 'same-origin',
        'sec-fetch-user': '?1',
        'user-agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
      }
    })
  })

  test('should throw an error for invalid headers object', () => {
    const invalidHeaders = null

    const result = enrichHeaders(invalidHeaders)

    expect(result).toBeNull()
  })

  test('should throw an error for non-object headers', () => {
    const invalidHeaders = 'string'

    const result = enrichHeaders(invalidHeaders)

    expect(result).toBeNull()
  })

  test('should throw an error for headers with non-object properties', () => {
    const invalidHeaders = {
      header1: 'string',
      header2: 123
    }

    const result = enrichHeaders(invalidHeaders)

    expect(result).toBeNull()
  })

  test('should handle an empty headers object', () => {
    const inputHeaders = {}

    const enrichedHeaders = enrichHeaders(inputHeaders)

    expect(enrichedHeaders).toEqual({})
  })
})
