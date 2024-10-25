#!/bin/sh

/decrypt.sh

npm run start &

API_PID=$!

npm run client-start

wait $API_PID
