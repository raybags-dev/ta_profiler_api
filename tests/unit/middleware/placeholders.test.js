const {
  credentialsPlaceholder,
  devDoTEnvContentPlaceholder
} = require('../../../middleware/placeholders.js')

describe('Placeholders Functions', () => {
  describe('credentialsPlaceholder', () => {
    test('should return a valid credentials placeholder string', () => {
      const result = credentialsPlaceholder()

      // Using regular expressions to match key-value patterns with placeholder values
      expect(result).toMatch(/"type": "<testServiceAaccount>"/)
      expect(result).toMatch(/"project_id": "<testProjectName>"/)
      expect(result).toMatch(/"private_key_id": "<privateKey>"/)
      expect(result).toMatch(/"private_key": "<testPrivateKey>"/)
      expect(result).toMatch(/"client_email": "<testClientEmail>"/)
      expect(result).toMatch(/"client_id": "<testClientId>"/)
      expect(result).toMatch(/"auth_uri": "<testAuthUri>"/)
      expect(result).toMatch(/"token_uri": "<testTokenUri>"/)
      expect(result).toMatch(
        /"auth_provider_x509_cert_url": "<testCertificateUri>"/
      )
      expect(result).toMatch(/"client_x509_cert_url": "<testAccount>"/)
    })

    test('should contain placeholders for necessary fields', () => {
      const result = credentialsPlaceholder()

      // Ensure that all the required placeholder fields are present
      expect(result).toContain('<testServiceAaccount>')
      expect(result).toContain('<testProjectName>')
      expect(result).toContain('<privateKey>')
      expect(result).toContain('<testPrivateKey>')
      expect(result).toContain('<testClientEmail>')
      expect(result).toContain('<testClientId>')
      expect(result).toContain('<testAuthUri>')
      expect(result).toContain('<testTokenUri>')
      expect(result).toContain('<testCertificateUri>')
      expect(result).toContain('<testAccount>')
    })
  })

  describe('devDoTEnvContentPlaceholder', () => {
    test('should return a valid .env content placeholder string', () => {
      const result = devDoTEnvContentPlaceholder()

      expect(result).toMatch(/AUTH_ENCRYPTION_KEY=\w+/)
      expect(result).toMatch(/PROXY_ENDPOINT=http:\/\/.+/)
      expect(result).toMatch(/NODE_ENV=development/)
      expect(result).toMatch(
        /PUPPETEER_EXECUTABLE_PATH=\/usr\/bin\/google-chrome-stable/
      )
    })

    test('should contain placeholders for environment variables', () => {
      const result = devDoTEnvContentPlaceholder()

      // Ensure that the required environment variables are present
      expect(result).toContain('AUTH_ENCRYPTION_KEY')
      expect(result).toContain('PROXY_ENDPOINT')
      expect(result).toContain('NODE_ENV')
      expect(result).toContain('PUPPETEER_EXECUTABLE_PATH')
    })

    test('should set NODE_ENV to development', () => {
      const result = devDoTEnvContentPlaceholder()

      expect(result).toContain('NODE_ENV=development')
    })
  })
})
