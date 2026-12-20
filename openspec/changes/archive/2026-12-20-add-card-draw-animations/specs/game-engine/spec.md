# Spec Delta

## ADDED Requirements

### Requirement: Public draw and skip outcomes
The host SHALL share a uniquely identified outcome for each resolved voluntary draw, Draw Two, Wild Draw Four or Skip with the corresponding game update. The outcome MUST identify the cause, affected player, initiating player if applicable, and actual number of cards drawn. It MUST omit drawn card identities, faces and deck contents.

#### Scenario: Voluntary draw
- **WHEN** the host deals one card for an accepted voluntary draw
- **THEN** all connected players receive a voluntary draw outcome identifying the drawer and a count of one

#### Scenario: Played draw penalty
- **WHEN** the host applies a Draw Two or Wild Draw Four
- **THEN** the outcome identifies the player who played it and the player who lost their turn in the current direction
- **AND** the count equals the number of cards dealt, even if fewer than requested were available

#### Scenario: Skip without a draw
- **WHEN** the host applies a Skip
- **THEN** the outcome identifies the next player in the current direction as the skipped player and reports zero cards drawn

#### Scenario: Opening card
- **WHEN** the first discard of a game or round applies a Draw Two or Skip
- **THEN** the outcome identifies the affected starting player and has no initiating player
- **AND** the count includes only cards drawn by the opening effect

#### Scenario: Separate consecutive draws
- **WHEN** two draws resolve in quick succession
- **THEN** connected players can distinguish both outcomes in order, even if both have the same recipient and count

#### Scenario: Unrelated updates
- **WHEN** the host deals starting hands, transfers a hand, rejects an action or applies Reverse
- **THEN** that operation produces no draw or skip outcome
