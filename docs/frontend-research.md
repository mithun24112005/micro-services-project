# Frontend research

## Scope

This document records the backend contracts inspected before the frontend was built. The frontend uses the API gateway for REST traffic and connects directly to the chat service for Socket.IO, matching the repository README and service source.

## Existing architecture

| Service | Default port | Responsibility | Frontend access |
| --- | ---: | --- | --- |
| API gateway | 3000 | CORS, rate limiting, JWT validation, proxying | `VITE_API_BASE_URL` |
| Identity | 3001 | registration, login, refresh-token rotation, logout, internal user lookup | via gateway `/v1/auth/*` |
| Post | 3002 | post CRUD, pagination, Redis cache, RabbitMQ events | via gateway `/v1/posts/*` |
| Media | 3003 | multipart upload to Cloudinary and media records | via gateway `/v1/media/*` |
| Search | 3004 | full-text post search and cache | via gateway `/v1/search/*` |
| Chat | 3005 | conversations, message history/sync, Redis presence, Socket.IO | REST via gateway; socket direct |

MongoDB is service-owned. Redis supports rate limits/caches/presence. RabbitMQ publishes `post.created` and `post.deleted`. Cloudinary owns uploaded media assets.

## REST endpoints and response shapes

### Identity

- `POST /v1/auth/register` with `{ username, email, password }` → `{ success, message, accessToken, refreshToken }`.
- `POST /v1/auth/login` with `{ email, password }` → `{ success, message, accessToken, refreshToken, user: { id } }`.
- `POST /v1/auth/refresh-token` with `{ refreshToken }` → `{ success, message, accessToken, refreshToken }`. The old refresh token is deleted and the new one is persisted.
- `POST /v1/auth/logout` with `{ refreshToken }` → `{ success, message }`.

Registration/login validation is Joi-backed: usernames are alphanumeric, 3–30 characters; emails must be valid; passwords are at least 6 characters. Access JWTs expire after 10 minutes. Refresh tokens are random values stored with a seven-day expiry.

### Posts

- `POST /v1/posts/create-post` with `{ content, mediaIds?: string[] }` → `{ success, message, post }`.
- `GET /v1/posts/get-all-posts?page=1&limit=10` → `{ success, posts: { posts, currentPage, totalPages } }`.
- `GET /v1/posts/get-post/:postId` → `{ success, post }`.
- `DELETE /v1/posts/delete-post/:postId` → `{ success, message }`.

Post documents contain `user`, `content`, `mediaIds`, `createdAt`, and timestamps. There are no like, comment, follow, feed-ranking, or user-profile endpoints.

### Media

- `POST /v1/media/upload` with multipart field `file` → `{ success, message, mediaId, url }`.
- `GET /v1/media/get-all` → `{ success, media: Media[] }`.

The media route limits a single file to 5 MB. Media records include `_id`, Cloudinary metadata, original name, MIME type, URL, user ID, and timestamps. The frontend publishes only after upload succeeds and uses the media record ID in `mediaIds`.

### Search

- `GET /v1/search/search?query=<terms>` → `{ success, data: Search[] }`.

Search records contain the indexed post ID, owner ID, content, and timestamps. Search is text-indexed and limited to 10 results. Indexing is asynchronous after RabbitMQ post events, so a just-created post may not appear immediately.

### Chat REST

- `POST /v1/chat/conversations` with `{ participantId }` → `{ success, conversation }`.
- `GET /v1/chat/conversations` → `{ success, conversations: Conversation[] }`.
- `GET /v1/chat/conversations/:conversationId` → `{ success, conversation }`.
- `GET /v1/chat/conversations/:conversationId/messages?direction=older|newer&cursor=&limit=` → `{ success, messages, nextCursor, hasMore }`.
- `POST /v1/chat/sync` with `{ conversations: [{ conversationId, cursor, limit? }] }` → `{ success, conversations: [{ conversationId, messages, nextCursor, hasMore }] }`.
- `GET /v1/chat/users/search?username=<query>` → `{ success, users: [{ id, username }] }`.
- `GET /v1/chat/users/:userId/presence` → `{ success, userId, presence: { online, lastSeenAt, degraded } }`.

Conversation users are only hydrated with `id` and `username`; the backend does not expose avatar/profile metadata.

## Socket.IO contract

The socket connects to the Chat Service URL with `transports: ['websocket']`, `allowUpgrades: false`, and `auth: { token: accessToken }`. The server validates the same JWT secret and disconnects the socket when the token expires.

Client events:

- `conversation:subscribe` / `conversation:unsubscribe` with `{ conversationId }`, optional acknowledgement `{ success }`.
- `message:send` with `{ conversationId, clientMessageId, body }`, optional acknowledgement `{ success, duplicate, message }`.

Server events:

- `message:new` with serialized message `{ id, conversationId, senderId, clientMessageId, sequence, body, createdAt, updatedAt }`.
- `presence:update` with `{ userId, online, lastSeenAt }`.
- `error` with `{ code, message }`.

Messages persist before broadcast. `clientMessageId` is unique per sender/conversation, and `sequence` is the authoritative order. The frontend deduplicates by message ID/client ID, tracks the highest sequence, subscribes/unsubscribes by route, and calls `/sync` after reconnect.

## Integration risks and unsupported features

1. Access and refresh tokens are returned in JSON, so the frontend cannot use an HttpOnly refresh cookie without a backend change. The current implementation keeps the access token in session storage and the refresh token in local storage; this is documented in Settings.
2. Post records store owner IDs, not usernames. Feed cards therefore render a stable shortened ID rather than inventing a display name.
3. Post records store media IDs; the frontend hydrates known IDs from `/v1/media/get-all`. If a record is unavailable, it shows a transparent boundary message.
4. No user-facing profile endpoint exists. Profile UI intentionally shows only authenticated identity data.
5. Chat supports text only. Composer attachments are not presented.
6. Search indexing is eventually consistent and exposes post documents without hydrated usernames/media URLs.
7. Gateway CORS is permissive and Chat Service origin allowlisting must include the frontend origin in `SOCKET_IO_ALLOWED_ORIGINS`.
