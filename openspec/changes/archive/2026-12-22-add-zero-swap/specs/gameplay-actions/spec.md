# Spec Delta

## ADDED Requirements

### Requirement: Host validation of Zero Swap

The host SHALL accept an enabled non-final zero through ordinary card play without requiring a target. It MUST validate the entire rotation before changing any hand or the discard.

#### Scenario: Illegal zero

- **WHEN** a player submits an out-of-turn, unowned or unplayable zero, including a matching-color zero during a pending draw penalty
- **THEN** the host clears the action without changing hands, counts, discard, turn, penalty, scores or outcomes

#### Scenario: Incomplete rotation

- **WHEN** an enabled non-final zero would involve a duplicated, disconnected or orphaned seat or a missing or empty hand
- **THEN** the host clears the action without executing the play or skipping any seat to complete a smaller rotation

#### Scenario: Play after a roster change

- **WHEN** play resumes after a replacement or removal and a valid non-final zero is played with Zero Swap enabled
- **THEN** the rotation uses exactly the current participants in their updated seat order
- **AND** players outside that order neither give nor receive a hand

## MODIFIED Requirements

### Requirement: Host validation of Seven Swap

The host SHALL require a valid target only for a legal non-final seven with Seven Swap enabled. It MUST verify the turn, active game, ownership, playability and current target eligibility before executing the play.

#### Scenario: Missing or invalid choice

- **WHEN** a mandatory swap arrives with a missing or malformed target, the initiating player's ID, or an ID outside the active turn order
- **THEN** the host clears the action without changing hands, counts, discard, turn, penalty, scores or outcomes

#### Scenario: Opponent becomes unavailable

- **WHEN** the target has disconnected, been replaced, lost their dealt hand or has an empty hand by the time the host processes the action
- **THEN** the host clears the action without executing the play or redirecting the exchange to another player

#### Scenario: A target cannot override ordinary rules

- **WHEN** a player submits an out-of-turn, unowned or illegal seven, including a seven matching the color of a pending draw penalty
- **THEN** the host rejects it even with a valid target and leaves the game unchanged

#### Scenario: Target supplied outside a mandatory swap

- **WHEN** a valid play includes a target but Seven Swap is off or absent, the card is not a seven, or the seven is the last card
- **THEN** the host ignores the target, applies the applicable play and win rules and produces no Seven Swap exchange
- **AND** an enabled non-final zero still rotates all hands in the direction of play regardless of the supplied target
