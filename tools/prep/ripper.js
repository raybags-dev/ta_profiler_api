const CODE_AUTHOR = require('./prep_utils/enc_dec_ochestrator.js')

/**
 * @param {boolean} encrypt - True to encrypt files, false to decrypt files.
 */
const encrypt = process.argv[2] === 'true'
CODE_AUTHOR(encrypt)
