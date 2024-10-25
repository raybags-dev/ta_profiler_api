const processAllFiles = require('./core_files.js')

module.exports = async function (run_pipeline) {
  try {
    const folders = [
      'configurations',
      'middleware',
      'startUp',
      'headers',
      'src/routes',
      'src/proxy',
      'src/modules',
      'src/spiders',
      'src/routes',
      'src/compilers',
      'src/controllers',
      'src/storage/clients',
      'src/storage/utils/queryModels'
    ]

    await processAllFiles(run_pipeline, folders)
  } catch (e) {
    console.error(e.message)
  }
}
