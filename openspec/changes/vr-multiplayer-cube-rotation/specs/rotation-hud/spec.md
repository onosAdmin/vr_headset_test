## ADDED Requirements

### Requirement: Per-player rotation HUD
Each player's client SHALL display a screen-fixed text panel in the upper part of their view showing the cube's current rotation on each of the X, Y, and Z axes, in degrees.

#### Scenario: HUD visible on scene load
- **WHEN** a player's client finishes loading the scene
- **THEN** a text panel is visible in the upper part of their screen showing rotation values for the X, Y, and Z axes

#### Scenario: HUD stays screen-fixed
- **WHEN** a player looks around (in VR or desktop mode)
- **THEN** the HUD panel remains in the same relative position in their view rather than staying attached to the world/cube

#### Scenario: HUD styling
- **WHEN** the HUD is rendered
- **THEN** the panel shows green text on a black background

### Requirement: Rotation value formatting
The HUD SHALL convert the cube's current quaternion orientation to per-axis Euler angles using a fixed, consistent convention: intrinsic XYZ order, displayed as whole degrees (rounded to the nearest integer), each in the range −180° to 180°.

#### Scenario: Values are whole degrees in a fixed range
- **WHEN** the HUD computes a display value for the X, Y, or Z axis
- **THEN** the value shown is an integer number of degrees within −180 to 180, derived using the intrinsic XYZ Euler order applied consistently every time the HUD updates

### Requirement: Live rotation updates
The HUD SHALL update to reflect the cube's current orientation as it changes, for every connected player regardless of who is causing the rotation.

#### Scenario: Update from local player's own grab
- **WHEN** the local player is rotating the cube by holding a grab point
- **THEN** their own HUD values update continuously to reflect the cube's changing orientation

#### Scenario: Update from another player's grab
- **WHEN** a remote player rotates the cube and the local player is not holding any grab point
- **THEN** the local player's HUD values also update to reflect the cube's new orientation
