## ADDED Requirements

### Requirement: Board report API
The system SHALL return a board activity report for a range of 30 days, 90 days, 12 months or all time, only to members of the board.

#### Scenario: Member requests a report
- **WHEN** a board member requests the 12-month report
- **THEN** the server returns totals, the previous period's totals, a monthly timeline, rankings and top topics

#### Scenario: Invalid range or non-member
- **WHEN** the range is unknown, the requester is missing, or the requester is not a member
- **THEN** the server responds 400 or 403

### Requirement: Reports view
The Reports view SHALL let people switch ranges and SHALL show the change against the previous period for each key number.

#### Scenario: Switch to 30 days
- **WHEN** a participant selects 30 days
- **THEN** the numbers, rankings and a weekly activity chart update for that range
