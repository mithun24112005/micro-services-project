# Frontend architecture

## Stack

React 18, Vite, JavaScript, React Router, TanStack Query, Zustand, Axios, Socket.IO Client, React Hook Form, Zod, Lucide React, and CSS custom properties. The app intentionally keeps design tokens in `src/styles.css` so responsive and motion behavior have one source of truth.

## Structure

```text
frontend/
  public/
  src/
    components/       reusable visual primitives
    features/         auth, feed, explore, chat, profile, settings
    layout/           protected route and responsive app shell
    lib/              API client and formatting helpers
    store/            auth and chat client state only
    App.jsx
    main.jsx
    styles.css
```

## State boundaries

- TanStack Query owns REST server state, cache invalidation, loading, and error states.
- Zustand owns the current authenticated session and ephemeral chat transport state/messages.
- The access token is kept in `sessionStorage`; the refresh token is kept in `localStorage` because the backend currently returns it in JSON. Axios retries one failed protected request after a single refresh attempt and clears the session when refresh fails.
- No fake data is used in application views. Empty, loading, and backend limitation states are explicit.

## Route map

Public: `/login`, `/register`.

Protected: `/home`, `/explore`, `/messages`, `/messages/:conversationId`, `/profile/:username`, `/settings`.

## Socket lifecycle

`MessagesPage` creates one direct Socket.IO connection for the protected app session. It uses WebSocket-only transport, authenticates through the handshake, registers connection/reconnect/error handlers, subscribes to the active conversation, deduplicates inbound messages, tracks sequence numbers, and calls `/v1/chat/sync` after reconnect. Route cleanup unsubscribes and disconnects the socket.

## Component responsibilities

- `Composer`: upload first, then post with returned media ID; invalidates feed queries after publish.
- `PostCard`: renders only backend post fields, supports owner-only deletion, and hydrates media URLs from the media index.
- `ExplorePage`: debounces the actual search endpoint and renders indexed records.
- `MessagesPage`: conversation list, history cursor, reconnect sync, presence/connection status, and text-only composer.
- `ProfilePage`: only authenticated ID/username because no public profile endpoint exists.

## Interaction reliability additions

- `Modal` owns focus entry, Escape handling, Tab containment, and focus restoration.
- `States` exposes structural feed, conversation, and message skeletons instead of relying on a blank page or generic spinner.
- `PostCard` closes its menu on outside input or Escape and disables removal while the delete request is pending.
- `MessagesPage` tracks presence, failed sends, history loading, older-message loading, and bottom-stickiness independently so one network action does not freeze the whole app.

## Run locally

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Set `VITE_API_BASE_URL` to the gateway (default `http://localhost:3000/v1`) and `VITE_CHAT_SOCKET_URL` to Chat Service (default `http://localhost:3005`). Configure Chat Service `SOCKET_IO_ALLOWED_ORIGINS=http://localhost:5173` for local WebSocket access.
