set -e
export ADMIN_EMAIL=test@example.com ADMIN_PASSWORD=$(openssl rand -hex 14) AUTH_SECRET=$(openssl rand -hex 32) NEXTAUTH_URL=http://localhost:3000 CLOUDINARY_CLOUD_NAME=sample CRON_SECRET=$(openssl rand -hex 24) TOKEN_ENCRYPTION_KEY=$(openssl rand -base64 32)
temp=$(mktemp)
node tests/mongo.mjs > "$temp" &
mongo=$!
trap 'kill "$mongo" ${server:-} || true; rm -f "$temp"' EXIT
for i in {1..90}; do grep -q '^mongodb://' "$temp" && break; sleep 1; done
export MONGODB_URI=$(grep '^mongodb://' "$temp")
test -n "$MONGODB_URI"
node seed.mjs
node --import tsx tests/jobs.ts
NODE_ENV=production AUTH_TRUST_HOST=true node tests/server.mjs &
server=$!
sleep 2
curl --noproxy "*" -sS -o /dev/null -w "%{http_code}" http://localhost:3000/admin
python -u tests/smoke.py
