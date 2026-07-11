## Context

Greenfield project (no existing code or specs). The prototype is a single shared 3D scene: one floating cube, players (VR headset or desktop browser), who grab yellow vertex markers on the cube and rotate it together. State must stay consistent across clients in real time, and the whole thing must run locally from a Docker container serving both the static client and the real-time transport. Target environment is localhost/LAN — headsets are expected to connect over the LAN (not just `localhost` on this PC), so the server must be reachable over HTTPS. This is a technical prototype, not a hardened multi-tenant service.

## Goals / Non-Goals

**Goals:**
- Primary target is 2 simultaneous players/grabbers, each on a separate client (headset and/or desktop browser), joining the same session and seeing one consistent, live cube orientation.
- Grabbing a vertex point and moving the hand rotates the cube in place (position fixed) in an intuitive, arcball-like way.
- Two simultaneous grabs combine into one coherent rotation instead of fighting each other or desyncing.
- Each player sees their own HUD (green-on-black text) with the cube's live per-axis rotation.
- Each player sees a simple visual representation (head + hand markers) of the other connected player(s).
- The whole app (client + server) starts with one `docker run`/`docker compose up` on this machine, reachable over HTTPS so a headset on the LAN can enter VR mode.
- Works from a desktop browser with mouse (no headset required) as well as from a WebXR-capable headset browser.

**Non-Goals:**
- No physics engine (no gravity, collisions, momentum) — the cube only rotates in place; grabbing/rotation math is hand-authored, not physics-simulated.
- No accounts, auth, or persistence — sessions are ephemeral and reset when the server restarts.
- No matchmaking or multiple concurrent rooms — one shared room/scene for this prototype.
- No production-grade TLS (no real CA-issued cert, no cert rotation) — a self-signed certificate is sufficient for local/LAN use.
- No production hardening beyond TLS (rate limiting, horizontal scaling, WAF). Local/LAN use only.
- No mobile AR mode — VR headset or desktop-with-mouse only.
- Not designed/tested for more than a handful of players; behavior with many simultaneous grabbers is unverified (2 is the tested target, small numbers beyond that are expected to still work per the combination logic in Decision 3, but are not the focus).

## Decisions

**1. Client: A-Frame with a custom grab component (not `networked-aframe` or `super-hands`).**
A-Frame gives the scene graph, WebXR camera/controller rigs, and entity-component model. Third-party multiplayer add-ons like `networked-aframe` bring their own state-authority and NAF-schema assumptions that are more than this prototype needs (a single shared cube). A small custom component that listens for `triggerdown`/`mousedown` while intersecting a grab-point sphere, and computes hand movement each frame, keeps the interaction logic simple and fully understood. Desktop fallback uses the standard A-Frame `cursor`/raycaster (mouse-driven ray) so the game works without a headset.

**2. Rotation math: arcball-style incremental rotation, server-authoritative.**
On grab, the client records the vector from cube center to the grabbed vertex (in cube-local space) and the initial hand position. On each subsequent frame while held, it computes the rotation that would move the old hand-relative direction to the new one (via cross product for axis + dot product for angle, i.e. classic arcball/"rotate a sphere by dragging a point on its surface"), and sends this as an incremental quaternion delta to the server, not an absolute pose. The server is authoritative for the cube's orientation: it applies incoming deltas to its own quaternion state and re-broadcasts the resulting orientation to all clients at a fixed tick rate (~20 Hz). Clients apply the server's orientation directly (no local override) but may optimistically pre-rotate their own view between ticks for responsiveness, correcting to the server value on the next update (client-side prediction with reconciliation).
*Alternative considered*: client-authoritative cube state with peer broadcast (no server logic). Rejected because with 2+ simultaneous grabbers this diverges immediately — there is no single source of truth to resolve conflicting rotations.

**3. Combining simultaneous grabs: sum-then-normalize per tick.**
When multiple hands hold the cube in the same tick window, the server sums each grabber's incremental rotation (as small-angle quaternions) and applies the combined delta once, then re-normalizes the quaternion. This is a simple, order-independent approximation that feels reasonable for the targeted 2-player case (and should hold up for a few more) without needing a full constraint solver.
*Alternative considered*: last-writer-wins (only the most recent grab delta applies). Rejected — it would make a second grabber's input invisible whenever it doesn't happen to be last received, which breaks the "grab together" premise of the prototype.

**4. Real-time transport: Flask + Flask-SocketIO (Socket.IO protocol), not raw WebSockets.**
Flask-SocketIO gives rooms, automatic reconnect, and a JS client that matches the Python server API with minimal boilerplate — appropriate for "Flask if it's easy." A raw `websockets`-based server would require hand-rolling reconnect/room/broadcast logic for no real benefit at this scale. Flask itself also serves the static A-Frame client (HTML/JS/assets), so client and realtime transport live in one small server.
*Alternative considered*: FastAPI + native WebSockets. Rejected only because Flask-SocketIO's built-in room/broadcast helpers are a better match for "simple" here; FastAPI would be a reasonable alternative if more structure is needed later.

**5. Server runs with `eventlet` (or `gevent`) worker mode under Flask-SocketIO, packaged in Docker.**
Flask-SocketIO's default threading mode does not scale well to many concurrent long-lived socket connections; `eventlet` is the standard low-effort way to get async I/O for a handful of concurrent players. The Dockerfile is a single-stage `python:3.12-slim` image installing `flask`, `flask-socketio`, `eventlet`, exposing one port, running the Socket.IO server as the container's entrypoint.

**6. Single shared room, in-memory state.**
The server keeps the cube's current quaternion and the set of active grabs (which point, which client) in a plain in-memory structure (no database). All connecting clients join the same implicit room and receive the current state on join (late-join sync), then incremental updates thereafter. This matches the non-goal of no persistence/multi-room support.

**7. HUD rendering: `a-text` + a background plane, parented to the camera.**
A green monospace `a-text` entity in front of a black `a-plane`, both children of `<a-camera>`/the rig's camera entity so they stay screen-fixed in the upper part of the view for every player, independent of VR vs desktop mode. Text content (`Rotation X: NN° Y: NN° Z: NN°`) updates from the same orientation state driving the cube, each frame or on each server update.

**8. Self-signed TLS bundled in the Docker setup, generated at container startup using the container's actual LAN IP.**
Since headsets are expected to connect over the LAN (not just `localhost` on this PC), the server serves both the static client and the Socket.IO endpoint over HTTPS/WSS using a self-signed certificate. Because the container's LAN-reachable IP is only known at *run* time (not at `docker build` time), the certificate is generated by an **entrypoint script at container startup**, not baked into the image: the script determines the container's IP with `hostname -I | awk '{print $1}'` and passes it to `openssl req` as the certificate's Subject Alternative Name (SAN), so the cert matches the address headsets actually connect to. Flask-SocketIO's underlying `eventlet` server is then started with `ssl_context` pointing at the generated cert/key. Each player must accept the browser's self-signed-certificate warning once per client/device before the WebXR entry button becomes available.
*Alternative considered*: leave this as a manual, documented post-setup step (original plan). Rejected once LAN+headset access was confirmed as the actual usage pattern — without bundled TLS the game simply would not enter VR mode from a headset out of the box, which defeats the point of the prototype.
*Alternative considered*: generate the certificate at Docker build time. Rejected — the build stage has no way to know the container's eventual LAN IP, so a build-time cert's SAN would not match the address headsets connect to, adding an avoidable extra certificate-warning/mismatch on top of the expected self-signed warning.

## Data Model / Wire Protocol

All realtime communication uses Socket.IO events with JSON payloads. Quaternions are always `{x, y, z, w}` (unit quaternion, right-handed, matching three.js'/A-Frame's `THREE.Quaternion` convention) and positions are `{x, y, z}` in meters, in the A-Frame scene's world space. Grab points are identified by an integer `pointId` in `0..7` (index into the cube's 8 vertices, in a fixed order defined by the client's geometry setup).

**Client → server events:**
- `grab` — `{ pointId: number }`. Sent on grab-start. Rejected (no state change, no broadcast) if `pointId` is already held by anyone, or if the sending client already holds a different point (see `cube-grab-interaction` "Single grab point per player").
- `rotate_delta` — `{ pointId: number, delta: {x,y,z,w} }`. Sent each frame while holding `pointId`. `delta` is the incremental rotation computed since the previous frame (not an absolute pose). The server discards (no-op, no broadcast) any `delta` that is not a well-formed quaternion-shaped object of four finite numbers, or whose sender does not currently hold `pointId`.
- `release` — `{ pointId: number }`. Sent on grab-end.
- `pose` — `{ head: {pos:{x,y,z}, quat:{x,y,z,w}}, hands: { left: {pos,quat}|null, right: {pos,quat}|null } }`. Sent periodically (target ~10–15 Hz), independent of grab state.

**Server → client events:**
- `init_state` (sent to the newly-connected client only, on connect) — `{ orientation: {x,y,z,w}, grabs: { [pointId: string]: clientId|null } }`.
- `orientation` (broadcast at the fixed ~20 Hz tick) — `{ orientation: {x,y,z,w} }` — the server's current authoritative cube quaternion after combining any deltas received since the last tick.
- `grab_state` (broadcast on any grab/release/disconnect-driven change) — `{ grabs: { [pointId: string]: clientId|null } }`.
- `pose` (relayed on receipt from a client) — the sender's `pose` payload plus `{ clientId }`, broadcast to all other clients.
- `player_left` (broadcast on disconnect) — `{ clientId }` — remote clients remove that player's head/hand representation.

This section is the single source of truth for event names and payload shapes referenced by the `cube-grab-interaction`, `multiplayer-sync`, and `game-server` specs.

## Risks / Trade-offs

- **[Risk] Network jitter/latency causes visible rotation stutter for remote-driven updates.** → Mitigation: fixed-rate server broadcast (~20 Hz) plus quaternion `slerp` interpolation on the client between received states, and local prediction for the grabbing player's own view.
- **[Risk] Sum-then-normalize combination of simultaneous grabs is a rough approximation, not physically exact.** → Mitigation: acceptable for a prototype with a small number of players; documented as a known simplification, revisit only if it feels wrong in practice.
- **[Risk] WebXR requires a "secure context" (HTTPS) in most browsers except on `localhost`, and self-signed certs trigger browser warnings.** Each headset/device must manually accept the certificate warning once before the VR entry button appears — an easy step to miss. → Mitigation: bundle the self-signed cert generation into the Docker image/entrypoint (Decision 8) so it works out of the box; document the one-time "accept the warning" step clearly in the README.
- **[Risk] Precise vertex picking (small yellow point) is hard with noisy VR controller tracking.** → Mitigation: the visible yellow marker stays small, but its interactive hit-target (invisible sphere) is noticeably larger, improving grabbability without changing the look.
- **[Risk] In-memory-only state means a server restart drops the session and resets the cube.** → Mitigation: acceptable for a prototype (explicit non-goal of persistence); document the behavior.

## Migration Plan

Greenfield — no existing system to migrate from.
1. Build the Docker image (`docker build`) and run it (`docker run -p 5000:5000 ...` or `docker compose up`); a self-signed cert is generated as part of this process.
2. Open the served `https://<host>:<port>` URL from one or more browsers/headsets on the same machine/LAN, accepting the self-signed-certificate warning once per device; each connecting client joins the single shared session automatically.
3. Rollback is simply stopping the container; no persisted state to clean up.

## Open Questions

- Should the cube's orientation persist across all-players-leaving-then-rejoining within the same server run, or reset to identity when the room becomes empty? (Assumed: persist for the life of the server process, since state is already kept in memory regardless — simplest behavior, no explicit reset logic needed.)
