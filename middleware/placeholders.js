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

module.exports = { credentialsPlaceholder }
