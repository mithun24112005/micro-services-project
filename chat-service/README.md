# Chat Service

Chat Service provides authenticated one-to-one text messaging for the micro-services project.

## Local configuration

Copy `.env.example` to `.env` when running the service outside Compose. Use the same `JWT_SECRET` as Identity Service. `INTERNAL_SERVICE_TOKEN` must match the root Compose value used by Identity Service.

The service uses:

- MongoDB for `Conversation`, `Message`, and `UserPresence` records.
- Redis for rate limiting, active socket presence, stale-entry cleanup, and Socket.IO adapter distribution.
- Socket.IO with WebSocket-only transport on port `3005`.

## Endpoints

Liveness and readiness are direct service endpoints:

```text
GET http://localhost:3005/health
GET http://localhost:3005/ready
```

REST routes are normally accessed through the gateway under `/v1/chat`. Protected requests require `Authorization: Bearer <access-token>`:

```text
POST /v1/chat/conversations
GET  /v1/chat/conversations
GET  /v1/chat/conversations/:conversationId
GET  /v1/chat/conversations/:conversationId/messages
POST /v1/chat/sync
GET  /v1/chat/users/search?username=<query>
GET  /v1/chat/users/:userId/presence
```

Socket.IO connects directly to `http://localhost:3005`:

```js
const socket = io('http://localhost:3005', {
  auth: { token: accessToken },
  transports: ['websocket'],
});
```

Messages require a unique `clientMessageId`. The server persists a message before broadcasting `message:new` and acknowledges retries idempotently. Clients should sort by `sequence` and use `/sync` when realtime events arrive out of order or a connection reconnects.

## Tests

Use the existing local MongoDB and Redis services with isolated test database/key-prefix settings. Do not use production credentials or clean development data.

From the repository root:

```powershell
Push-Location .\chat-service; npm ci; npm test -- --run; Pop-Location
Push-Location .\chat-service; npm run test:integration -- --run; Pop-Location
```
