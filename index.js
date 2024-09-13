const {
  express,
  cors,
  morgan,
  bodyParser
} = require('./src/modules/nativeModules.js')

const startUp = require('./start/startup.js')
const routesHandler = require('./src/compilers/routesCompile.js')

const app = express()

app.use(cors())
app.use(bodyParser.json())
app.use(express.urlencoded({ extended: true }))
app.use(express.json())
app.use(morgan('tiny'))

routesHandler(app)
startUp(app)
