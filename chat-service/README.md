# Chat Service

Chat Service provides authenticated one-to-one text messaging for the micro-services project. It owns conversation and message persistence, realtime delivery, cursor-based history, offline synchronization, and Redis-backed presence.

## Local configuration

Copy `.env.example` to `.env` when running the service outside Compose. Use the same `JWT_SECRET` as Identity Service. `INTERNAL_SERVICE_TOKEN` must match the root Compose value used by Identity Service.

The service uses:

- MongoDB for `Conversation`, `Message`, and `UserPresence` records.
- Redis for rate limiting, active socket presence, stale-entry cleanup, and Socket.IO adapter distribution.
- Socket.IO with WebSocket-only transport on port `3005`.

The service calls Identity Service through its private internal-user API to list, search, and hydrate public user records. It returns only user IDs and usernames from those lookups.

## Endpoints

Liveness and readiness are direct service endpoints:

```text
GET http://localhost:3005/health
GET http://localhost:3005/ready
```

REST routes are normally accessed through the gateway under `/v1/chat`. The direct service base path is `/api/chat`. Protected requests require `Authorization: Bearer <access-token>`:

```text
POST /v1/chat/conversations
GET  /v1/chat/conversations
GET  /v1/chat/conversations/:conversationId
GET  /v1/chat/conversations/:conversationId/messages
POST /v1/chat/sync
GET  /v1/chat/users
GET  /v1/chat/users/search?username=<query>
GET  /v1/chat/users/:userId/presence
```

`GET /users` returns up to 100 users excluding the authenticated user. `GET /users/search` performs a case-insensitive username search and accepts 1–50 characters. A conversation is created explicitly with `POST /conversations`; registering a user does not create one automatically.

Socket.IO connects directly to `http://localhost:3005`:

```js
const socket = io('http://localhost:3005', {
  auth: { token: accessToken },
  transports: ['websocket'],
});
```

Messages require a unique `clientMessageId`. The server persists a message before broadcasting `message:new` and acknowledges retries idempotently. Clients should sort by `sequence` and use `/sync` when realtime events arrive out of order or a connection reconnects.

Socket presence is scoped to the user's active connections. The service keeps a user online while at least one device remains connected and records the last-seen time after the final connection closes.

## Configuration

Create `.env` from `.env.example` when running outside Compose.

| Variable | Purpose | Local/default value |
|---|---|---|
| `PORT` | HTTP and Socket.IO listener | `3005` |
| `NODE_ENV` | Runtime environment | `development` |
| `MONGO_URI` | Conversation, message, and presence database | `mongodb://localhost:27017/chat-service` |
| `REDIS_URL` | Presence, rate limiting, and Socket.IO adapter | `redis://localhost:6379` |
| `REDIS_KEY_PREFIX` | Redis namespace for chat keys | `chat:` |
| `JWT_SECRET` | Verify access tokens | Same value used by Identity Service and the gateway |
| `IDENTITY_SERVICE_URL` | Private Identity Service URL | `http://localhost:3001` |
| `INTERNAL_SERVICE_TOKEN` | Authenticate private Identity Service requests | Set the same value in Identity Service |
| `SOCKET_IO_ALLOWED_ORIGINS` | Comma-separated browser origins | Localhost Vite and gateway origins |
| `MESSAGE_MAX_LENGTH` | Maximum message body length | `4000` |
| `MESSAGE_RATE_LIMIT_POINTS` | Message rate-limit points per window | `20` |
| `MESSAGE_RATE_LIMIT_DURATION_SECONDS` | Message rate-limit window | `10` |
| `PRESENCE_TTL_SECONDS` | Active connection TTL | `60` |
| `PRESENCE_HEARTBEAT_SECONDS` | Presence heartbeat interval | `20` |
| `PRESENCE_CLEANUP_INTERVAL_SECONDS` | Stale-presence cleanup interval | `30` |

The `/ready` endpoint returns `200` only when MongoDB and Redis are reachable. It returns `503` with dependency details while either dependency is unavailable.

## Tests

Use the existing local MongoDB and Redis services with isolated test database/key-prefix settings. Do not use production credentials or clean development data.

From the repository root:

```powershell
Push-Location .\chat-service; npm ci; npm test -- --run; Pop-Location
Push-Location .\chat-service; npm run test:integration -- --run; Pop-Location
```

The default test command includes unit, authentication, and infrastructure-gated integration coverage. MongoDB/Redis-dependent suites skip when their configured endpoints cannot be reached; skipped tests are not a substitute for running the full integration suite in CI.
