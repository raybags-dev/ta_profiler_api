const fs = require('fs').promises
const path = require('path')

async function loadData () {
  const filePath = 'localData/ta_collected_profiles.txt'

  try {
    const data = await fs.readFile(filePath, 'utf8')
    if (!data) {
      return []
    }

    const objects = data
      .trim()
      .split(/}\s*{/)
      .map((obj, index, array) => {
        if (index === 0) {
          return JSON.parse(obj + '}')
        } else if (index === array.length - 1) {
          return JSON.parse('{' + obj)
        } else {
          return JSON.parse('{' + obj + '}')
        }
      })

    return objects
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error('File not found!')
    }
    console.log(error.message)
    return error
  }
}

async function getCollectedProfiles (req, res) {
  try {
    if (!req.body) {
      return res.status(400).json('Invalid request')
    }

    const { save_to_fs, save_to_cloud, page = 1, pageSize = 500 } = req.body

    if (save_to_fs !== true || save_to_cloud !== false) {
      return res.status(400).json({
        status: 400,
        message: 'Data peeping is only possible if save_to_fs is enabled.'
      })
    }

    // Always load fresh data from the file
    const cachedData = await loadData()

    const total = cachedData.length
    const totalPages = Math.ceil(total / pageSize)
    const currentPage = Math.min(Math.max(page, 1), totalPages)
    const startIndex = (currentPage - 1) * pageSize
    const endIndex = Math.min(startIndex + pageSize, total)

    const pageData = cachedData.slice(startIndex, endIndex)

    return res.status(200).json({
      status: 200,
      message: 'Successfully retrieved data.',
      total_count: total,
      data: pageData,
      currentPage,
      totalPages
    })
  } catch (error) {
    console.error('Error:', error)
    return res.status(500).json({
      status: 500,
      message: 'Something went wrong!'
    })
  }
}
module.exports = { getCollectedProfiles }
