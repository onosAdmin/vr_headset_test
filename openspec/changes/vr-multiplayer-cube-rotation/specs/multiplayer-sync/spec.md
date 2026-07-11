## ADDED Requirements

Realtime event names and payload shapes referenced below (`init_state`, `orientation`, `grab_state`, `pose`, `player_left`) are defined in the "Data Model / Wire Protocol" section of `design.md`; this spec assumes that contract.

### Requirement: Join shared session
When a client connects, the system SHALL add it to the single shared session and send it the current cube orientation and active grab state so it starts in sync with other players.

#### Scenario: New client receives current state on join
- **WHEN** a new player's client connects to the server
- **THEN** the server sends that client the cube's current orientation and the current set of held grab points before any further updates are applied

#### Scenario: Late join sees in-progress rotation
- **WHEN** a player joins while other players are actively rotating the cube
- **THEN** the joining player's cube orientation matches the current shared state, not an initial/default orientation

### Requirement: Broadcast cube orientation updates
The system SHALL propagate cube orientation changes from any grabbing player to all connected clients in real time.

#### Scenario: Rotation visible to all clients
- **WHEN** any player rotates the cube by holding a grab point
- **THEN** all other connected clients' views of the cube update to the same orientation within a short, real-time delay

#### Scenario: Server is authoritative for orientation
- **WHEN** multiple clients send conflicting or overlapping rotation input in the same update window
- **THEN** the server computes a single resulting orientation and that value is what gets broadcast to all clients, rather than each client deciding independently

### Requirement: Broadcast grab state
The system SHALL propagate which grab points are held (and by whom) to all connected clients, so the shared visual state (marker highlighting) is consistent.

#### Scenario: Grab start propagates
- **WHEN** a player grabs a vertex point
- **THEN** all other connected clients see that point marked as held

#### Scenario: Grab release propagates
- **WHEN** a player releases a held vertex point
- **THEN** all other connected clients see that point marked as available again

### Requirement: Handle player disconnect
The system SHALL detect when a connected client disconnects and release any grab points that client was holding.

#### Scenario: Disconnect while holding a grab point
- **WHEN** a player disconnects (closes tab, loses connection) while holding a grab point
- **THEN** the server releases that grab point and broadcasts its availability to remaining clients, and the cube stops responding to that player's (no longer present) input

### Requirement: Show remote players' presence
The system SHALL propagate each connected player's hand/head pose to other clients so players can see representations of one another in the shared scene.

#### Scenario: Remote player visible
- **WHEN** a player moves their head or hands in the scene
- **THEN** other connected clients see a representation of that player's head/hand position update accordingly

#### Scenario: Player leaves scene
- **WHEN** a player disconnects
- **THEN** their representation is removed from all other clients' views
