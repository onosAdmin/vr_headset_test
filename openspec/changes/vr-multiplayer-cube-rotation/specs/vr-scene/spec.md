## ADDED Requirements

### Requirement: Floating transparent cube
The system SHALL render a single cube floating in mid-air at a fixed position in the scene, using a stylised, near-transparent blue material.

#### Scenario: Cube visible on scene load
- **WHEN** a player's client finishes loading the scene
- **THEN** the cube is visible at the fixed floating position with a blue, mostly-transparent appearance, and does not touch or rest on any surface

#### Scenario: Cube position does not change from rotation
- **WHEN** the cube is rotated by any player (per the `cube-grab-interaction` capability)
- **THEN** the cube's position in the scene remains unchanged; only its orientation changes

### Requirement: Vertex grab-point markers
The system SHALL display a small yellow marker at each of the cube's 8 vertices, identifying it as a grabbable point.

#### Scenario: All vertices marked
- **WHEN** the cube is rendered
- **THEN** exactly 8 yellow markers are visible, one at each geometric vertex of the cube, and each marker rotates together with the cube so it stays attached to its vertex

### Requirement: Camera rig with VR and desktop support
The system SHALL provide a camera rig that supports WebXR headset+controller tracking and falls back to a desktop mouse-look/ray-based mode when no headset is present.

#### Scenario: Headset available
- **WHEN** a player opens the scene in a WebXR-capable browser with a headset connected
- **THEN** the player can enter immersive VR mode and see tracked hand/controller representations in the scene

#### Scenario: No headset available
- **WHEN** a player opens the scene in a regular desktop browser without a headset
- **THEN** the player can look around with the mouse and interact with the cube's grab points using a cursor/ray, without needing to enter VR mode

### Requirement: Basic scene environment
The system SHALL provide minimal lighting and an environment so the cube and grab-point markers are clearly visible against the background.

#### Scenario: Scene renders with visible contrast
- **WHEN** the scene loads
- **THEN** lighting is sufficient that the transparent blue cube and yellow grab points are distinguishable from the background for all players
