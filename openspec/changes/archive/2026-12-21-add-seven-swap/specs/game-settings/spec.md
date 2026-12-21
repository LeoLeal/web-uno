# Spec Delta

## ADDED Requirements

### Requirement: Optional Seven Swap setting

The host SHALL be able to enable Seven Swap independently of other house rules before play. Only an explicitly enabled setting SHALL activate the rule.

#### Scenario: Enable Seven Swap

- **WHEN** the host opens House Rules
- **THEN** Seven Swap is interactive, off by default and has no "Coming soon" label
- **AND** saving it enabled adds "7-Swap" to the lobby summary for all players and shows the Seven Swap icon during play
- **AND** the lobby and board help both explain that playing a seven requires exchanging the remaining hand with an opponent unless the seven wins the round

#### Scenario: Standard play remains available

- **WHEN** Seven Swap is absent, disabled or reset to defaults and saved
- **THEN** its summary entry and board icon are absent
- **AND** playing a seven follows ordinary number-card rules without a picker, exchange or swap reaction
- **AND** existing matching, Force Play, Draw Stacking, turn order and scoring rules still apply
