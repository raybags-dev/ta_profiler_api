const { v4: uuidv4 } = require('uuid')
const { generateUUID } = require('../../tools/uuidGen.js')

jest.mock('uuid', () => ({ v4: jest.fn() }))

// test uuid generator
describe('test generateUUID', () => {
  it('should generate a UUID', () => {
    const mockedUUID = 'mocked-uuid'
    uuidv4.mockReturnValueOnce(mockedUUID)

    const result = generateUUID()

    expect(result).toBe(mockedUUID)
    expect(uuidv4).toHaveBeenCalled()
  })
})
