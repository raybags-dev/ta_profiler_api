const { devLogger } = require('../../tools/devLogger.js')

async function parseCurlForHeaders (req, res) {
  const curlObject = req.body.query
  if (!curlObject || typeof curlObject !== 'string') {
    devLogger('Invalid input. Please provide a valid cURL command.', 'info')
    return res.status(403).json({
      status: 'error',
      message: 'Invalid input. Please provide a valid cURL command.'
    })
  }
  const headers = {}
  const matches = curlObject.match(/-H\s+['"](.*?)['"]/g)
  if (matches) {
    matches.forEach(match => {
      const [key, value] = match.split(':').map(part => part.trim())
      headers[key] = value
    })
  }
  devLogger(headers, 'info')
  res.status(200).json({ status: 'success', message: 'headers updated!' })
  return headers
}

module.exports = { parseCurlForHeaders }
