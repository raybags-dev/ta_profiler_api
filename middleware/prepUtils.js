const getRandomAgent = require('../src/resources/agents.js')
module.exports = function (row_headers) {
  try {
    if (!row_headers || typeof row_headers !== 'object') {
      throw new Error('Invalid headers object provided')
    }

    for (let header in row_headers) {
      if (typeof row_headers[header] !== 'object') {
        throw new Error(`Header "${header}" is not an object.`)
      }

      row_headers[header]['accept-language'] = 'en-GB,en-US;q=0.9,en;q=0.8'
      row_headers[header]['upgrade-insecure-requests'] = '1'
      row_headers[header]['cache-control'] = 'no-cache'
      row_headers[header]['pragma'] = 'no-cache'
      row_headers[header]['cache-control'] = 'max-age=0'
      row_headers[header]['priority'] = 'u=0, i'
      row_headers[header]['sec-ch-prefers-color-scheme'] = 'dark'
      row_headers[header]['sec-ch-ua'] =
        '"Chromium";v="128", "Not;A=Brand";v="24", "Google Chrome";v="128"'
      row_headers[header]['sec-ch-ua-arch'] = '"arm"'
      row_headers[header]['sec-ch-ua-bitness'] = '"64"'
      row_headers[header]['sec-ch-ua-form-factors'] = '"Desktop"'
      row_headers[header]['sec-ch-ua-full-version'] = '"128.0.6613.138"'
      row_headers[header]['sec-ch-ua-full-version-list'] =
        '"Chromium";v="128.0.6613.138", "Not;A=Brand";v="24.0.0.0", "Google Chrome";v="128.0.6613.138"'
      row_headers[header]['sec-ch-ua-mobile'] = '?0'
      row_headers[header]['sec-ch-ua-model'] = '""'
      row_headers[header]['sec-ch-ua-platform'] = '"macOS"'
      row_headers[header]['sec-ch-ua-platform-version'] = '"14.6.1"'
      row_headers[header]['sec-ch-ua-wow64'] = '?0'
      row_headers[header]['sec-fetch-dest'] = 'document'
      row_headers[header]['sec-fetch-mode'] = 'navigate'
      row_headers[header]['sec-fetch-site'] = 'same-origin'
      row_headers[header]['sec-fetch-user'] = '?1'
      row_headers[header]['user-agent'] = getRandomAgent()
      /* 
      row_headers[header]['user-agent'] =
         'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
      */
    }

    return row_headers
  } catch (error) {
    console.error(`Error enriching headers: ${error.message}`)
    return null
  }
}
