## ADDED Requirements

### Requirement: Formatted topic descriptions
The system SHALL let participants format a topic description with bold, italic, underline, strikethrough, bullet lists, numbered lists and links, using a toolbar built from shadcn components.

#### Scenario: Add a formatted topic
- **WHEN** a participant writes a description with bold text and a link in the Add Topic dialog and submits it
- **THEN** the topic is saved with that formatting and every participant sees it formatted in Topic Details

### Requirement: Markdown view and paste
The system SHALL let participants switch the description editor between a formatted view and a Markdown view, and SHALL convert Markdown pasted as plain text into formatting.

#### Scenario: Switch to Markdown
- **WHEN** a participant with a formatted description selects Markdown
- **THEN** the editor shows the same content as Markdown source, and edits there appear formatted after switching back

#### Scenario: Paste Markdown
- **WHEN** a participant pastes plain text such as `## Agenda` followed by `- **Wins**` into the formatted view
- **THEN** the description shows a heading and a bulleted item with bold text

### Requirement: Sanitized storage and rendering
The system SHALL sanitize description HTML on the server before saving and on the client before rendering, allowing only the formatting tags and `http`, `https` and `mailto` links.

#### Scenario: Script in a description
- **WHEN** a request sends a description that contains a `<script>` tag or an `onclick` attribute
- **THEN** the stored and rendered description contains neither

### Requirement: Links open in a new tab
The system SHALL open every link in a topic description in a new tab with `rel="noopener noreferrer"`.

#### Scenario: Open a link from Topic Details
- **WHEN** a participant clicks a link in a topic description
- **THEN** the link opens in a new tab and the dialog stays open

### Requirement: Legacy plain-text descriptions
The system SHALL show descriptions without HTML tags as plain text, with URLs turned into links.

#### Scenario: Existing topic
- **WHEN** a topic created before this change has a URL in its description
- **THEN** the description shows as plain text and the URL is a link

### Requirement: Topic links
The system SHALL let participants attach up to 10 http or https links to a topic in a dedicated Links field, and SHALL show them as chips that open in a new tab in the timer panel, Topic Details and history.

#### Scenario: Add several links
- **WHEN** a participant adds two links in the Add Topic dialog and submits it
- **THEN** both links are saved and appear as chips in the timer panel when the topic is discussed

#### Scenario: Invalid link
- **WHEN** a participant enters text that is not a web address, or a request sends a `javascript:` URL
- **THEN** the field shows an error and the server does not store it

#### Scenario: Links in older descriptions
- **WHEN** a topic created before this change has a URL in its description
- **THEN** the timer panel shows that URL as a link chip

### Requirement: Time's-up chime
The system SHALL play a short, soft chime when a running discussion timer reaches zero.

#### Scenario: Timer ends
- **WHEN** the discussion countdown reaches zero while the board is open
- **THEN** a short chime plays once

#### Scenario: Reload after the timer ended
- **WHEN** a participant loads the board after the timer already reached zero
- **THEN** no chime plays
