# Proposal

## Why

Wrapped plays at a fixed pace, has no sound, and people cannot keep or share it outside the app.

## What Changes

- Global settings gain `wrappedSlideSeconds` (3 to 20, default 7) and `wrappedMusicEnabled` (default on), edited by admins in a new Wrapped section of Settings and validated in `PUT /api/global-settings`.
- Wrapped plays a generated lo-fi soundtrack (Web Audio, no audio files) with a mute button.
- People can download a PNG of the summary card and a vertical video (1080x1920) of every slide with the soundtrack. Both are rendered in the browser with canvas and MediaRecorder; nothing is uploaded. MP4 is used when the browser supports it, otherwise WebM.

Out of scope: posting directly to social networks and server-side rendering.

## Capabilities

### New Capabilities

- `wrapped-sharing`: Wrapped pacing and music settings, and client-side image and video export.
