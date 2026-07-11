# VR Multiplayer Cube

A small prototype: several players (VR headset or desktop browser) share a floating
cube and rotate it together by grabbing one of its 8 yellow vertex markers and
dragging. Built with A-Frame (client) and Flask + Flask-SocketIO (server).

## Running it

Build and start the container:

```bash
docker compose up --build
```

or without Compose:

```bash
docker build -t vr-cube .
docker run --rm --network host vr-cube
```

The container runs with `network_mode: host` (Linux only) so it shares the host
machine's network stack directly. This matters because the entrypoint script
detects "the LAN IP" by running `hostname -I` *inside the container* — with
Docker's default bridge networking that returns an internal Docker-only address
(e.g. `172.x.x.x`) that nothing else on your network can reach; with host
networking it correctly returns your PC's real LAN-facing IP. The self-signed
certificate is generated for that IP, and the app also binds directly to it
(no port-mapping needed — the `PORT` env var, `5000` by default, is the port
opened directly on the host).

## Connecting

Find this machine's actual LAN IP (e.g. `hostname -I` or `ip addr` on this PC —
NOT anything printed as a Docker-internal address) and open
`https://<that-ip>:5000` from any browser on the same network:

- **Desktop browser**: works with just a mouse — look around by dragging, click a
  yellow marker and drag to rotate the cube.
- **VR headset browser** (e.g. Quest Browser): navigate to the same URL over the
  LAN, enter VR using the on-screen button, and grab a marker with a controller
  trigger.

All connecting clients join the same shared session automatically — there is no
login or room selection.

## Accepting the self-signed certificate

Because the TLS certificate is self-signed (there's no real certificate authority
for a local prototype), every device needs to accept a one-time browser security
warning before it can load the page:

1. Navigate to `https://<host-machine-ip>:5000`.
2. The browser will show a privacy/security warning ("Your connection is not
   private", "Warning: Potential Security Risk", etc.).
3. Choose the option to proceed anyway (e.g. "Advanced" → "Proceed to ... (unsafe)").
4. This is required because WebXR only allows entering VR from a secure (HTTPS)
   context, and a self-signed certificate is the simplest way to get HTTPS without
   a real domain/CA for local/LAN use.

This step must be repeated once per device (and again if the certificate changes,
e.g. after the container restarts with a different LAN IP) — until it's accepted,
the WebXR "Enter VR" button will not appear on headset browsers.

## Notes

- State (cube orientation, grabs) is kept in memory only and resets when the
  server restarts.
- This is a local/LAN prototype: no accounts, no persistence, no production
  hardening.

## Troubleshooting

- **Headset can't connect / times out**: this almost always means it's being
  given a Docker-internal IP instead of the host's real LAN IP. Confirm you're
  running with `network_mode: host` / `--network host`, and that the IP you're
  entering in the headset browser matches this machine's LAN IP (check with
  `hostname -I` or `ip addr` *on this PC*, not inside the container).
- If this machine has multiple network interfaces, `hostname -I` may list
  several IPs; the entrypoint script uses the first one. If the wrong interface
  gets picked (e.g. a VPN or virtual adapter instead of your Wi-Fi/Ethernet),
  the headset won't be able to reach it — check the "Generating self-signed
  certificate for SAN IP: ..." line in the container logs to see which one was
  chosen.
- Make sure the host machine's firewall allows inbound connections on the
  configured port from your LAN.
