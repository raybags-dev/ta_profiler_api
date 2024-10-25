#!/bin/bash

# Path to your project
PROJECT_DIR=$(pwd)
# Navigate to the project directory
cd "$PROJECT_DIR" || { echo "Directory '$PROJECT_DIR' not found"; exit 1; }
# Run the encryption script
npm run decrypt-files || { echo "Decryption failed"; exit 1; }