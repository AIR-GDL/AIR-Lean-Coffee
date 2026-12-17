## ADDED Requirements

### Requirement: Automatic link display text
The system SHALL fetch the page title of a link added to a topic and use it as the link's display text.

#### Scenario: Adding a link with a title
- **WHEN** a user adds `https://www.google.com/` to a topic
- **THEN** the link shows "Google" as its display text and the URL as secondary text

#### Scenario: Page without a readable title
- **WHEN** the page cannot be fetched or has no title
- **THEN** the link shows its URL and the user can still add display text by hand

### Requirement: User control over display text
The system SHALL let the user edit or remove a link's display text before saving.

#### Scenario: Removing display text
- **WHEN** the user chooses "Show the URL instead"
- **THEN** the link shows its URL and the saved topic stores no display text for it

#### Scenario: Reopening a topic
- **WHEN** a saved topic whose link has no display text is edited again
- **THEN** the app does not fetch a title for that link unless the user asks for it

### Requirement: Safe title fetching
The system SHALL fetch titles only from public http(s) addresses on the default ports.

#### Scenario: Internal address
- **WHEN** a link points to, resolves to, or redirects to a private, loopback, link-local or metadata address
- **THEN** no request is made to that address and the endpoint returns no title

#### Scenario: Unknown requester
- **WHEN** the request has no requester email or the email is not a known user
- **THEN** the endpoint responds 400 or 403
