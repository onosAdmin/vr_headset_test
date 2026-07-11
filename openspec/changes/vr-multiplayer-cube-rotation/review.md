## Specification Review: vr-multiplayer-cube-rotation

**Review Date**: 2026-07-05
**Reviewer Role**: Senior Software Architect
**Scope**: `proposal.md`, `design.md`, `tasks.md`, and all 5 spec files under `specs/` (`vr-scene`, `cube-grab-interaction`, `rotation-hud`, `multiplayer-sync`, `game-server`)

### First Time Right Probability: 11%
The individual requirements are clear, internally consistent, and backed by an unusually thorough `design.md` (rotation math, combination algorithm, TLS approach, risks/mitigations are all reasoned through). There are **no Critical and no High-severity defects** — nothing here is guaranteed or even likely to outright break. The low score is driven by (a) a compounding-risk formula that penalizes an accumulation of Medium/Low gaps steeply, and (b) two spec-completeness dimensions — **data models** (wire format/units for the four realtime events) and **explicit edge-case scenarios** — that are meaningfully thinner than the rest. Treat this as "tighten four concrete gaps before coding," not "the design is broken."

**Completeness**: Requirements (Y) | Scenarios (Y, partial) | Error handling (Partial) | Data models (N) | APIs (Partial)

---

## Defects by Severity

### Critical (Must Fix Before Implementation)
None found.

### High (Likely to Cause Problems)
None found.

### Medium (Could Cause Issues)

#### M1. [MEDIUM] No wire-format contract for realtime events
**Dimension**: D4 (Ambiguity) / D2
**Location**: `specs/cube-grab-interaction/spec.md` (Rotate cube requirement), `specs/multiplayer-sync/spec.md` (Broadcast requirements), `specs/game-server/spec.md` (Real-time relay endpoint)
**Issue**: `design.md` Decision 2 names the concept ("incremental quaternion delta") and `tasks.md` names four event types (`grab`, `release`, `rotate_delta`, `pose`), but no document defines the actual payload shape: quaternion component order (`x,y,z,w` vs `w,x,y,z`), units for hand/head pose (world space? local? meters?), the grab-point identifier format (index 0–7? vertex coordinate?), or which side is the sender vs. broadcast schema.
**Impact**: Client (`tasks.md` §5–6) and server (§3) are implemented against the same informal names but no shared schema — a component-order or coordinate-space mismatch between the client's arcball delta computation and the server's quaternion accumulation would silently produce visually wrong rotations (e.g., inverted or offset from what the grabbing player's hand does) rather than an obvious crash, making it hard to detect and debug.
**Example**: Client computes delta as `(x,y,z,w)`; server (or a different implementer session) assumes Socket.IO JSON with `(w,x,y,z)` ordering — every rotation update multiplies the wrong components together, and the cube visibly drifts or rotates opposite to the dragging hand.

#### M2. [MEDIUM] Degenerate arcball vectors not handled
**Dimension**: D2 (Edge Cases)
**Location**: `specs/cube-grab-interaction/spec.md` — "Rotate cube in place while holding a grab point", "Combine simultaneous multi-player grabs"
**Issue**: The arcball math (cross product for axis, dot product for angle, per `design.md` Decision 2) is undefined when the old and new hand-relative direction vectors are parallel or anti-parallel (cross product ≈ zero vector, axis undefined). Likewise, "sum-then-normalize" (Decision 3) is undefined when several grabbers' deltas cancel to a near-zero quaternion before normalization (divide-by-near-zero).
**Impact**: A player dragging a hand straight through the cube's center relative to their grabbed vertex, or two players pulling in opposing directions in the same tick, can produce a `NaN`/undefined orientation that propagates to the server's authoritative state and is broadcast to every connected client — corrupting the shared view for everyone, not just the player who triggered it.
**Example**: Player grabs vertex, moves hand so the vertex-direction vector flips through the exact antipode in one frame → cross product ≈ (0,0,0) → normalized rotation axis is undefined → cube orientation becomes `NaN` and disappears/freezes for all clients until server restart (per `game-server/spec.md`, state is in-memory only and never resets except on restart).

#### M3. [MEDIUM] No validation of inbound event payloads before applying to shared state
**Dimension**: D3 (Security/Robustness)
**Location**: `specs/game-server/spec.md` — "Real-time relay endpoint"; `specs/multiplayer-sync/spec.md` — "Broadcast cube orientation updates"
**Issue**: No requirement states that the server must validate/sanity-bound an incoming `rotate_delta` (or other event) before folding it into the authoritative cube quaternion — e.g., rejecting non-finite values, wrong-shaped payloads, or a grab-point id the sender doesn't actually hold.
**Impact**: Because the server is the single source of truth broadcast to *all* clients (per `multiplayer-sync/spec.md`), one malformed or buggy message corrupts the shared session for every connected player with no recovery path short of a server restart — this directly undermines the "all clients see one consistent state" premise that is the core value proposition of the prototype.
**Example**: A client bug (or a stray browser extension/dev-tools message) sends `rotate_delta` with an `Infinity` component; the server sums it into its quaternion state; every client's cube orientation and HUD (`rotation-hud/spec.md`) now reads garbage until the container is restarted.

#### M4. [MEDIUM] Two-handed single-player grab is unaddressed
**Dimension**: D4 (Ambiguity)
**Location**: `specs/cube-grab-interaction/spec.md` — "Combine simultaneous multi-player grabs"
**Issue**: This requirement's title and scenarios speak only of "two or more **players**" holding different points. A single VR player has two tracked hands and could grab two different vertices simultaneously — the spec never says whether this is allowed, disallowed, or how it combines (same combination rule as two players? restricted to one grab per player?).
**Impact**: Implementer must guess; if the server's combination logic assumes "one grab per client," a single player's second-hand grab could silently overwrite or conflict with their first, producing inconsistent behavior between the two most natural interaction modes (one-handed vs. two-handed use).

### Low (Minor Improvements)

#### L1. [LOW] TLS certificate SAN/IP sourcing mechanism unspecified
**Dimension**: D1 / D4
**Location**: `specs/game-server/spec.md` — "HTTPS/WSS with self-signed certificate"; `tasks.md` §1.4
**Issue**: The spec says the cert is "generated as part of the container's build or startup" and `tasks.md` says it should be "valid for the container's LAN IP/hostname," but neither states how the LAN IP (only known at container *run* time, not *build* time) is passed into the cert-generation step.
**Impact**: Minor — `design.md`'s Risk section already mitigates the general "browser shows a certificate warning" concern by having each device click through it once, so this doesn't block functionality, but leaving the IP-sourcing mechanism unstated risks the entrypoint script being written against a placeholder/wildcard that adds an extra, avoidable browser warning step on top of the expected one.

#### L2. [LOW] HUD numeric formatting and axis-order convention unspecified
**Dimension**: D4 (Ambiguity)
**Location**: `specs/rotation-hud/spec.md` — "Per-player rotation HUD", "Live rotation updates"
**Issue**: No decimal precision (e.g., whole degrees vs. one decimal), angle range convention (0–360° vs. −180°…180°), or Euler axis-order (XYZ, ZYX, …) is specified for converting the server's quaternion into the three displayed numbers.
**Impact**: Cosmetic/consistency only — the HUD will still function, but the exact displayed values are an implementation choice rather than a spec-defined one, and different axis-order choices produce different (both "correct" but visually different) numbers during compound rotations.

#### L3. [LOW] Pose-update broadcast frequency unspecified
**Dimension**: D4 (Ambiguity) / D3 (minor performance)
**Location**: `specs/multiplayer-sync/spec.md` — "Show remote players' presence"; `tasks.md` §6.4 ("periodically emit")
**Issue**: The cube-orientation broadcast has an explicit rate (~20 Hz, `design.md` Decision 2), but the head/hand pose relay only says "periodically," with no target rate.
**Impact**: Minor — too low a rate makes remote player representations look jerky; too high adds needless bandwidth on the LAN. Neither breaks the feature, but it's left entirely to implementer discretion where the cube-orientation case already sets a documented precedent.

---

## Recommended Actions

### Priority 1: Before Implementation
*(none — no Critical defects)*

### Priority 2: Should Address
- [ ] RM1. Add a short "Wire Protocol" section (to `design.md` or a new `data-models` note) fixing: quaternion component order and convention (e.g., `{x,y,z,w}`, unit quaternion, right-handed, matching three.js/A-Frame default), grab-point id format (integer index 0–7), and pose payload fields/units (head + each hand position as `{x,y,z}` in meters, scene/world space, plus orientation quaternion). Reference this section from `cube-grab-interaction`, `multiplayer-sync`, and `game-server` specs. (fixes M1)
- [ ] RM2. Add an explicit requirement/scenario to `cube-grab-interaction/spec.md`: "WHEN the computed rotation axis is degenerate (cross product magnitude below a small epsilon, e.g. 1e-6) OR the combined multi-grab delta's magnitude is below that epsilon THEN the server/client SHALL skip applying a rotation for that tick rather than propagating an undefined value." (fixes M2)
- [ ] RM3. Add a requirement to `game-server/spec.md`: "The server SHALL reject (log and ignore, not crash or apply) any inbound event whose payload is missing required fields, contains non-finite numeric values, or references a grab-point id the sender does not currently hold." Add a matching scenario. (fixes M3)
- [ ] RM4. Add a scenario to `cube-grab-interaction/spec.md` clarifying two-handed single-player grabs: state explicitly whether a single player may hold two different grab points at once and, if so, that their two inputs combine via the same sum-then-normalize rule as separate players. (fixes M4)

### Priority 3: Could Improve
- [ ] RL1. Specify in `tasks.md` §1.4 (or `design.md` Decision 8) how the entrypoint script obtains the LAN IP/hostname to embed as the certificate's SAN (e.g., `hostname -I | awk '{print $1}'` at container startup, or accept it via an `ADVERTISED_HOST` env var), and confirm this happens at container *startup*, not image *build* time. (fixes L1)
- [ ] RL2. Add to `rotation-hud/spec.md`: display whole degrees, rounded, range −180°…180°, using a fixed (e.g., intrinsic XYZ) Euler order, stated explicitly. (fixes L2)
- [ ] RL3. Add to `multiplayer-sync/spec.md`: specify a target pose-broadcast rate (e.g., "~10–15 Hz," matching typical VR networking practice) alongside the existing ~20 Hz cube-orientation rate. (fixes L3)

---

## Next Actions

1. Review another spec or change
2. Continue with implementation as-is (acceptable given no Critical/High defects, but the four Medium items are cheap to close now and expensive to discover mid-implementation)
3. Address RM1–RM4 (and optionally RL1–RL3) in the specs before starting `tasks.md`
