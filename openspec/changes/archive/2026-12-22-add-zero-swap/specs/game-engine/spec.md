# Spec Delta

## ADDED Requirements

### Requirement: Atomic Zero Swap resolution

The host SHALL commit the discard, player who played it, all rotated hands and their final counts, next turn, one rotation outcome and cleared action together.

#### Scenario: Complete rotation across peers

- **WHEN** the host accepts an enabled non-final zero from the host or a guest
- **THEN** every peer observes the complete result without a partial hand transfer or intermediate turn
- **AND** each participating card ID occurs exactly once across the resulting hands and the new discard
- **AND** each count equals the size of the hand received by that player

## MODIFIED Requirements

### Requirement: Public swap outcomes

The host SHALL publish one uniquely identified outcome per successful swap. Seven Swap outcomes identify the initiator and chosen target. Zero Swap outcomes identify the initiator and each giver's recipient by ID and recipient display name at the time of rotation. Outcomes MUST omit card identities, faces and hand contents. A swap MUST produce no draw or skip outcome.

#### Scenario: Distinct swaps despite equal counts

- **WHEN** consecutive plays produce two swaps, including a swap where both hands have equal size after the discard
- **THEN** live peers can distinguish both exchanges in order even if the updates arrive together
- **AND** only successful swaps produce these outcomes

#### Scenario: Recipients reflect the confirmed rotation

- **WHEN** a rotation is followed by a direction change, a player replacement or a Seven Swap before feedback arrives
- **THEN** peers can identify every original giver and recipient for that rotation independently of the later changes
- **AND** a two-player rotation is distinguishable from a Seven Swap between the same two players

#### Scenario: New game or round

- **WHEN** a game or round begins after a previous exchange
- **THEN** the previous swap history is cleared and dealing creates no swap outcome
