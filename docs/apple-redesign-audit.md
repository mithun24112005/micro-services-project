# Apple-inspired redesign audit

## Scope and mode

The existing frontend is a greenfield React/Vite client added alongside the backend services. This pass is a visual-world replacement, not a feature rewrite. The authenticated product is an **Operate** surface: the interface must recede, content must remain primary, and visual quality must come from precision rather than decoration.

## Existing page structure

| Route | Current surface | Backend behavior to preserve |
| --- | --- | --- |
| `/login`, `/register` | Split auth layout and validated forms | identity register/login, token persistence |
| `/home` | Feed header, composer, paginated post list | post pagination, media upload → media ID → post create, owner deletion |
| `/explore` | Debounced search and result cards | full-text search endpoint |
| `/messages`, `/messages/:conversationId` | Conversation list and split-pane thread | REST history/sync plus direct Socket.IO connection |
| `/profile/:username` | Identity-only profile boundary | current authenticated username/ID only |
| `/settings` | Session and integration explanation | refresh-token logout and local session clear |

## Existing component structure

- `App.jsx` owns route composition and refresh-token bootstrap.
- `AppShell.jsx` owns desktop rail, mobile navigation, profile access, and logout.
- `components/` provides Brand, Avatar, Notice, Modal, and loading/empty states.
- `features/` owns auth, feed, explore, chat, profile, and settings surfaces.
- `lib/api.js` owns Axios, refresh retry, and feature API modules.
- `store/` owns auth persistence and chat transport/message state.
- `styles.css` is the shared token, component, responsive, and motion layer.

## Existing functionality

The current frontend has no mock data path. It uses the real gateway and chat service URLs, access/refresh-token rotation, multipart media upload, paginated posts, search, conversation REST endpoints, cursor history, socket subscriptions, message acknowledgements, deduplication, reconnect sync, and explicit backend limitation states.

## Existing design problems found

1. The warm editorial system is coherent but does not match the requested Apple-inspired neutral palette.
2. Repeated eyebrow labels and route numbers create visual noise and compete with page titles.
3. Surfaces use the same treatment for content cards, controls, and utility panels; hierarchy is flatter than it should be.
4. The shell is structurally sound but lacks a theme control, global search affordance, compact desktop chrome, and stronger active-state refinement.
5. The feed is card-heavy and does not yet feel like a continuous editorial stream with media doing the visual work.
6. Messaging works functionally, but the visual language is still generic chat UI rather than a quiet, high-contrast Messages-style workspace.
7. The product has reduced-motion support but not a complete light/dark token model.
8. Several controls use compact labels without a shared Apple-like control height, focus treatment, or translucent overlay material.

## Reuse and redesign plan

- Keep `api.js`, `authStore.js`, `chatStore.js`, query keys, event names, payloads, and feature mutation logic.
- Keep the existing feature boundaries and routes.
- Redesign `styles.css` as the single token system with light/dark themes, system typography, softer surfaces, and an intentional elevation scale.
- Upgrade `AppShell` with a theme toggle and a compact utility strip without inventing unsupported notifications.
- Add a lightweight reusable `ThemeToggle` and a shared `PageIntro` pattern that avoids redundant labels.
- Update feed cards, composer, auth, search, messages, profile, settings, and empty states to use the new token language.
- Preserve explicit data-boundary copy wherever backend data is unavailable.

## Integration invariants

- REST requests still use `VITE_API_BASE_URL` and Axios refresh handling.
- Socket.IO still connects directly to `VITE_CHAT_SOCKET_URL` with WebSocket-only transport and the same event payloads.
- Media upload remains limited to the backend’s 5 MB route limit.
- No likes, comments, follower counts, profile editing, chat attachments, or fabricated activity are added.
