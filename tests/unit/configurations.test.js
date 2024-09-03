const fs = require('fs')
const path = require('path')

const CONFIG_PATH = path.resolve(__dirname, '../../configurations/configs.json')
const REQUIRED_KEYS = [
  'dev_port',
  'headless_custom_profile',
  'headless_mode',
  'save_to_fs',
  'save_to_cloud',
  'use_proxy',
  'profile_count_depth',
  'regional_property_total_count',
  '_search_text'
]

describe('Configurations', () => {
  let config

  beforeAll(() => {
    const configFile = fs.readFileSync(CONFIG_PATH, 'utf-8')
    config = JSON.parse(configFile)
  })

  test('should have all required keys', () => {
    REQUIRED_KEYS.forEach(key => {
      expect(config).toHaveProperty(key)
    })
  })
})
