## Why

There is currently no code in this project. We want a self-contained prototype demonstrating real-time, multi-user object manipulation in WebVR: several players, each wearing a headset (or using a desktop/mobile fallback), share a single floating cube and can jointly rotate it in place by grabbing one of its marked vertices with a tracked hand. This validates a lightweight A-Frame + Python stack for collaborative VR interaction before investing in a larger project.

## What Changes

- New A-Frame client scene: a stylised, near-transparent blue cube floating in mid-air at a fixed position, with a small yellow sphere marking a grab point on each of its 8 vertices.
- New grab-and-rotate interaction: a player point-and-grabs a yellow grab point with a tracked hand (VR controller or mouse-ray fallback) and, while holding, dragging the hand rotates the cube in place around its own center (position stays fixed; only orientation changes). Multiple players can grab different points; when more than one hand holds the cube simultaneously, their rotational input is combined.
- New per-player HUD: a screen-fixed text panel (green monospace text on a black background) in the upper part of each player's view, continuously showing the cube's current rotation on each axis (X/Y/Z, in degrees).
- New multiplayer synchronization: cube orientation, grab state (which point, held by whom), and remote players' hand/head positions are broadcast in real time so every connected client sees a consistent, live view of the shared cube and of each other. Primary target for this prototype is 2 simultaneous players, though the design accommodates a few more.
- New Python backend: a small server that serves the static A-Frame client and relays real-time state between connected clients (session/room handling, cube state broadcast, hand/grab relay), using Flask + Flask-SocketIO.
- New Docker packaging: the server runs in a Docker container on this machine, serving over HTTPS (self-signed certificate, generated as part of the container setup) so that headsets on the local network can enter WebXR mode, not just browsers on `localhost`.

## Capabilities

### New Capabilities
- `vr-scene`: The A-Frame scene setup — floating transparent blue cube, yellow vertex grab-point markers, lighting/environment, camera rig with hand/controller tracking and desktop fallback.
- `cube-grab-interaction`: Detecting a grab on a vertex point, tracking hand movement while held, and rotating the cube in place (fixed position, changing orientation only) from one or more simultaneous grabs.
- `rotation-hud`: Per-player screen-fixed HUD text (green on black) showing the cube's live rotation per axis.
- `multiplayer-sync`: Real-time propagation of cube orientation, grab ownership, and remote player hand/head poses to all connected clients, plus join/leave handling.
- `game-server`: Python backend serving the client and acting as the real-time relay/state authority for a game session, packaged to run in Docker.

### Modified Capabilities
(none — this is a new, empty project)

## Impact

- New repository content: an A-Frame-based static client (HTML/JS assets) and a Python server application.
- New runtime dependency: Docker (and Docker Compose optionally) to run the server locally.
- New network surface: the server listens on a local port and serves both static assets and a real-time transport (WebSocket, over HTTPS/WSS) for multiplayer state; only intended for local/LAN use in this prototype.
- New self-signed TLS certificate generated as part of the Docker build/startup; each connecting device must accept a browser security warning once.
- No existing code, specs, or infrastructure are affected since the project is currently empty.
