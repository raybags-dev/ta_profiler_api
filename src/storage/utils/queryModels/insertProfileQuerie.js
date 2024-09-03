const insertMainTableQuery = `
INSERT INTO main_table (
  UUID, Property_External_ID, SFDC_ID, Hotel_Id, Hotel_Name, Accounter_ID, SFDC_Account_Name, 
  City, Country, State, Street, Postal_Code, Continent, Accommodation_Type, Number_of_Rooms, 
  Star_Rating, Total_Number_of_Reviews, Hotel_Description, Phone_Number, Near_By_Airport, 
  Geolocation_Id, Location_Identifier, Brand_Name, Sub_Brand_Name, Coordinates, Place_Details, 
  Languages, Property_Services, Property_Styles, Subratings, Currency, Higher_Price_Range, 
  Lower_Price_Range, Average_Price_Range, Average_Price_Based_On, Property_Ranking, Ranking_String, 
  Meta_Description, Has_Traveler_Choice_Award, Full_Address, Known_As, FAQs, Review_Summary, 
  Review_Summary_Overview, Formerly_Known_As, URL, Regional_Base_URL, Created_Date, Updated_Date
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
`
module.exports = { insertMainTableQuery }
