# Spec Delta

## ADDED Requirements

### Requirement: Atomic Seven Swap resolution

The host SHALL remove the selected seven from the actor's hand and place it on the discard pile before exchanging the remaining hand with the target's hand. Peers MUST receive all effects of this play atomically.

#### Scenario: Observe a complete exchange

- **WHEN** the host accepts a non-final seven with a valid mandatory swap
- **THEN** the discard, identity of the player who played it, both hands, both final counts, next turn, swap outcome and cleared action are committed together
- **AND** no peer observes a partial exchange or an intermediate turn
- **AND** every original card ID from the two hands occurs exactly once across the two resulting hands and the new discard

### Requirement: Public swap outcomes

For every successful exchange the host SHALL publish a uniquely identified swap outcome containing the initiating and target player IDs. The outcome MUST omit card identities, faces and hand contents. A swap MUST produce no draw or skip outcome.

#### Scenario: Distinct swaps despite equal counts

- **WHEN** consecutive plays produce two swaps, including a swap where both hands have equal size after the discard
- **THEN** live peers can distinguish both exchanges in order even if the updates arrive together
- **AND** only successful swaps produce these outcomes

#### Scenario: New game or round

- **WHEN** a game or round begins after a previous exchange
- **THEN** the previous swap history is cleared and dealing creates no swap outcome
