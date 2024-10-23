const filters = require('../../src/utils/utilityData/filters.js')

describe('Filters', () => {
  let filterValues

  beforeAll(() => {
    filterValues = Object.values(filters())
  })

  test('should not contain empty spaces within values', () => {
    filterValues.forEach(value => {
      expect(value).not.toMatch(/\s+/)
    })
  })

  test('should not have empty string values', () => {
    filterValues.forEach(value => {
      expect(value).not.toBe('')
    })
  })

  test('should not have leading or trailing special characters', () => {
    filterValues.forEach(value => {
      expect(value).toMatch(/^[a-zA-Z0-9].*[a-zA-Z0-9]$/)
    })
  })

  test('should end with either a number or alphabetic character', () => {
    filterValues.forEach(value => {
      expect(value).toMatch(/[a-zA-Z0-9]$/)
    })
  })
})
