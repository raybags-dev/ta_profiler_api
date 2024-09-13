const puppeteerExtra = require('puppeteer-extra')
const puppeteerStealthPlugin = require('puppeteer-extra-plugin-stealth')

const fsPromises = require('fs').promises
const winston = require('winston')
const crypto = require('crypto')
const os = require('os')
const fs = require('fs')
const { constants, existsSync, mkdirSync, createWriteStream } = fs

const { Storage } = require('@google-cloud/storage')
const { execSync } = require('child_process')
const { exec } = require('child_process')
const { v4: uuidv4 } = require('uuid')
const { promisify } = require('util')
const { URL } = require('url')

const cheerio = require('cheerio')
const axios = require('axios')
const path = require('path')

const sqlite3 = require('sqlite3').verbose()
const PQueuePromise = import('p-queue')
const express = require('express')
const router = express.Router()

const cors = require('cors')
const morgan = require('morgan')
const bodyParser = require('body-parser')

module.exports = {
  puppeteerStealthPlugin,
  createWriteStream,
  puppeteerExtra,
  PQueuePromise,
  fsPromises,
  bodyParser,
  existsSync,
  fsSync: fs,
  promisify,
  constants,
  execSync,
  mkdirSync,
  express,
  sqlite3,
  Storage,
  winston,
  cheerio,
  morgan,
  crypto,
  axios,
  uuidv4,
  router,
  path,
  cors,
  exec,
  URL,
  fs,
  os
}
