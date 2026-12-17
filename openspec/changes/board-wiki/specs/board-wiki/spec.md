## ADDED Requirements

### Requirement: Wiki pages
The system SHALL show every discussed topic of a board as a wiki page to board members only.

#### Scenario: Non-member opens the wiki
- **WHEN** a request has no requester or a requester who is not a board member
- **THEN** the server responds 400 or 403

### Requirement: Collections
The system SHALL let board members create and edit collections with a unique name per board, and SHALL let only board admins delete them.

#### Scenario: Delete a collection
- **WHEN** a board admin deletes a collection
- **THEN** the collection is removed and its pages move to Unsorted

#### Scenario: Invalid collection
- **WHEN** a member sends an empty name or an unknown color
- **THEN** the server responds 400

### Requirement: Notes and filing
The system SHALL let members file a page into a collection of the same board and edit its notes, which are sanitized before saving.

#### Scenario: Collection from another board
- **WHEN** a member files a page into a collection id that does not belong to the board
- **THEN** the server responds 400 and the page does not change

### Requirement: Markdown export
The system SHALL export a page as Markdown, and a collection or the whole wiki as a ZIP of Markdown files, generated in the browser.

#### Scenario: Export the wiki
- **WHEN** a member chooses Export all
- **THEN** a ZIP downloads with a README index and one folder per collection plus Unsorted
