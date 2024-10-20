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
  return `
AUTH_ENCRYPTION_KEY=d1d036a42e4e8a66aa9dcf3d30d68cfe3f4d0e17c3cb1dc7e5ee239916ef28a9
PROXY_ENDPOINT=http://fdhs7dfhjqieghfdraybag5389gdweg-rotate:jeh7v58786s54d6fro5iihiklskdajlivhGFTlkasdklbhjjas5asdh@p.webshare.io:80
NODE_ENV=development
PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome-stable
`
}

module.exports = { credentialsPlaceholder, devDoTEnvContentPlaceholder }
