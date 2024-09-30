const express = require('express')
const cors = require('cors')
const morgan = require('morgan')
const bodyParser = require('body-parser')

const startUp = require('./startUp/startUpHandler.js')
const routesHandler = require('./src/compilers/routesCompile.js')

const app = express()

app.use(cors())
app.use(bodyParser.json())
app.use(express.urlencoded({ extended: true }))
app.use(express.json())
app.use(morgan('tiny'))

routesHandler(app)
startUp(app)
