const { path } = require('./src/modules/nativeModules.js')

module.exports = {
  transform: {
    '^.+\\.js$': 'babel-jest'
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1'
  },
  setupFilesAfterEnv: ['./__tests__/setup.js'],
  testPathIgnorePatterns: ['/__tests__/setup.js', '/node_modules/(?!chalk)']
}
