// envLoader.test.js
const envLoader = require('../../../middleware/envLoader.js')
jest.mock('dotenv', () => ({
  config: jest.fn(() => ({
    parsed: {
      TEST_VAR: 'testValue',
      ANOTHER_VAR: 'anotherValue'
    }
  }))
}))

describe('envLoader', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('should load a single environment variable', () => {
    const result = envLoader('TEST_VAR')
    expect(result).toEqual({ TEST_VAR: 'testValue' })
  })

  it('should load multiple environment variables', () => {
    const result = envLoader(['TEST_VAR', 'ANOTHER_VAR'])
    expect(result).toEqual({
      TEST_VAR: 'testValue',
      ANOTHER_VAR: 'anotherValue'
    })
  })

  it('should return default values for missing variables', () => {
    const result = envLoader(['TEST_VAR', 'MISSING_VAR'], 'defaultValue')
    expect(result).toEqual({
      TEST_VAR: 'testValue',
      MISSING_VAR: 'defaultValue'
    })
  })

  it('should return null for missing variables if no default value is provided', () => {
    const result = envLoader('MISSING_VAR')
    expect(result).toEqual({ MISSING_VAR: null })
  })

  it('should load all environment variables when "*" is passed', () => {
    const result = envLoader('*')
    expect(result).toEqual({
      TEST_VAR: 'testValue',
      ANOTHER_VAR: 'anotherValue'
    })
  })

  it('should warn when an environment variable is not found and no default value is provided', () => {
    console.warn = jest.fn() // Mock console.warn
    envLoader('MISSING_VAR')

    expect(console.warn).toHaveBeenCalledWith(
      "Environment variable 'MISSING_VAR' not found in development mode."
    )
  })

  it('should not warn when an environment variable is not found but a default value is provided', () => {
    console.warn = jest.fn() // Mock console.warn
    envLoader('MISSING_VAR', 'defaultValue')

    expect(console.warn).not.toHaveBeenCalled()
  })
})
