## ADDED Requirements

### Requirement: Custom board link format
The system SHALL accept a custom board link only when, after trimming, lowercasing and turning spaces into hyphens, it matches `^[a-z0-9]+(?:-[a-z0-9]+)*$`, has 3 to 40 characters and is not a reserved word.

#### Scenario: Valid link
- **WHEN** an admin enters "Air GDL"
- **THEN** the link is normalized to "air-gdl" and is accepted

#### Scenario: Reserved word
- **WHEN** a user enters "api" or "settings"
- **THEN** the link is rejected with a reason and the board keeps its current link

### Requirement: Availability check
The system SHALL report whether a custom link can be used, based on the database.

#### Scenario: Taken by another board
- **WHEN** another board uses the link as its current link or lists it in its previous links
- **THEN** the availability check reports it as unavailable

#### Scenario: Own link
- **WHEN** a board checks its own current link while editing
- **THEN** the check reports it as available

### Requirement: Admins change the link
The system SHALL let only board admins change the link, and SHALL keep the previous link so old URLs keep working.

#### Scenario: Change with a taken link
- **WHEN** an admin saves a link that another board took in the meantime
- **THEN** the server responds 409 with an error and changes nothing

#### Scenario: Previous link kept
- **WHEN** an admin changes the link from "old-name" to "air-gdl"
- **THEN** "old-name" is stored in the board's previous links and the board remains reachable at both links

### Requirement: Old links redirect
The system SHALL resolve a previous link to its board and move the browser to the current link.

#### Scenario: Opening an old link
- **WHEN** a user opens a board through a previous link
- **THEN** the board page replaces the URL with the current link

#### Scenario: Open board pages follow a change
- **WHEN** an admin changes the link while other members have the board open
- **THEN** their pages receive a board-updated event and move to the new link

### Requirement: Link on board creation
The system SHALL offer an optional custom link when a board is created and fall back to a random link when it is empty.

#### Scenario: Empty link
- **WHEN** a board is created without a custom link
- **THEN** the board gets a random link as before
