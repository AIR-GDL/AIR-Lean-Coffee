# Changelog

All notable changes to Lean Coffee will be documented in this file.

## [5.1.0] - 17 Dec 2026

### Added
- Board admins can choose a custom board link such as `/air-gdl`. The link is checked live against the database, both when a board is created (optional "Custom link") and in the board settings ("Board link").
- Old board links keep working after a change: they open the board and move to its current link. Open board pages follow the change automatically.

## [5.0.4] - 17 Dec 2026

### Fixed
- Discussion time counts only the active round: time spent voting, waiting after the timer ran out, or leaving a topic open no longer adds hours.
- Wrapped, Reports and the Wiki cap discussion times that were inflated by older data, so totals and the longest discussion look realistic.
- Wrapped and Reports show people's names instead of part of their email address when a voter's account is known.

## [5.0.3] - 17 Dec 2026

### Fixed
- Opening an older confirmation link after the email is already confirmed now says the email is already confirmed and asks you to sign in, instead of claiming you are signed in.
- Expired confirmation links now say they expired and point to sign in for a new email.

## [5.0.2] - 17 Dec 2026

### Fixed
- Verification, password reset and account notice emails are delivered in production; the server now waits for each email to finish sending.

### Technical
- Replaced the deprecated Mongoose `new: true` option with `returnDocument: 'after'`.

## [5.0.1] - 17 Dec 2026

### Fixed
- Sign-up no longer fails with a server error when the first database connection of the auth service drops; the connection now reconnects on its own.

### Technical
- Auth index names in the migration script match the names Better Auth generates. Environments that already have the older indexes keep them.

## [5.0.0] - 17 Dec 2026

### Breaking Changes
- Accounts now use an email and a password, with email confirmation. They replace the name and email sign-in.
  - Existing users sign up once with the same email address. Their votes, boards and roles stay linked to the account.
- Everyone is signed out once when this version is deployed.
- New required environment variables: `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`, plus `EMAIL_PROVIDER` and its email settings (see `docs/ENVIRONMENTS.md`).
  - Vercel: set these for Preview and Production before deploying. Production must use `EMAIL_PROVIDER=smtp` or `resend`.
  - After deploy, an admin should set the sign-up domain list to `improving.com` in Settings. An empty list lets anyone sign up.
- Identity comes only from the server session. Clients no longer send identity in headers or request bodies.

### Added
- Sign up, sign in and sign out with an email and a password
- Email confirmation before the first sign-in, with a resend option
- Forgot password and reset password by email
- Sign-up domain setting for admins, so only listed email domains can create an account (empty means anyone)
- Per-board allowed email domains, so a board can limit who may join
- Email delivery through SMTP or Resend, with a console mode for local development
- Topic read mode, and page titles shown for links in topics
- Show and hide toggle on every password field (sign in, sign up, reset password, and board passwords)
- Board admins can set, change or remove the board password from the board settings

### Security
- The server no longer trusts the client to say who the user is
- Real-time presence and publishing need a signed-in session, and only board members can use a board
- Several API routes gained membership and admin checks in the database

### Fixed
- Pusher events are scoped to their board, and discussion extra time is saved
- Exported Wrapped text no longer overlaps or gets cut off
- Members who join a password-protected board are no longer asked for the password again after signing in
- Board admin dialog no longer logs a duplicate-key error when it opens

### Changed
- Toasts restyled to match the app
- Coffee is the default brand color, and the app's brand color is used across the interface
- Auth emails redesigned with the app logo and one consistent type scale, themed with the brand color

### Technical
- Better Auth 1.7 for sessions and email and password, with a MongoDB adapter
- nodemailer for SMTP email
- New `migrate:auth` script (`scripts/migrate-auth.ts`). It supports `--dry-run`, requires `--confirm` for writes, and never deletes documents
- `.env.local.example` organized by section, with the auth and email block tidied

## [4.3.0] - 12 Dec 2026

### Added
- Wiki: every discussed topic becomes a page you can search, with notes and outcomes anyone on the board can edit
- Collections to organize pages by theme, team or project
- Export a page as Markdown, or a collection or the whole wiki as a ZIP of Markdown files

## [4.2.0] - 12 Dec 2026

### Added
- New Reports: pick 30 days, 90 days, 12 months or all time and see the change against the previous period
- Activity chart, top proposers and voters, most voted topics, longest discussions, busiest weekdays, top words and most shared sites
- A shortcut from Reports to Wrapped

### Fixed
- Links inside topic descriptions and one Wrapped slide used black instead of the brand color

### Technical
- Replaced D3 with shadcn charts (Recharts)

## [4.1.0] - 12 Dec 2026

### Added
- Wrapped settings for admins: seconds per slide and music on by default
- A generated soundtrack for Wrapped, with a mute button
- Download Wrapped as a PNG summary card or as a vertical video with music, made in your browser

## [4.0.0] - 12 Dec 2026

### Breaking Changes
- `APP_ENV` is now required (`develop`, `staging` or `production`) and must match `MONGODB_DB_NAME`
  - The app and the migration scripts refuse to start without it
  - Every `.env.local` and Vercel environment must set it

### Added
- Lean Coffee Wrapped: a full-screen, animated recap of a board for a year or a month, for the whole board or just you
- Rich text topic descriptions with a formatting toolbar, a Markdown view and Markdown paste
- A Links field on topics; links typed in the description move there automatically
- A new app shell with a left sidebar, a board switcher and a user menu
- Command menu (⌘K / Ctrl+K) with "Add a topic" first and boards ranked by use
- Global settings for admins: brand color, board defaults and shortcuts
- Unified feedback dialog (bug, idea or other) and a redesigned Feedback view
- Rename participants (yourself, or anyone as an admin) and an announcement when you become an admin
- Table and cards views for the board list
- A soft chime when a discussion's time runs out
- Environment guard and a database copy script for develop and staging

### Changed
- DM Sans across the app and a new login page
- Redesigned timer panel, add-time dialog, time's up and topic vote dialogs
- Unified board columns, topic cards and every dialog's heading and layout
- Participants list with a row menu, presence dots and sorting by admin, online and name
- Admins dialog shows names and offers a member picker
- New brand loader and skeletons instead of the Lottie animation

### Fixed
- Real-time channels were never subscribed after a remount, so votes, topics and presence did not arrive
- Removing a board admin always failed with "User not found"
- The timer bar did not fill after adding time
- Double scroll in the session sidebar on short screens

### Technical
- Updated Next.js to 16.5.1, Radix, lucide-react, Mongoose and tooling
- Topic descriptions are sanitized on the server and before rendering

## [3.0.0] - 16 Feb 2026

### 🎉 Major Release — Multi-Board System

### ⚠️ Breaking Changes
- **`MONGODB_DB_NAME` is now required** — no default fallback; must be defined in `.env.local`
- **All API routes are board-scoped** — `GET /api/topics`, `GET /api/topics/history`, `GET /api/settings`, `POST /api/settings` now require `boardId`
- **Routing changed** — board UI moved from `/` to `/[boardSlug]` (e.g., `/xM0AJXRiit`); root `/` now shows the board list

### Added
- **Multi-board system** with unique nanoId-based URLs for each board
  - Create, join, and share boards via URL
  - Optional password protection for boards (bcrypt hashed)
  - Board-scoped topics, settings, and Pusher channels
- **Board admin management** — admins can invite other admins by email from the board list
  - Shield icon on board cards for admin management
  - Board creator cannot be removed from admins
- **Board list landing page** — after login, users see their boards and can create new ones
- **Share Board button** in sidebar — copies the board URL to clipboard
- **`POST /api/boards`** — create a new board
- **`GET /api/boards`** — list boards for a user
- **`GET /api/boards/[slug]`** — get board by slug
- **`POST /api/boards/[slug]/join`** — join a board (with optional password)
- **`POST /api/boards/[slug]/admins`** — add admin (admin-only)
- **`DELETE /api/boards/[slug]/admins`** — remove admin (admin-only)
- **Join Board dialog** with password prompt for protected boards
- **Create Board dialog** with optional password protection
- **Migration documentation** at `docs/BOARD-MIGRATION.md`

### Changed
- **Board model** — new `admins` array field for board-level admin roles
- **Topic model** — added `boardId` field (required, indexed)
- **AppSettings model** — added `boardId` field (required, unique per board)
- **User model** — added `boards` array to track board memberships
- **Landing page** simplified to login → board list flow
- **LoginForm** — shows board name context when accessing via board URL
- **Sidebar** — dynamic board name, Share Board button, removed "AIR Board" label
- **All Pusher channels** are now board-scoped (`lean-coffee-<boardId>`)
- **Removed all "AIR" branding** — renamed to "Lean Coffee" throughout

### 🛠️ Technical
- **New dependencies**: `nanoid`, `bcryptjs`, `@types/bcryptjs`
- **Board model** (`src/models/Board.ts`) with slug, name, password, admins, members
- **Dynamic routing** via `src/app/[boardSlug]/page.tsx`
- **Board-scoped hooks**: `useTopics(boardId)`, `useUsers(boardId)`
- **Board-scoped Pusher**: `usePusherTopics({ boardId })`, channel names include boardId

## [2.0.1] - 16 Feb 2026

### 🔧 Maintenance
- **Version bump** to 2.0.1 — `package.json` version now stays in sync with releases
  - `version.ts` reads from `package.json` dynamically, so the version displayed in the app (login footer) is always up to date

### 🐛 Bug Fixes
- **Fixed infinite re-render loop** that occurred after user login, causing the application to get stuck on "Loading board..." with "Maximum update depth exceeded" error
  - Root cause: Unstable function references in `LoaderContext`, `PusherContext`, and `useLocalStorage` hooks were causing cascading infinite re-render loops
  - Wrapped `showLoader`/`hideLoader` in `useCallback` in `LoaderContext.tsx`
  - Replaced `channels` state with `ref` in `PusherContext.tsx` and wrapped `subscribe`/`unsubscribe` in `useCallback`
  - Wrapped `setValue` in `useCallback` in `useLocalStorage.ts` using functional state updater pattern
  - Memoized context value in `PusherContext` to prevent unnecessary consumer re-renders

## [2.0.0] - 9 Feb 2026

### 🎉 Major Release - Brand Renaming & UI Overhaul

### Changed
- **Renamed application** from "AIR Lean Coffee" to "Lean Coffee" across all components and documentation
- **Renamed main board** from "Main Board" to "AIR Board" throughout the application
- **Updated project branding** with new logo and simplified naming

### Added
- **Reports SPA route** with D3.js data visualization
  - Discussions per month chart
  - Top contributors visualization
  - Vote distribution analysis
  - KPI cards with key metrics
- **Changelog SPA route** converted from modal to full-page experience
- **Bug History** view integrated into navigation
- **Real-time Pusher integration** for multi-user synchronization
  - Timer synchronization across all users
  - Topic updates in real-time
  - User presence tracking
  - Vote synchronization

### 🎨 UI/UX Improvements
- **Sidebar redesign** with floating dropdown menus
  - Support section now uses DropdownMenu (shadcn style)
  - Settings moved from footer to regular menu item
  - Feedback as standalone menu item
  - Collapsible to icon-only rail (sidebar-07 style)
- **Vote circle styling** - voted topics now show #005596 background with white text
- **Section differentiation** - TOP VOTED section with subtle blue background tint
- **Horizontal scroll fix** - removed SidebarSeparator overflow issues
- **Enhanced accessibility** with proper ARIA labels and keyboard navigation

### 🛠️ Technical Improvements
- **Bun runtime** as default package manager and JavaScript runtime
- **Next.js 16** App Router optimization
- **React 19** with latest hooks and patterns
- **TypeScript strict mode** throughout the application
- **MCP server integration** for enhanced development experience
- **Real-time infrastructure** with Pusher channels
- **Improved error handling** and user feedback
- **Performance optimizations** for large topic lists

### 📊 New Features
- **Advanced voting system** with visual feedback
- **Timer expiration modal** with 3-option voting (Against/Neutral/Favor)
- **Discussion analytics** and reporting
- **Enhanced participant management** with role-based permissions
- **Archive system** for completed discussions

### 🐛 Bug Fixes
- Fixed horizontal scroll in sidebar
- Improved mobile responsiveness
- Enhanced timer synchronization reliability
- Better state management for real-time updates

## [1.5.0] - 10 Nov 2025

### Added
- Real-time user presence with online/offline status
- Admin-only controls for discussion management
- Timer and voting system synchronization across all clients
- Role-based access control (Admin/User)
- Session management and automatic cleanup
- Visual indicators for admin users

### Improved
- UI/UX with consistent styling and feedback
- Real-time updates using Pusher
- Error handling and user feedback
- Performance optimizations
- Mobile responsiveness

### Technical
- Implemented Pusher for real-time communication
- Added role-based permissions system
- Enhanced security with proper session management
- Optimized state management for real-time updates
- Improved code organization and maintainability

## [1.4.0] - 25 Oct 2025

### Added
- Topic archiving system for discussed topics
- Archive icon button in discussed column
- Modal confirmation for archiving topics
- User deletion with session cleanup and automatic redirect
- Improved card UI with modal-based editing
- Compact vote button with hover expansion
- Archive button with icon display

### Improved
- Card editing moved to modal interface
- Vote button redesigned with dynamic icons (thumbs up/down)
- Delete confirmation with countdown timer (5 seconds)
- Modal UI consistency with header buttons
- ESC key support for closing all modals
- Responsive button styling with smooth animations
- Better visual feedback for user interactions

### Technical
- Added `archived` property to Topic model
- Implemented user validation on session detection
- Session storage cleanup on user deletion
- Google Material Icons for all buttons (thumbs up/down, archive)
- Smooth 300ms transitions for all button interactions
- Improved modal button styling consistency

## [1.3.0] - 25 Oct 2025

### Added
- Global loading system with Lottie animation
- Preloaded Lottie animation for instant display
- Loading indicators for all async operations (registration, board load, topic creation, voting, etc.)
- Optimized animation preload with high-priority fetch
- Smooth loading experience with white background and centered animation
- Large, bold loading messages (text-2xl font-bold)

### Improved
- User registration flow with loading feedback
- Board initialization with loading state
- All async operations now show contextual loading messages
- Removed confirmation alert from logout (direct logout)
- Animation preloading at app startup to eliminate loading delays

### Technical
- Implemented LoaderContext with 3-second minimum duration for all operations
- Created LottieLoader component with preload support
- Added PreloadLink component for HTML-level animation preloading
- Optimized animation fetch with AbortController for cleanup

## [1.2.0] - 25 Oct 2025

### Added
- Logo branding with favicon
- Improved UI with responsive logos
- Enhanced version tracking system
- Expanded changelog modal
- Added version display in login

## [1.1.0] - 23 Oct 2025

### Added
- Upgraded to Next.js 16.0.0
- Updated React to 19.2.0
- Added feedback and bug reporting system
- Added changelog tracking
- Improved TypeScript configuration
- Enhanced accessibility features

## [1.0.0] - 20 Oct 2025

### Added
- Initial release of AIR Lean Coffee
- Implemented Lean Coffee board with drag-and-drop
- Added voting system with 3 votes per user
- Integrated timer for discussions
- Added discussion history tracking
- User registration and session management
- Real-time participant list
