## ADDED Requirements

### Requirement: Rename participants
The system SHALL let a participant change their own name and SHALL let an admin change any participant's name, validating that the name has 1 to 60 characters.

#### Scenario: Participant renames themselves
- **WHEN** a participant edits their own name and saves
- **THEN** the new name shows in the participants panel and in their session

#### Scenario: Non-admin renames someone else
- **WHEN** a non-admin sends a rename request for another participant
- **THEN** the server responds 403 and the name does not change

### Requirement: Role changes require an admin
The system SHALL accept role changes only when the requester, looked up in the database, has the admin role.

#### Scenario: Unknown requester
- **WHEN** a role change request has no requester header or an unknown requester
- **THEN** the server responds 400 or 403 and the roles do not change

### Requirement: Command menu priority
The command menu SHALL show "Add a topic" first when a board is open, followed by boards ordered by most recent use.

#### Scenario: Add a topic from the command menu
- **WHEN** a participant opens the command menu on a board and presses Enter
- **THEN** the Add Topic dialog opens
