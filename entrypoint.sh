#!/bin/sh

# Start the API service in the background
npm run start:api &

# Capture the PID of the API service
API_PID=$!

# Start the UI service
npm run start:ui

# Wait for the UI service to finish
wait $API_PID
