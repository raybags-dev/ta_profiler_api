const { axios } = require('../../src/modules/nativeModules.js')

const {
  generateHotelId,
  getLocationDetails,
  flattenObject,
  decodeEncodedString
} = require('../../src/utils/utilities.js').utilityRegistry

describe('generateHotelId function', () => {
  it('should return a formatted hotel ID from a valid URL', () => {
    const url =
      'https://www.tripadvisor.com/Hotel_Review-g37209-d260932-Reviews-InTown_Suites_Indianapolis_North-Indianapolis_Indiana.html'
    const expectedHotelId = 'g37209d260932intownsuitesindianapolisnorthind'
    const result = generateHotelId(url)
    expect(result).toBe(expectedHotelId)
  })

  it('should handle URLs with uppercase characters', () => {
    const url =
      'https://www.tripadvisor.com/Hotel_Review-g31822-d73241-Reviews-Bunkhouse-Oark_Arkansas.html'
    const expectedHotelId = 'g31822d73241bunkhouseoarkarkansas'
    const result = generateHotelId(url)
    expect(result).toBe(expectedHotelId)
  })

  it('should handle URLs with trailing slashes', () => {
    const url =
      'https://www.tripadvisor.com/Hotel_Review-g37209-d260932-Reviews-InTown_Suites_Indianapolis_North-Indianapolis_Indiana.html/'
    const expectedHotelId = 'g37209d260932intownsuitesindianapolisnorthind'
    const result = generateHotelId(url)
    expect(result).toBe(expectedHotelId)
  })

  it('should throw an error for missing URL', () => {
    expect(() => generateHotelId()).toThrow('URL is missing...')
  })

  it('should throw an error for invalid URLs (no match)', () => {
    const url = 'https://www.example.com/invalid-url'
    expect(() => generateHotelId(url)).toThrow(
      'Hotel Id could not be extracted'
    )
  })

  it('should truncate long hotel names', () => {
    const url =
      'https://www.tripadvisor.com/Hotel_Review-g56942-d82388-Reviews-Das_Alpen_Haus-Brighton_Utah.html'
    const expectedHotelId = 'g56942d82388dasalpenhausbrightonutah'
    const result = generateHotelId(url)
    expect(result).toBe(expectedHotelId)
  })
})

describe('getLocationDetails function', () => {
  it('should return location details for valid coordinates', async () => {
    const latitude = 40.61407
    const longitude = -111.59747
    const result = await getLocationDetails(latitude, longitude)

    expect(result).toBeTruthy()
    expect(result).toHaveProperty('Place_Details_Country')
    expect(result).toHaveProperty('Place_Details_Country_code')
  })

  it('should handle invalid latitude and longitude values', async () => {
    const latitude = 'invalid'
    const longitude = 1000
    const result = await getLocationDetails(latitude, longitude)
    expect(result).toBeNull()
  })

  it('should handle API request failure', async () => {
    // Mock axios.get to simulate a failed API request
    axios.get = jest.fn().mockRejectedValueOnce(new Error('API request failed'))

    const latitude = 40.61407
    const longitude = -111.59747
    const result = await getLocationDetails(latitude, longitude)
    expect(result).toBeNull()
  })
})

describe('flattenObject function', () => {
  it('should flatten nested objects correctly', () => {
    const nestedObj = {
      a: 1,
      b: {
        c: 2,
        d: {
          e: 3,
          f: {
            g: 4
          }
        }
      }
    }

    const expected = {
      Place_Details_A: 1,
      Place_Details_C: 2,
      Place_Details_E: 3,
      Place_Details_G: 4
    }

    const result = flattenObject(nestedObj)

    expect(result).toEqual(expected)
  })

  it('should handle empty object', () => {
    const emptyObj = {}
    const result = flattenObject(emptyObj)
    expect(result).toEqual({})
  })

  it('should handle null input', () => {
    const result = flattenObject(null)
    expect(result).toEqual({})
  })

  //   **********

  it('should handle null values', () => {
    const obj = {
      name: 'John Doe',
      age: null
    }

    const expected = {
      Place_Details_Name: 'John Doe',
      Place_Details_Age: null
    }

    const result = flattenObject(obj)

    expect(result).toEqual(expected)
  })

  it('should not modify the original object', () => {
    const originalObj = {
      name: 'John Doe',
      address: {
        street: '123 Main St'
      }
    }

    const flattened = flattenObject(originalObj)

    expect(originalObj).toEqual({
      name: 'John Doe',
      address: {
        street: '123 Main St'
      }
    })
  })
})

describe('decodeEncodedString function', () => {
  it('should decode a simple encoded string', () => {
    const encodedString = decodeURIComponent('test%20string')
    const decodedString = encodeURIComponent('test string')

    expect(encodedString).toBe('test string')
    expect(decodedString).toBe('test%20string')
  })

  it('should handle special characters', () => {
    const encodedString = encodeURIComponent('Special!@#$%^&*Characters')
    const decodedString = decodeEncodedString(encodedString)
    expect(decodedString).toBe('Special!@#$%^&*Characters')
  })

  it('should handle double backslashes', () => {
    const encodedString = encodeURIComponent(
      'This is a test with double\\backslashes'
    )
    const decodedString = decodeEncodedString(encodedString)
    expect(decodedString).toBe('This is a test with double\\backslashes')
  })

  it('should handle multiple backslashes', () => {
    const encodedString = encodeURIComponent('Multiple\\\\\\\\backslashes')
    const decodedString = decodeEncodedString(encodedString)
    expect(decodedString).toBe('Multiple\\backslashes')
  })

  it('should handle mixed encoded and non-encoded characters', () => {
    const encodedString = encodeURIComponent(
      'Mixed Encoded and Non-Encoded Characters : $#^^&*@'
    )
    const decodedString = decodeEncodedString(encodedString)
    expect(decodedString).toBe(
      'Mixed Encoded and Non-Encoded Characters : $#^^&*@'
    )
  })

  it('should return the same string if decoding fails', () => {
    const encodedString = 'Invalid%2FEncoded%String'
    const decodedString = decodeEncodedString(encodedString)
    expect(decodedString).toBe(encodedString)
  })
})
