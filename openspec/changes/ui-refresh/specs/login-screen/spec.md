# Spec Delta

## Purpose

Defines the sign-in screen: its layout based on the shadcn `login-04` block, the light-mode aurora background, and the registration behavior it must preserve.

## ADDED Requirements

### Requirement: Login layout follows login-04
The system SHALL render the sign-in screen with the `login-04` structure: a centered card with the form on one side and an image panel on the other. The image panel SHALL be hidden below the `md` breakpoint. The block SHALL use the project tokens for color and the project logo and copy, not the template placeholders.

#### Scenario: Desktop layout
- **WHEN** the screen is at least `md` wide and no user is signed in
- **THEN** the card shows the form on one side and the image panel on the other

#### Scenario: Mobile layout
- **WHEN** the screen is narrower than `md`
- **THEN** only the form is visible, with no horizontal scroll

#### Scenario: No template leftovers
- **WHEN** the screen renders
- **THEN** it shows no "Acme Inc" text, no `placeholder.svg`, and no password field or social login buttons that the app does not support

### Requirement: Light aurora background
The system SHALL render the React Bits Aurora component behind the login card with `lightMode` enabled and color stops derived from the project palette. The background SHALL be decorative: it SHALL not receive focus, SHALL carry `aria-hidden`, and SHALL NOT block interaction with the form.

#### Scenario: Aurora renders
- **WHEN** the login screen loads in a browser with WebGL2
- **THEN** a canvas with the aurora fills the viewport behind the card, and the card stays readable with sufficient contrast

#### Scenario: WebGL2 is unavailable
- **WHEN** the browser cannot create a WebGL2 context
- **THEN** the login screen still renders and works on a token-based solid or soft gradient background, and no uncaught error is thrown

#### Scenario: Reduced motion
- **WHEN** the user prefers reduced motion
- **THEN** the aurora is paused or static

### Requirement: Registration behavior is unchanged
The system SHALL keep the current sign-in behavior: a required name, a required email validated with the existing rule, submission through `createOrGetUser`, storage of the user in `sessionStorage` under `lean-coffee-user`, and the same behavior on `/` and on `/[boardSlug]` including the join flow.

#### Scenario: Valid sign-in
- **WHEN** the user enters a name and a valid email and submits
- **THEN** the user is created or fetched, stored under `lean-coffee-user`, and the app shows the board list or the board

#### Scenario: Invalid input
- **WHEN** the name is empty or the email is invalid
- **THEN** an inline error appears and no request is sent
