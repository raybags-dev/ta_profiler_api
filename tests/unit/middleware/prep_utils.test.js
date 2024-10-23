const enrichHeaders = require('../../../middleware/prepUtils.js')

describe('Header Function', () => {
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
