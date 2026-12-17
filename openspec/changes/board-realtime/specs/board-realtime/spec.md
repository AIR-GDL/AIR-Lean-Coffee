## ADDED Requirements

### Requirement: Board-scoped channels
The system SHALL deliver every board event only on that board's channel and SHALL track presence per board.

#### Scenario: Two boards open
- **WHEN** a user votes or starts a discussion on board A
- **THEN** clients on board A receive the event and clients on board B do not

### Requirement: Validated client publishing
The system SHALL publish client-triggered events only for members of the target board and only for allow-listed event names.

#### Scenario: Non-member publishes
- **WHEN** a request names a board the requester does not belong to
- **THEN** the server responds 403 and publishes nothing

#### Scenario: Unknown event
- **WHEN** a request names an event that is not allow-listed
- **THEN** the server responds 400

### Requirement: Persisted extra time
The system SHALL persist added discussion time on the topic so that a reload restores the running timer.

#### Scenario: Reload during extra time
- **WHEN** an admin adds time and a participant reloads the page
- **THEN** the timer resumes with the added time remaining and the earlier round counts toward the topic's discussion time
