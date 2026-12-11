# Spec Delta

## Purpose

Defines the brand icon, the command palette, loading skeletons and the unified feedback flow.

## ADDED Requirements

### Requirement: Cup icon as brand mark and favicon
The system SHALL show the coffee cup icon (without the wordmark) in the sidebar board switcher and as the browser favicon.

#### Scenario: Favicon
- **WHEN** any page loads
- **THEN** the browser tab shows the cup icon

### Requirement: Command palette with platform shortcut
The system SHALL open a command palette with `⌘K` on macOS and `Ctrl K` on other platforms, and from a search trigger in the page header that displays the matching modifier. The palette SHALL list the user's boards, the current board's views, and actions (new board, share link, send feedback, settings for admins, log out).

#### Scenario: Open and navigate
- **WHEN** the user presses the shortcut and picks a board
- **THEN** the palette closes and the app navigates to that board

#### Scenario: Platform label
- **WHEN** the app runs on Windows or Linux
- **THEN** the trigger shows `Ctrl K` instead of `⌘K`

### Requirement: Content-shaped skeletons
The system SHALL show skeleton placeholders shaped like the content while data views load, instead of text or a full-screen overlay.

#### Scenario: Board loading
- **WHEN** a board's topics are loading
- **THEN** three column skeletons with card placeholders are shown inside the app shell

### Requirement: Unified feedback
The system SHALL collect bugs, ideas and other feedback through one dialog of type Bug, Idea or Other, store them through `/api/bugs` with a `type`, and list them in one "Feedback" history with a type badge. Severity SHALL be required only for bugs.

#### Scenario: Send an idea
- **WHEN** the user sends feedback of type Idea with a title and description
- **THEN** it is saved with `type: 'idea'` and appears in the Feedback history
