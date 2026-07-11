## 1. Project scaffolding & Docker

- [x] 1.1 Create project layout: `server/` (Python app) and `server/static/` (A-Frame client assets)
- [x] 1.2 Add `requirements.txt` with `flask`, `flask-socketio`, `eventlet`
- [x] 1.3 Write `Dockerfile` (python:3.12-slim base, install requirements, copy app, expose configurable port, run server as entrypoint)
- [x] 1.4 Add self-signed certificate generation to the container **entrypoint script** (not the build stage): determine the container's LAN IP with `hostname -I | awk '{print $1}'` and pass it to `openssl req` as the certificate's Subject Alternative Name (SAN) so the generated cert+key is valid for the address headsets actually connect to
- [x] 1.5 Write `docker-compose.yml` (or documented `docker run` command) mapping the configurable port to the host
- [x] 1.6 Verify `docker build` and container start succeed with a placeholder "hello" route served over HTTPS before adding real features

## 2. Server: static hosting & realtime skeleton

- [x] 2.1 Implement Flask app serving `index.html` and static assets from `server/static/`
- [x] 2.2 Initialize Flask-SocketIO with `eventlet` async mode, using the generated self-signed cert/key as its `ssl_context`
- [x] 2.3 Implement connect/disconnect handlers that log/track connected client IDs
- [x] 2.4 Read listening port from an environment variable with a sensible default

## 3. Server: shared session state & event handling

- [x] 3.1 Implement in-memory session state: cube orientation (quaternion), map of grab-point-id -> holder client ID
- [x] 3.2 On client connect, send current cube orientation and current grab-state snapshot to that client only
- [x] 3.3 Implement `grab` event handler: reject if point already held, otherwise mark point held by sender and broadcast grab-state update
- [x] 3.4 Implement `release` event handler: clear holder for that point and broadcast grab-state update
- [x] 3.5 Implement `rotate_delta` event handler: apply an incoming per-grab incremental quaternion, combine (sum-then-normalize) with any other deltas received in the same tick
- [x] 3.6 Implement a fixed-rate broadcast loop (~20 Hz) that sends the current cube orientation to all connected clients
- [x] 3.7 On client disconnect, release any grab points held by that client and broadcast the resulting grab-state update
- [x] 3.8 Implement `pose` event handler that relays a sending client's head/hand pose to all other connected clients

## 4. Client: A-Frame scene

- [x] 4.1 Set up base A-Frame scene (`<a-scene>`) with WebXR support and a camera rig entity supporting both headset and desktop cursor-based interaction
- [x] 4.2 Add the floating cube entity at a fixed position with a near-transparent blue material
- [x] 4.3 Add 8 yellow grab-point marker entities, one per cube vertex, parented to the cube so they inherit its rotation
- [x] 4.4 Give each grab-point marker a larger invisible hit-target so it's easier to grab than its visible size suggests
- [x] 4.5 Add basic lighting/environment so the cube and grab points are clearly visible

## 5. Client: grab-and-rotate interaction

- [x] 5.1 Implement a custom A-Frame component that detects grab-start (`triggerdown`/`mousedown` while intersecting a grab-point marker)
- [x] 5.2 On grab-start, record the cube-local vertex direction and initial hand/cursor position, and emit a `grab` event to the server
- [x] 5.3 While held, compute the incremental rotation from hand/cursor movement (arcball-style: cross product for axis, dot product for angle) each frame and emit `rotate_delta` events to the server
- [x] 5.4 On grab-end (`triggerup`/`mouseup`/release), stop emitting rotation deltas for that grab and emit a `release` event to the server
- [x] 5.5 Apply the server-broadcast cube orientation to the cube entity each time an update is received, using `slerp` interpolation between updates for smoothness
- [x] 5.6 Visually highlight a grab-point marker when it becomes held (locally or by a remote player) and restore it when released

## 6. Client: multiplayer networking integration

- [x] 6.1 Add the Socket.IO client library and establish a connection to the server on scene load
- [x] 6.2 On connect, apply the initial cube orientation and grab-state snapshot received from the server
- [x] 6.3 Subscribe to server broadcasts for cube orientation and grab-state updates and reflect them in the scene
- [x] 6.4 Periodically emit the local player's head/hand pose to the server
- [x] 6.5 On receiving remote pose events, create/update a simple visual representation (e.g. a head + hand markers) for each remote player
- [x] 6.6 Remove a remote player's representation when the server reports that player has disconnected

## 7. Client: rotation HUD

- [x] 7.1 Add a screen-fixed `a-text` + background plane entity parented to the camera, positioned in the upper part of the view
- [x] 7.2 Style the HUD as green monospace text on a black background
- [x] 7.3 Convert the cube's current orientation (quaternion) to per-axis Euler degrees for display
- [x] 7.4 Update the HUD text whenever the cube's orientation changes, whether driven by the local player or a remote player

## 8. Integration testing & polish

- [x] 8.1 Manually test with two browser tabs/clients: verify grabbing different points and rotating together produces a consistent shared orientation in both
- [x] 8.2 Manually test grab conflict: verify a second client cannot grab a point already held by another client
- [x] 8.3 Manually test disconnect handling: close one client mid-grab and verify its grab point is released for others
- [x] 8.4 Manually test desktop-only (no headset) flow end-to-end: look around, grab, and rotate using mouse only
- [ ] 8.5 Manually test from a headset over the LAN: accept the self-signed-certificate warning, enter WebXR, and grab/rotate with controllers alongside a second (desktop or headset) client

## 9. Documentation

- [x] 9.1 Write a `README.md` covering: building/running the Docker container, the port to open, and how to connect from a browser
- [x] 9.2 Document the one-time step of accepting the self-signed-certificate warning on each device (browser and headset) before the WebXR entry button appears
