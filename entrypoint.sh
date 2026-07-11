#!/bin/bash
set -e

CERT_DIR="${CERT_DIR:-/app/certs}"
mkdir -p "$CERT_DIR"

CERT_PATH="$CERT_DIR/cert.pem"
KEY_PATH="$CERT_DIR/key.pem"

LAN_IP="$(hostname -I | awk '{print $1}')"
if [ -z "$LAN_IP" ]; then
  LAN_IP="127.0.0.1"
fi

echo "Generating self-signed certificate for SAN IP: $LAN_IP"
openssl req -x509 -nodes -newkey rsa:2048 \
  -keyout "$KEY_PATH" -out "$CERT_PATH" \
  -days 365 \
  -subj "/CN=$LAN_IP" \
  -addext "subjectAltName=IP:$LAN_IP"

export SSL_CERT="$CERT_PATH"
export SSL_KEY="$KEY_PATH"

exec python server/app.py
