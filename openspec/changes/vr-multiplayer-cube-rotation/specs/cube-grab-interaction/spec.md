## ADDED Requirements

Realtime event names and payload shapes referenced below (`grab`, `rotate_delta`, `release`) are defined in the "Data Model / Wire Protocol" section of `design.md`; this spec assumes that contract.

### Requirement: Grab a vertex point
A player SHALL be able to initiate a grab on the cube by targeting one of its yellow vertex markers with their hand (VR controller) or cursor (desktop) and performing a grab action (trigger press or mouse-down).

#### Scenario: Successful grab
- **WHEN** a player's hand/cursor intersects a yellow grab-point marker and the player performs a grab action
- **THEN** that grab point becomes "held" by that player, and visual feedback indicates it is being held (e.g. marker highlight)

#### Scenario: Grab action away from a marker has no effect
- **WHEN** a player performs a grab action while their hand/cursor does not intersect any grab-point marker
- **THEN** no grab starts and the cube is unaffected

#### Scenario: Grab point already held by another player
- **WHEN** a player attempts to grab a vertex point that is already held by a different player
- **THEN** the grab attempt is rejected for that point and the existing holder's grab is unaffected

### Requirement: Single grab point per player
A player SHALL hold at most one grab point at a time, regardless of how many hands/controllers they have. A player who already holds a grab point SHALL NOT be able to start a second, additional grab until they release the one they hold.

#### Scenario: Second grab attempt by the same player is rejected
- **WHEN** a player who already holds a grab point performs a grab action while intersecting a different (unheld) grab-point marker
- **THEN** the second grab attempt is rejected, the player continues holding only their original point, and the second marker remains available for other players

#### Scenario: Player must release before grabbing a different point
- **WHEN** a player wants to hold a different grab point than the one they currently hold
- **THEN** they must first release their current grab point (per "Release a grab point") before a subsequent grab action on another point succeeds

### Requirement: Rotate cube in place while holding a grab point
While a player holds a grab point, moving their hand/cursor SHALL rotate the cube around its own center; the cube's position SHALL NOT change.

#### Scenario: Single-player rotation
- **WHEN** one player holds a grab point and moves their hand in an arc around the cube
- **THEN** the cube's orientation updates continuously to follow the hand movement, and the cube's position stays fixed

#### Scenario: Rotation in any direction
- **WHEN** a player moves their hand along any direction relative to the cube (not limited to a single axis)
- **THEN** the cube rotates accordingly, supporting free rotation around all three axes rather than being constrained to one axis at a time

### Requirement: Degenerate rotation input is ignored
When the per-frame rotation computation (cross product for axis, dot product for angle) or the combined multi-grab delta yields a degenerate result — a rotation axis whose magnitude is below a small epsilon (e.g. `1e-6`), such as when a hand-relative direction vector passes through parallel/anti-parallel to its previous position, or when two or more grabbers' deltas sum to a near-zero combined rotation — the system SHALL skip applying a rotation for that tick rather than propagate an undefined (`NaN`/non-finite) value.

#### Scenario: Hand movement passes through the cube's antipodal direction
- **WHEN** a player's hand movement causes the vertex-relative direction vector to flip through (or pass arbitrarily close to) the exact opposite of its previous-frame value in a single frame
- **THEN** the rotation axis for that frame is treated as degenerate, no rotation is applied for that frame, and the cube's orientation remains at its last valid value (no `NaN`/undefined state is produced or broadcast)

#### Scenario: Combined multi-grab delta cancels to near-zero
- **WHEN** two or more simultaneous grabbers' incremental rotation deltas sum to a quaternion whose rotation magnitude is below the degeneracy epsilon in the same tick
- **THEN** the server skips normalizing/applying that combined delta for the tick and keeps the previous valid orientation, rather than normalizing a near-zero quaternion

### Requirement: Release a grab point
A player SHALL be able to release a held grab point, after which it becomes available for any player to grab again.

#### Scenario: Release stops rotation input from that player
- **WHEN** a player releases their grab action on a held point
- **THEN** that point is marked as no longer held, and that player's hand movement no longer affects the cube's rotation

#### Scenario: Released point can be re-grabbed
- **WHEN** a grab point has been released
- **THEN** any player (including a different player) can grab that point again

### Requirement: Combine simultaneous multi-player grabs
When two or more players hold different grab points at the same time, their rotational inputs SHALL be combined into a single, consistent cube orientation seen by all players. Because each player holds at most one grab point at a time (see "Single grab point per player"), a simultaneous-grab situation is always across two or more distinct players, never two grabs from the same player.

#### Scenario: Two players rotating together
- **WHEN** two players each hold a different grab point and both move their hands
- **THEN** the cube's resulting orientation reflects a combination of both players' inputs, and all connected clients observe the same resulting orientation

#### Scenario: One player releases while another continues
- **WHEN** two players are rotating the cube together and one of them releases their grab point
- **THEN** the cube continues to rotate according to the remaining holder's hand movement only
