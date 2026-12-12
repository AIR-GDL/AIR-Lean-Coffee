## ADDED Requirements

### Requirement: Wrapped settings
The system SHALL let admins set the seconds per Wrapped slide (3 to 20) and whether music plays by default, and SHALL reject values outside those rules.

#### Scenario: Invalid slide duration
- **WHEN** an admin saves a slide duration of 99 seconds
- **THEN** the server responds 400 and the settings do not change

### Requirement: Soundtrack
The system SHALL play a generated soundtrack during Wrapped when music is enabled, and SHALL let the viewer mute it.

#### Scenario: Mute
- **WHEN** the viewer presses the mute button
- **THEN** the music fades out and the story keeps playing

### Requirement: Client-side export
The system SHALL let the viewer download a PNG summary and a video of every slide, rendered in the browser.

#### Scenario: Download a video
- **WHEN** the viewer chooses Video
- **THEN** the story pauses, a progress indicator shows while the slides are recorded at the configured pace, and the file downloads when recording ends

#### Scenario: Unsupported browser
- **WHEN** the browser has no MediaRecorder video support
- **THEN** the video option is disabled and explains why
