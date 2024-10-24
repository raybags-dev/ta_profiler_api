function credentialsPlaceholder () {
  return `
    {
      "type": "<testServiceAaccount>",
      "project_id": "<testProjectName>",
      "private_key_id": "<privateKey>",
      "private_key": "<testPrivateKey>",
      "client_email": "<testClientEmail>",
      "client_id": "<testClientId>",
      "auth_uri": "<testAuthUri>",
      "token_uri": "<testTokenUri>",
      "auth_provider_x509_cert_url": "<testCertificateUri>",
      "client_x509_cert_url": "<testAccount>"
    }`
}

function devDoTEnvContentPlaceholder () {
  return `AUTH_ENCRYPTION_KEY=d1d036a42e_test_keycfe3f_example_1234
PROXY_ENDPOINT=http://fdhs_test-rotate:jehasdh@p.testproxies.io:30
NODE_ENV=development
PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome-stable
`
}

module.exports = { credentialsPlaceholder, devDoTEnvContentPlaceholder }
