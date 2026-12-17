# Spec Delta

## Purpose

Defines app-wide settings that only admins can change: app name, brand color and the defaults new boards start from.

## ADDED Requirements

### Requirement: Global settings are readable by everyone and writable by admins
The system SHALL store one global settings document with `appName`, `brandColor`, `defaultVotesPerUser`, `defaultDiscussionMinutes`, `minDiscussionMinutes` and `maxDiscussionMinutes`. `GET /api/global-settings` SHALL return it, creating it with defaults when missing. `PUT /api/global-settings` SHALL update it only when the requester's stored user has the `admin` role, and SHALL validate every field.

#### Scenario: Non-admin write is rejected
- **WHEN** `PUT /api/global-settings` is called with a `requestedByEmail` whose user has no `admin` role
- **THEN** the response is 403 with `{ error }` and the document is unchanged

#### Scenario: Invalid values are rejected
- **WHEN** an admin sends a brand color that is not `#rrggbb`, or a minimum not below the maximum
- **THEN** the response is 400 with `{ error }`

### Requirement: Settings dialog for admins
The system SHALL offer a settings dialog with a section nav (General, Appearance, Board defaults, Shortcuts) to users with the `admin` role, reachable from the user menu and the command palette. Users without the role SHALL see no entry point.

#### Scenario: Admin changes the brand color
- **WHEN** an admin picks a preset or types a valid hex and saves
- **THEN** buttons, links and badges use the new color without a reload, and the preview showed it before saving

### Requirement: Board defaults seed new board settings
The system SHALL return the global board defaults from `GET /api/settings` for a board that has no settings document. Per-board voting and timing SHALL stay editable on the board.

#### Scenario: Board without settings
- **WHEN** a board has no `AppSettings` document
- **THEN** its settings response uses the global defaults
