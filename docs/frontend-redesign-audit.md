# Frontend redesign audit

Date: 2026-11-30

## Scope and product mode

The frontend is a React 18 and Vite application that sits on top of the existing microservices. The authenticated product is an Operate surface: users return to write, browse, search, and message, so clarity and repeatable interaction quality take priority over decorative effects.

The pasted mission was used as the implementation brief. Its backend constraints were treated as product requirements, not as permission to invent unsupported social features.

## Inspected implementation

- Routing and bootstrap: `frontend/src/App.jsx`, `layout/AppShell.jsx`, `layout/ProtectedRoute.jsx`.
- Shared UI: `components/Avatar.jsx`, `Brand.jsx`, `Modal.jsx`, `Notice.jsx`, `States.jsx`, `ThemeToggle.jsx`.
- Feature surfaces: `features/auth`, `features/feed`, `features/explore`, `features/chat`, `features/profile`, and `features/settings`.
- Client state and network: `lib/api.js`, `lib/format.js`, `store/authStore.js`, `store/chatStore.js`, `store/themeStore.js`.
- Visual system: `frontend/src/styles.css`.
- Backend contracts: gateway routes, identity token controllers, post/media/search routes, and chat REST/socket services.

## Route and contract map

| Route | Surface | Supported behavior preserved |
| --- | --- | --- |
| `/login`, `/register` | Validated authentication | Identity registration, login, refresh, logout |
| `/home` | Text-first feed | Paginated posts, media upload, owner deletion |
| `/explore` | Search | Debounced full-text post search |
| `/messages`, `/messages/:conversationId` | Direct chat | Conversation REST, history cursors, Socket.IO, reconnect sync, presence |
| `/profile/:username` | Identity boundary | Authenticated username and ID only |
| `/settings` | Preferences and session | Theme preference, session details, logout |

## Findings and implementation decisions

1. The visual language is now light-first, neutral, system-typographic, and blue-accented with a deliberate dark token set.
2. The feed is a continuous stream rather than a wall of equal floating cards. Media keeps stable aspect ratios and lazy loads.
3. Every asynchronous primary surface has a designed loading, empty, and error state. Feed and conversation loading use structural skeletons; buttons use inline pending labels.
4. Dialogs now manage focus, trap Tab navigation, close on Escape, and restore focus to the opener.
5. Post menus close on outside pointer input and Escape, and destructive actions are disabled while pending.
6. Chat presence is read from the supported presence endpoint and `presence:update` socket event. Failed sends remain visible with an honest retry action.
7. Older chat history preserves the user's scroll offset. New messages only force the view to the bottom when the user was already near the bottom.
8. No likes, comments, follows, stories, reels, profile editing, fake recommendations, or fabricated counts were added.

## Known verification boundary

The production build, diff whitespace check, anti-slop scan, and motion scan were run. A live browser session, real service integration, screen-reader pass, and 200% zoom pass were not available in this run and remain explicit QA follow-ups.
