# Spec Delta

## ADDED Requirements

### Requirement: Winning draw card with stacking enabled

When Draw Stacking is enabled and a legal draw card empties a hand, the host SHALL settle the full penalty against the next player in the current direction before declaring the winner or calculating points. The winner MUST retain the final turn.

#### Scenario: Winning card starts a penalty

- **WHEN** a player finishes with a +2 or Wild +4 and no prior penalty is pending
- **THEN** the next player receives the available penalty cards without a response turn, even if they hold a legal reply
- **AND** the winning card remains on top with any chosen color
- **AND** the round or game ends with no pending total

#### Scenario: Winning card extends a penalty

- **WHEN** a player plays their last card, a Wild +4, in response to two stacked +2 cards
- **THEN** the next player receives up to eight cards before scoring
- **AND** in a multi-round game the actual cards received count once toward the winner's points
- **AND** normal score limits and single-round or endless game results still apply
