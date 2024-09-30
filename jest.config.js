module.exports = {
  testEnvironment: 'node',
  verbose: true,
  collectCoverage: true,
  transform: {
    '^.+\\.jsx?$': 'babel-jest',
    '^.+\\.mjs$': 'babel-jest'
  },
  moduleNameMapper: {
    '^node:([^/]+)$': '$1'
  },
  transformIgnorePatterns: ['/node_modules/(?!cheerio)']
}
