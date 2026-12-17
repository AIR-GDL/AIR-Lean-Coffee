## ADDED Requirements

### Requirement: Period recap API
The system SHALL return recap statistics for a board for a given year or month, for the whole board or for the requesting participant, only to members of that board.

#### Scenario: Member requests a yearly board recap
- **WHEN** a board member requests the recap for a year
- **THEN** the server returns totals, top proposer, most voted topic, longest discussion, top voter, busiest period, top words and top link domain for that year

#### Scenario: Non-member requests a recap
- **WHEN** the requester is missing or is not a member of the board
- **THEN** the server responds 400 or 403 and returns no statistics

#### Scenario: Invalid period
- **WHEN** the year or month is missing or out of range
- **THEN** the server responds 400

### Requirement: Full-screen animated story
The system SHALL present the recap as full-screen slides with progress indicators, automatic advance, and navigation by tap, click and arrow keys, and SHALL close with Escape.

#### Scenario: Navigate slides
- **WHEN** the participant presses the right arrow or taps the right side
- **THEN** the next slide shows and its progress bar starts

#### Scenario: Reduced motion
- **WHEN** the system prefers reduced motion
- **THEN** slides change without large animations and numbers show their final value

### Requirement: Personal recap
The system SHALL offer a personal recap with the participant's topics, votes cast, votes received, best topic, discussion time on their topics, rank and a persona.

#### Scenario: Participant with no activity
- **WHEN** the participant proposed no topics and cast no votes in the period
- **THEN** the recap shows an encouraging empty slide instead of zero-valued slides
