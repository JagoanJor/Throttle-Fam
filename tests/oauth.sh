set -eu
export NODE_ENV=production AUTH_TRUST_HOST=true AUTH_URL=https://localhost:3421 NEXTAUTH_URL=https://localhost:3421
export ADMIN_EMAIL=test@example.com ADMIN_PASSWORD=$(openssl rand -hex 14) AUTH_SECRET=$(openssl rand -hex 32) TOKEN_ENCRYPTION_KEY=$(openssl rand -base64 32)
export META_APP_ID=101 THREADS_APP_ID=102 INSTAGRAM_APP_ID=103 META_APP_SECRET=appsecret-test THREADS_APP_SECRET=appsecret-test INSTAGRAM_APP_SECRET=appsecret-test
export META_REDIRECT_URI="" THREADS_REDIRECT_URI="" INSTAGRAM_REDIRECT_URI=""
export TMPDIR="${TMPDIR:-/tmp}"
folder=$(mktemp -d)
node tests/mongo.mjs > "$folder/mongo" &
mongo=$!
trap 'kill "$mongo" ${server:-} || true; rm -f "$folder"/{mongo,cert,key}; rmdir "$folder" || true' EXIT
for i in {1..90}; do grep -q '^mongodb://' "$folder/mongo" && break; sleep 1; done
export MONGODB_URI=$(grep '^mongodb://' "$folder/mongo")
test -n "$MONGODB_URI"
node seed.mjs
export TEST_CERT=$folder/cert TEST_KEY=$folder/key
openssl req -nodes -newkey rsa:2048 -x509 -keyout "$TEST_KEY" -out "$TEST_CERT" -days 1 -subj "/CN=localhost" >/dev/null 2>&1
NODE_EXTRA_CA_CERTS="$TEST_CERT" node tests/oauth-server.mjs &
server=$!
sleep 3
python -u tests/oauth.py
