# Spec Delta

## MODIFIED Requirements

### Requirement: Wild Draw Four effect

The system SHALL apply a penalty of four for a Wild Draw Four with a valid chosen color. With Draw Stacking enabled, the penalty adds to the total until manual acceptance, an unavoidable Force Play penalty or a winning play.

#### Scenario: Wild Draw Four card played

- **WHEN** a player plays a Wild Draw Four card with a chosen color during ongoing play with stacking disabled
- **THEN** the host deals 4 cards from the deck to the next player
- **AND** those cards are added to the next player's hand in `dealtHandsMap`
- **AND** the next player's card count is incremented by 4
- **AND** the next player's turn is skipped

#### Scenario: Wild Draw Four starts or extends a stack

- **WHEN** a player chooses a valid color and plays a nonfinal Wild +4 with stacking enabled
- **THEN** four is added to the pending total, starting from zero if necessary
- **AND** the total remains pending unless Force Play is on and the recipient has no +4, in which case they draw the total automatically
- **AND** the latest chosen color governs normal play after the penalty clears

#### Scenario: Color choice canceled

- **WHEN** the player dismisses color selection while responding to a penalty
- **THEN** the same player still faces the same total with the same hand, discard and active color
