const db = require('./clients/dbConnector.js')

const { toolRegistry } = require('../../tools/toolRegistry.js')
const { testDatabase } = toolRegistry

const { logger } = require('../../middleware/loggers.js')

const {
  insertMainTableQuery
} = require('./utils/queryModels/insertProfileQuerie.js')
const {
  createTables
} = require('./utils/queryModels/createProfileTableQuery.js')

// Initialize database and create tables
db.serialize(() => {
  db.exec(createTables, err => {
    if (err) logger(`Error creating tables: ${err.message}`, 'error')
    else {
      testDatabase()
        .then(result => result && result)
        .catch(err => logger(`db validation failed: ${err}`, 'warn'))
    }
  })
})

// Save profile to the database
async function saveProfileToDatabase (data) {
  return new Promise((resolve, reject) => {
    db.serialize(async () => {
      try {
        const values = [
          data.UUID,
          data.Property_External_ID,
          data.SFDC_ID,
          data.Hotel_Id,
          data.Hotel_Name,
          data.Accounter_ID,
          data.SFDC_Account_Name,
          data.City,
          data.Country,
          data.State,
          data.Street,
          data.Postal_Code,
          data.Continent,
          data.Accommodation_Type,
          data.Number_of_Rooms,
          data.Star_Rating,
          data.Total_Number_of_Reviews,
          data.Hotel_Description,
          data.Phone_Number,
          data.Near_By_Airport,
          data.Geolocation_Id,
          data.Location_Identifier,
          data.Brand_Name,
          data.Sub_Brand_Name,
          JSON.stringify(data.Coordinates),
          JSON.stringify(data.Place_Details),
          JSON.stringify(data.Languages),
          JSON.stringify(data.Property_Services),
          JSON.stringify(data.Property_Styles),
          JSON.stringify(data.Subratings),
          data.Currency,
          data.Higher_Price_Range,
          data.Lower_Price_Range,
          data.Average_Price_Range,
          data.Average_Price_Based_On,
          JSON.stringify(data.Property_Ranking),
          data.Ranking_String,
          data.Meta_Description,
          data.Has_Traveler_Choice_Award,
          data.Full_Address,
          data.Known_As,
          JSON.stringify(data.FAQs),
          data.Review_Summary,
          data.Review_Summary_Overview,
          data.Formerly_Known_As,
          data.URL,
          data.Regional_Base_URL,
          data.Created_Date,
          data.Updated_Date
        ]
        // Insert data into main_table
        const lastID = await insertRecord(insertMainTableQuery, values)
        // Log and resolve the promise
        logger(
          `Recorded '${data.UUID}' saved to database with ID ${lastID}`,
          'info'
        )
        resolve('Data saved successfully')
      } catch (error) {
        let msg =
          'Error saving profile: SQLITE_CONSTRAINT: UNIQUE constraint failed'
        if (error.message.includes(msg)) {
          logger(`Duplicate detected: skipping save!`, 'error')
          return reject(error)
        }
        reject(error)
      }
    })
  })
}

function insertRecord (query, values) {
  return new Promise((resolve, reject) => {
    db.run(query, values, function (err) {
      if (err) {
        reject(err)
      } else {
        resolve(this.lastID)
      }
    })
  })
}

module.exports = { saveProfileToDatabase }
