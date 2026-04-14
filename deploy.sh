#!/bin/bash
# Deploy script for chathub.hasontech.vn
# Usage: ssh root@178.104.135.236 then run this script

set -e

DOMAIN="chathub.hasontech.vn"
APP_DIR="/opt/chathub"
REPO_URL="https://github.com/YOUR_USERNAME/Tu-van-TTHC.git"  # <- update this

echo "=== 1. Install Docker ==="
if ! command -v docker &> /dev/null; then
    curl -fsSL https://get.docker.com | sh
    systemctl enable docker
    systemctl start docker
    echo "Docker installed."
else
    echo "Docker already installed."
fi

echo "=== 2. Install Certbot for SSL ==="
if ! command -v certbot &> /dev/null; then
    apt-get update
    apt-get install -y certbot
    echo "Certbot installed."
else
    echo "Certbot already installed."
fi

echo "=== 3. Get SSL certificate ==="
if [ ! -d "/etc/letsencrypt/live/$DOMAIN" ]; then
    # Stop anything on port 80 temporarily
    docker compose -f "$APP_DIR/docker-compose.prod.yml" down 2>/dev/null || true
    certbot certonly --standalone -d "$DOMAIN" --non-interactive --agree-tos --email admin@hasontech.vn
    echo "SSL certificate obtained."
else
    echo "SSL certificate already exists."
fi

echo "=== 4. Setup app directory ==="
mkdir -p "$APP_DIR"

echo "=== 5. Build & Start ==="
cd "$APP_DIR"
docker compose -f docker-compose.prod.yml down 2>/dev/null || true
docker compose -f docker-compose.prod.yml up -d --build

echo ""
echo "=== DONE ==="
echo "App running at: https://$DOMAIN"
echo ""
echo "Useful commands:"
echo "  docker compose -f docker-compose.prod.yml logs -f        # view logs"
echo "  docker compose -f docker-compose.prod.yml restart backend # restart backend"
echo "  docker compose -f docker-compose.prod.yml down            # stop all"
