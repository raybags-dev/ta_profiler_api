# Trip Advisor Crawler API

This is a web crawler API for scraping tripAdvisor property profiles and creating property profiles in any  specif region.

## Prerequisite 
1. Runtime environment: `NodeJs`
2. Framework: `express`
   
  - Node.js >=20.16.0
    - If not installed, use brew: 
    ```bash
    brew install node
    ```

    - OR with nvm:
    ```bash
    # installs nvm (Node Version Manager)
    curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash

    # download and install Node.js (you may need to restart the terminal)
    `nvm install 20`

    # verifies the right Node.js version is in the environment
    node -v # should print `v**.**.*`

    # verifies the right NPM version is in the environment
    npm -v # should print `**.*.***`
    ```

  - npm (node-package-manager) - will install automatically if Node.js is installed


## Guide

1. Open the terminal, navigate to the project folder and run:
    ```bash
    npm install
    ```

    You should see output like this:
    ```bash
    npm WARN deprecated crypto@1.0.1: This package is no longer supported. It's now a built-in Node module. If you've depended on crypto, you should switch to the one that's built-in.
    npm WARN deprecated jest-environment-jsdom-sixteen@2.0.0: jest@26 ships with jsdom@16, so there is no reason to use this module
    npm WARN deprecated abab@2.0.6: Use your platform's native atob() and btoa() methods instead
    npm WARN deprecated @babel/plugin-proposal-optional-chaining@7.21.0: This proposal has been merged to the ECMAScript standard and thus this plugin is no longer maintained. Please use @babel/plugin-transform-optional-chaining instead.
    npm WARN deprecated domexception@2.0.1: Use your platform's native DOMException instead
    npm WARN deprecated w3c-hr-time@1.0.2: Use your platform's native performance.now() and performance.timeOrigin.
    npm WARN deprecated gcs-resumable-upload@6.0.0: gcs-resumable-upload is deprecated. Support will end on 11/01/2023

    added 837 packages, and audited 838 packages in 5s

    83 packages are looking for funding
      run `npm fund` for details

    found 0 vulnerabilities
    ```

## Note

- Environment variables required for the application to run are  `AUTH_ENCRYPTION_KEY` `NODE_ENV`, `PUPPETEER_EXECUTABLE_PATH` and `PROXY_ENDPOINT`. They are stored in a `.env` file.

- Create this file `.env` (should be created automatically) in the root of the project, and paste the following, along with their values:

    ```bash
    AUTH_ENCRYPTION_KEY=<encryption key>
    PROXY_ENDPOINT=<proxy-endpoint> # ie. http://fdhs_test-rotate:jehasdh@p.testproxies.io:30
    NODE_ENV=development
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome-stable
    ```
- Decrypt files: You'll need the encryption key saved in .env file for this to work - feel free to reachout for credentials @[raybags-dev](https://github.com/raybags-dev) - baguma.github@gmail.com.  Run:
    ```bash
    chmod +x decrypt.sh && ./decrypt.sh
    ```
    

1. Run the command:
    ```bash
    npm run dev-start
    ```
    This should start a local development server on your machine at port 5001.

    If you see output like below in your terminal, then you've successfully started a local dev server on your machine running the API. In case of any error or warnings logs, resolve them accordingly. 

   ```bash
      2024-10-24T06:46:59.034Z is_db_connected: true 
      2024-10-24T06:46:59.038Z db_validation_passed: true
      2024-10-24T06:46:59.059Z memory_usage: 32.61 MB
      2024-10-24T06:46:59.119Z curren_time: 2024-10-24T06:46:59.058Z
      2024-10-24T06:46:59.179Z environment: development
      2024-10-24T06:46:59.239Z current_user: guest_user
      2024-10-24T06:46:59.299Z is_custom_profile: true
      2024-10-24T06:46:59.359Z custom_profile_name: customProfile
      2024-10-24T06:46:59.418Z server_running_on_port: 5001
   ```

## Endpoints

- You can send requests to the server using any client like POSTMAN. 
- These are the available endpoints:
1. Collected and saves regional base URL in `localData/ta_regionalEndpoint.txt`
    - Method: POST
    - URL: `http://localhost:<PORT>/saleforce/api/v1/get-regional-base-url?region=<region>` ie. virginia, amsterdam, or london
    - Returned response:
    ```json
    {
        "status": "success",
        "isDone": true,
        "message": "https://www.tripadvisor.com/Hotels-g28967-Virginia-Hotels.html"
    }
    ```
    - ### Regional baseUrl Search with Filters

      You can enhance your regional search by using the `filters` query string. This allows you to apply specific criteria to narrow down search results.

      - **Available Filters**: A comprehensive list of supported filter values and their definitions is available in the `src/utils/utilityData/filters.js` file.
      - **Example Endpoint**: Below is an example of how the final API endpoint should look when filters are applied:
       `http://localhost:<PORT>/saleforce/api/v1/get-regional-base-url?region=<region>&filters=<filterKey1>,<filterKey2>`

        ```js
        Replace `<filterKey1>,<filterKey2>` with the relevant filter keys.
        ```
      - For a california regional `5-star`, `5 average rating`, with a `best-of-the-best travellers'` choice award, `resort`, with a `pool` and `business-themed` property search, the final endpoint would look like this: 
        - `http://localhost:5001/saleforce/api/v1/get-regional-base-url?region=california&filters=hotel_class_5,av_traveller_rating5,t_choice_best_award,type_resort,has_pool,style_business`  

2. Collects all TripAdvisor property endpoints and saves collected URLs in `localData/ta_endpoints.txt`
    - Method: POST
    - Payload:
     ```bash
        {
            "use_proxy": true,
            "regional_property_total_count": "500"
        }
      ```
    - URL: `http://localhost:<PORT>/saleforce/api/v1/collect_ta_urls`
    - Response:
  
    ```bash
    {
        "message": "Url collection process completed successfully!",
        "data": [
            "https://www.tripadvisor.com/Hotel_Review-g58313-d122939-Reviews-Williamsburg_Inn_An_Official_Colonial_Williamsburg_Hotel-Williamsburg_Virginia.html",
            "https://www.tripadvisor.com/Hotel_Review-g57809-d21309776-Reviews-Comfort_Inn_Suites-Harrisonburg_Virginia.html",
            "https://www.tripadvisor.com/Hotel_Review-g58337-d619694-Reviews-Comfort_Suites_Wytheville-Wytheville_Virginia.html",
            "https://www.tripadvisor.com/Hotel_Review-g60824-d896990-Reviews-Hampton_Inn_Suites_Fredericksburg_at_Celebrate_Virginia-Fredericksburg_Virginia.html"
            // ... other URLs ...
        ]
    }
    ```

3. Initiates collection (download, parsing, modeling, validation) of TripAdvisor property profile objects and saves to local file in `localData/ta_collected_profiles.txt`
    - Method: POST
      - Payload:
     ```bash
    {
      "headless_mode": true,
      "save_to_fs": true,
      "save_to_cloud": false,
      "use_proxy": true,
      "profile_count_depth": "2000" # sets limit to the number of profile objects you want to process. Useful for testing
    }
    ```
    - URL: `http://localhost:<PORT>/saleforce/api/v1/collect-ta-property-profiles`

     Response:
    ```json
    {
        "status": "Process started...",
        "isDone": false,
        "message": "The crawling process to collect property profiles has started and could take some time to finish."
    }
    ```
      - Inspect `localData/ta_collected_profiles.txt`, you should start seeing data being appended to this file. 

4. Returns the current application configuration object 
   - Method: POST
   - URL: `http://localhost:<PORT>/saleforce/api/v1/get-configurations`

     - Returned response:
    ```bash
    {
      "headless_custom_profile": <String>,
      "headless_mode": <Boolean>,
      "save_to_fs": <Boolean>,
      "save_to_db": <Boolean>,
      "save_to_cloud": <Boolean>,
      "use_proxy": <Boolean>,
      "stop_crawling_in": <Integer>,
      "profile_count_depth": <Integer>,
      "max_page_limiter": <Integer>,
      "regional_property_total_count": <Integer>,
      "_search_text": <String> # No need to use this field - instead filters can be used.
    }
      ```

5. Sets/saves configuration. All fields must be in the payload for a successful save to the config.json file (single source of truth for server configurations)
  - Method: POST
  - URL: `http://localhost:<PORT>/saleforce/api/v1/set-configurations`

  - Payload:
    ```bash
    {
      "headless_custom_profile": <String>,
      "headless_mode": <Boolean>,
      "save_to_fs": <Boolean>,
      "save_to_db": <Boolean>,
      "save_to_cloud": <Boolean>,
      "use_proxy": <Boolean>,
      "stop_crawling_in": <Integer>,
      "profile_count_depth": <Integer>,
      "max_page_limiter": <Integer>,
      "regional_property_total_count": <Integer>,
      "_search_text": <String> # under implimentation - Not working at the moment 
    }
    ```
  - Note: If successfully saved, the response will also include the saved object. 
  
6. Returns paginated property profiles (in batches of 500 entries) and the request metadata. 
  - Method: POST
  - URL: `http://localhost:<PORT>/saleforce/api/v1/get-collected-profiles`

  - Payload (the save options below can not all be false):
    ```bash
    {
      "save_to_fs": <Boolean>,
      "save_to_cloud": <Boolean>,
      "save_to_db": <Boolean>,
    }
    ```

    Response:
    ```json
       {
          "status": 200,
          "total_count": 1500,
          "currentPage": 1,
          "totalPages": 3,
          "message": "Successfully retrieved data.",
          "data": [...,...]
      }
    ```

7. Sends a  `STOP` signal to the server. This facilitates closure and cleanup of existing instances of headless browsers and open pages.
  - Method: POST
  - URL: `http://localhost:<PORT>/saleforce/api/v1/stop-process`

    Response:
    ```json
    "Process stopped"
    ```
    
8. Sanitizes headless chrome instance incase of `Singleton` errors.
  - Method: POST
  - URL: `http://localhost:<PORT>/saleforce/api/v1/sanitize-chrome`

    Response:
    ```json
    {
      "state": "success",
      "message": "chrome-custom-profile sanitized"
    }

9. Updates browser headers and cookies.
  - Method: POST
  - URL: `http://localhost:<PORT>/saleforce/api/v1/update-ta-headers`

- Payload:
    ```bash
    {
      "type": "regional_search", # type options:['regional_search', 'individual_search']
      "key_word":"beijing" # region who's ta headers to update
    }
    ```

  Response:
  ```bash
    {
      "status": "success",
      "isHeadersUpdated": true,
      "message": {
            "accept-language": "en-US,en;q=0.9",
            "upgrade-insecure-requests": "1",
            "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
            "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
            "cookie": "COOKIE",
            "sec-ch-ua": "\" Not;A Brand\";v=\"99\", \"Google Chrome\";v=\"127\", \"Chromium\";v=\"127\"",
            "sec-ch-ua-mobile": "?0",
            "sec-ch-ua-platform": "\"Mac OS X\""
      }
    }
  ```

    - The extracted headers above, are parsed and written in the `headers/headers.js` file, replacing old header objects.

## Logs

Log files are located in `logs/*.log` (e.g., `error.log`, `info.log`, `warn.log`). These logs include system logs and runtime logs such as errors, warnings, failed and retried downloads, frequencies, invalid objects, and object `metadata`.


## Running Application
### Testing
```bash
run `npm test`
```

output example:
```bash
    ----------------|---------|----------|---------|---------|-------------------
    | File             | % Stmts   | % Branch   | % Funcs   | % Lines   | Uncovered Line #s   |
    | ---------------- | --------- | ---------- | --------- | --------- | ------------------- |
    | All files        | 29.58     | 13.9       | 29.78     | 29.71     |
    | configurations   | 68.29     | 37.93      | 100       | 68.29     |
    | ...strator.js    | 68.29     | 37.93      | 100       | 68.29     | ...61,65,79,83-92   |
    | middleware       | 30.55     | 4.34       | 50        | 31.42     |
    | errors.js        | 26.31     | 0          | 50        | 26.31     | 3-20,31-32          |
    | ...allenge.js    | 35.29     | 10         | 50        | 37.5      | 6-19,24             |
    | src/proxy        | 68.42     | 39.13      | 60        | 67.93     |
    | proxy.js         | 68.42     | 39.13      | 60        | 67.93     | ...87-188,221-246   |
    | src/utils        | 10.78     | 6.12       | 9.61      | 10.85     |
    | utilities.js     | 10.78     | 6.12       | 9.61      | 10.85     | 58-59,95-872        |
    | tools            | 34        | 25.92      | 36.84     | 33.83     |
    | cleaner.js       | 12.5      | 5.88       | 14.28     | 12.5      | 6-71,77-91          |
    | ...taFiles.js    | 28.88     | 33.33      | 25        | 28.88     | 23-90               |
    | logger.js        | 52.5      | 23.07      | 100       | 52.5      | 10,40-65            |
    | ...ocessor.js    | 38.09     | 44.44      | 50        | 37.7      | ...4,78-83,90-110   |
    | uuidGen.js       | 100       | 100        | 100       | 100       |
    | ---------------- | --------- | ---------- | --------- | --------- | ------------------- |
    Test Suites: 9 passed, 9 total
    Tests:       45 passed, 45 total
    Snapshots:   0 total
    Time:        8.484 s
```

### Development
To start the application in development mode run:
```bash
npm run dev-start
```

### Production
To start the application in production mode run:
```bash
npm start
```

## Configurations:
A configuration layer has been added to easen the operation process. The configuration `.json` file is located in `configurations/configs.json`

### Below are the configuration settings used in this application:

```js
  {
    'headless_mode', // Boolean: Whether to run in headless mode or not.
    'headless_custom_profile', // String: Path to the custom headless browser profile.
    'save_to_fs', // Boolean: Save data to the local filesystem.
    'save_to_db', // Boolean: Save data to the database.
    'use_proxy', // Boolean: Use a proxy for web requests.
    'save_to_cloud', // Boolean: Save data to the cloud.
    'stop_crawling_in', // Integer: back_off value | min -> 180000 milliseconds (3min) | max -> 86400000 milliseconds (24hrs) - min is set if value is null/undefined
    'profile_count_depth', // Integer: Used to define the depth of profile processing.
    'max_page_limiter', // Integer: Limits the number of endpoints processed by the profileSpider in parallel concurrently. If null or an empty string is provided, the system will calculate url count to be processed based on machine CPU count and memory (meaning 50 endpoints maybe processed per request at a given time)
    'regional_property_total_count', // Integer: Total count used to compute pagination | min -> 30 (which is the number of urls on one page).
    '_search_text' // No need to use this field - instead filters can be used.
  }
```

##  Configurations details

1. **``headless_custom_profile``:**
   - **Type:** String
   - **Description:** Name of the custom Puppeteer profile used for headless browsing.

2. **``headless_mode``:**
   - **Type:** Boolean
   - **Description:** Indicates whether the application runs in headless mode (`true`) or not (`false`) - with `false`, you should see the browser UI. For efficiency this should always be set to `true`

3. **``save_to_fs``:**
   - **Type:** Boolean
   - **Description:** Determines whether data should be saved to the file system (`true`) or not (`false`).

4. **``save_to_db``:**
   - **Type:** Boolean
   - **Description:** Determines whether data should be saved to a local database SQlite3 (`true`) or not (`false`).

5. **``save_to_cloud``:**
   - **Type:** Boolean
   - **Description:** Specifies whether data should be saved to the cloud (`true`) or not (`false`).
  
6. **``stop_crawling_in``:**
   - **Type:** Integer
   - **Description:** Backoff value for the spider to stop/resume per 100 objects. 
     - Min value: 180000 milliseconds (3min)
     - Max value: 86400000 milliseconds (24hrs) 
     - Default value: 180000 milliseconds (3min)

7. **``profile_count_depth``:**
   - **Type:** Integer
   - **Description:** Limits the number of property profiles processed based on this depth value. If set to an integer,  the number of profiles ulrs correspodning to this value will be processed. If set to "", or "null" the entire url catalogue will be processed. Set this to null for collecting production data.

8. **``max_page_limiter``:**
   - **Type:** Integer
   - **Description:** Limits the number of endpoints processed by the profileSpider in parallel concurrently. If null or an empty string is provided, the system will calculate url count to be processed based on machine CPU count and memory (meaning 50 endpoints maybe processed per request at a given time).
  
9. **``regional_property_total_count``:**
   - **Type:** Integer
   - **Description:** Limits the number of regional property endpoints to be collected. If set to an integer,  the number of ulrs correspodning to this value will be collected. If set to "", or "null" the entire url catalogue will be collected from all pages calculated. Set this to null for collecting all endpoints.

10. ~~**``_search_text``:**~~
   ~~- **Type:** String~~
   ~~- **Description:** This configuration provides ability to customise search results for collecting regional urls. This setting if not null, will override the ~~`req.query.region` query string from the cliet. see example below:~~
     ~~- If this is the setting in `configs.json`  `"_search_text": "hotels in kampala"` , the region value in the example below will be replaced from the below, ~~
    ~~http://localhost:5001/saleforce/api/v1/get-regional-base-url?region=amsterdam~~
    to the below
    ~~http://localhost:5001/saleforce/api/v1/get-regional-base-url?region=hotels+in+kampala~~

    
## Note:
- Ensure all configurations are correctly set in `configs.json` file before running the application.
- Modify these settings as per your runtime requirement.
- ALl configurations are required.
- For <save_to_fs>, <save_to_db> and <save_to_cloud>, all save options can never be false. 


# React UI (In Development)

## Overview

React UI(rquires further development) This interface should provide you with a a simple organized way to interact with the application's features. (Still needs work and some endpoints have not been connected ie. sending a stop single)

## Features

## Installation

Starting up the UI should be done after the server is running. navigate to `/app_ui` and run the commands below:
 
1. **Install Dependencies**: 
```bash
npm install
```
2. **Run tests**:
```bash
npm test
```
3. **Start application**:
```bash
npm start
```


## Docker

1. **Pull images**:
   - To pull the images, run: 
  ```bash
  docker compose pull
  ```
1. **Start the application**:
   - Once the images are ready, you can start the app by running: 
  ```bash
  docker compose up
  ```

  - You should see ouput like the below:
  
 ```bash
   Attaching to api-1, ui-1
   ui-1   | /docker-entrypoint.sh: /docker-entrypoint.d/ is not empty, will attempt to perform configuration
   ui-1   | /docker-entrypoint.sh: Looking for shell scripts in /docker-entrypoint.d/
   ui-1   | /docker-entrypoint.sh: Launching /docker-entrypoint.d/10-listen-on-ipv6-by-default.sh
   ui-1   | 10-listen-on-ipv6-by-default.sh: info: Getting the checksum of /etc/nginx/conf.d/default.conf
   ui-1   | 10-listen-on-ipv6-by-default.sh: info: Enabled listen on IPv6 in /etc/nginx/conf.d/default.conf
   ui-1   | /docker-entrypoint.sh: Sourcing /docker-entrypoint.d/15-local-resolvers.envsh
   ui-1   | /docker-entrypoint.sh: Launching /docker-entrypoint.d/20-envsubst-on-templates.sh
   ui-1   | /docker-entrypoint.sh: Launching /docker-entrypoint.d/30-tune-worker-processes.sh
   ui-1   | /docker-entrypoint.sh: Configuration complete; ready for start up
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: using the "epoll" event method
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: nginx/1.27.1
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: built by gcc 13.2.1 20240309 (Alpine 13.2.1_git20240309) 
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: OS: Linux 6.10.0-linuxkit
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: getrlimit(RLIMIT_NOFILE): 1048576:1048576
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: start worker processes
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: start worker process 30
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: start worker process 31
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: start worker process 32
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: start worker process 33
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: start worker process 34
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: start worker process 35
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: start worker process 36
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: start worker process 37
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: start worker process 38
   ui-1   | 2024/08/30 21:23:12 [notice] 1#1: start worker process 39
   api-1  | 
   api-1  | > trip-advisor-crawler@1.0.1 start
   api-1  | > node index.js
   api-1  | 
   api-1  | [2024-08-30T21:23:14.492Z] [INFO]: Connected to <ta_profiles> db
   api-1  | {"level":"info","message":"[2024-08-30T21:23:14.492Z] [INFO]: Connected to <ta_profiles> db"}
   api-1  | > (2024-08-30T21:23:14.718Z): is_database_integrity: true
   api-1  | [2024-08-30T21:23:14.791Z] [INFO]: {"db_connected":true,"db_storage_state":"ready","column_count":50,"row_count":0}
   api-1  | {"level":"info","message":"[2024-08-30T21:23:14.791Z] [INFO]: {\"db_connected\":true,\"db_storage_state\":\"ready\",\"column_count\":50,\"row_count\":0}"}
   api-1  | [2024-08-30T21:23:14.797Z] [INFO]: Database is empty
   api-1  | {"level":"info","message":"[2024-08-30T21:23:14.797Z] [INFO]: Database is empty"}
   api-1  | > (2024-08-30T21:23:14.806Z): Error during cleanup: EBUSY: resource busy or locked, rmdir '/app/customProfile'
   api-1  | > (2024-08-30T21:23:16.953Z): 
   api-1  | > Testing browser integrity...
   api-1  | > (2024-08-30T21:23:17.546Z): Visiting https://example.com
   api-1  | > (2024-08-30T21:23:19.219Z): Page title: Example Domain
   api-1  | > (2024-08-30T21:23:19.464Z): Browser integrity established!
   api-1  | > (2024-08-30T21:23:19.514Z): memory_usage: 36.86 MB
   api-1  | > (2024-08-30T21:23:19.515Z): curren_time: 8/30/2024, 9:23:19 PM
   api-1  | > (2024-08-30T21:23:19.515Z): environment: production
   api-1  | > (2024-08-30T21:23:19.515Z): current_user: guest_user
   api-1  | > (2024-08-30T21:23:19.515Z): is_custom_profile: true
   api-1  | > (2024-08-30T21:23:19.515Z): custom_profile_name: customProfile
   api-1  | > (2024-08-30T21:23:19.515Z): server_running_on_port: 5001
 ```

   - Examin the output if all looks good, you should be good to send request to the server.
  
1. **Stop the application**:
   - To stop the application, run: 
  ```bash
    docker compose down ----volumes
  ```

Note: 
- The option to customize the Puppeteer folder was removed because the folder is mounted as a volume in Docker and needs to remain constant to ensure consistent application behavior
- The base image is using platform `linux/arm64` . If changes are made on API source code, rebuild the image using 
```bash
docker build -f Dockerfile.api --platform linux/arm64 -t t-a-crawler-api:latest .
```