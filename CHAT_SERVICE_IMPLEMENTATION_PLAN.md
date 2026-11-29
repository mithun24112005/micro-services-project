# Chat Service Implementation Plan — v1

## Status and scope

This is a plan-only artifact. It does not authorize implementation. Source code changes begin only after the user approves this plan.

The v1 product supports only:

- One-to-one conversations with exactly two distinct participants.
- Text messaging over Socket.IO.
- JWT authentication for REST and Socket.IO.
- MongoDB message persistence.
- Client-message idempotency and server-generated sequence numbers.
- Cursor-based history pagination and offline synchronization.
- Online/offline presence, durable last-seen timestamps, and multiple devices.
- Username search through the existing Identity Service.

There are no other conversation types, delivery subsystems, or message-side auxiliary records in v1. Attachments, message editing/deletion, replies, reactions, forwarding, link previews, message search, E2EE, typing indicators, read receipts, push/email delivery, Kafka, Elasticsearch, Kubernetes, and WebSocket proxying through the API Gateway are out of scope.

## Repository grounding

The repository currently contains an Express API Gateway, Identity, Post, Media, and Search services. The gateway maps `/v1/*` requests to service `/api/*` routes. The Identity Service currently mounts `identity-service/src/routes/identityService.js` at `/api/auth` from `identity-service/src/server.js`; it has no internal user-search router. Access tokens are signed with `JWT_SECRET`, contain an `id` claim, and expire after ten minutes.

The current Compose file publishes ports `3000` through `3004`, uses external/host MongoDB, and provides shared Redis and RabbitMQ. Chat will use MongoDB and Redis. RabbitMQ is not required for chat message delivery. Existing unrelated working-tree changes remain untouched.

## Target architecture

```text
Client
 ├─ REST → API Gateway :3000 → /v1/chat → Chat Service :3005
 └─ Socket.IO → Chat Service :3005
                           ├─ MongoDB: conversations, messages, user-presences
                           ├─ Redis: active presence, rate limiting, Socket.IO adapter
                           └─ Identity Service: authenticated search and batch lookup
```

REST calls pass through the gateway, while Chat Service independently validates the bearer JWT and derives the authenticated user ID from the JWT `id` claim. Chat Service does not trust `X-User-Id`. Socket.IO terminates directly at Chat Service and authenticates during the handshake.

The Socket.IO Redis adapter is included so multiple Chat Service instances can exchange room events later without changing the application contract. Redis remains a distribution mechanism, not the source of truth for messages.

## MongoDB collections and indexes

Chat Service contains exactly these three models and collections:

1. `Conversation`
2. `Message`
3. `UserPresence`

### `conversations`

Fields:

- `participants`: exactly two normalized user ID strings.
- `directKey`: canonical sorted participant IDs joined with a delimiter.
- `nextSequence`: server-side counter initialized to zero.
- `lastMessageAt`.
- `lastMessageSequence`.
- `createdAt`, `updatedAt`.

Conversation creation rejects a caller attempting to include their own ID and rejects any participant list other than two distinct IDs. Participant existence is confirmed through Identity Service before insertion.

Indexes:

- Partial unique index on `{ directKey: 1 }` with `partialFilterExpression: { directKey: { $type: 'string' } }`.
- `{ participants: 1, updatedAt: -1 }` for listing the caller's conversations.
- `{ lastMessageAt: -1 }` for stable conversation ordering.

The implementation must define indexes once in the Mongoose schema and must not add redundant duplicate declarations. `directKey` is created by converting IDs to strings, sorting lexicographically, and joining the two values in a canonical format. Concurrent creation of the same pair is handled by catching MongoDB duplicate-key error `E11000`, re-reading by `directKey`, and returning the existing conversation.

### `messages`

Fields:

- `conversationId`.
- `senderId`.
- `clientMessageId`.
- `sequence`.
- `body`, maximum 4,000 characters.
- `createdAt`.

Indexes:

- Unique `{ conversationId: 1, sequence: 1 }`.
- Unique `{ conversationId: 1, senderId: 1, clientMessageId: 1 }`.
- `{ conversationId: 1, sequence: -1 }` for history and synchronization.

### `userPresences`

Fields:

- `userId`, unique.
- `lastSeenAt`.
- `updatedAt`.

This collection stores durable last-seen state only. Active socket state and online status remain ephemeral in Redis.

## Direct conversation APIs

The gateway exposes `/v1/chat`; Chat Service exposes the corresponding `/api/chat` routes:

```text
GET    /health
GET    /ready

POST   /api/chat/conversations
GET    /api/chat/conversations
GET    /api/chat/conversations/:conversationId

GET    /api/chat/conversations/:conversationId/messages
POST   /api/chat/sync

GET    /api/chat/users/search
GET    /api/chat/users/:userId/presence
```

`POST /api/chat/conversations` accepts exactly one other participant ID. It is idempotent by canonical `directKey` under concurrent requests.

Conversation reads, message history, synchronization, and presence reads verify that the caller shares the relevant conversation. A caller cannot read or send in a conversation containing any other participant pair.

Message history uses an opaque cursor and an explicit `older` or `newer` direction. Synchronization accepts a bounded list of conversation IDs and last-known cursors and returns persisted messages sorted by `sequence`.

The health paths are intentionally root-level so the Docker verification commands match the service contract exactly:

```text
http://localhost:3005/health
http://localhost:3005/ready
```

## Message reliability and ordering

Message creation is implemented in one service function used by Socket.IO handlers and tests:

1. Validate the authenticated sender and event payload.
2. Load the conversation and verify the sender is one of its two participants on every send.
3. Look up `(conversationId, senderId, clientMessageId)` before allocating a sequence. If it exists, run the same conditional metadata-reconciliation helper used for new messages, then return that message without allocating anything.
4. Atomically increment `Conversation.nextSequence` for a new candidate message.
5. Persist the message with the allocated sequence.
6. Catch duplicate-key errors. A concurrent retry can race after the initial idempotency lookup; the losing request re-reads the canonical message by the idempotency tuple and returns it rather than creating another message or failing the client.
7. Reconcile `lastMessageAt` and `lastMessageSequence` with one conditional atomic update. The filter permits an update when the stored sequence is absent, lower than the candidate, or equal while `lastMessageAt` is missing/different. It rejects lower-sequence candidates when a higher sequence is already recorded, so metadata cannot move backwards.
8. If message persistence succeeds but metadata reconciliation fails, do not broadcast or acknowledge success. Return a retryable error; a later request with the same `clientMessageId` finds the existing message and retries reconciliation without allocating another sequence.
9. Broadcast `message:new` directly through Socket.IO only after successful message persistence and metadata reconciliation.
10. Acknowledge the sender after persistence and reconciliation. If an acknowledgement or broadcast is lost, a retry finds the existing message, does not allocate a sequence, re-runs reconciliation, and may re-broadcast the persisted message.

The database sequence is the canonical order for a conversation. Network delivery order is not guaranteed; clients must deduplicate by message ID/client ID, sort by sequence, tolerate out-of-order realtime events, and use synchronization to fill gaps.

The existing local MongoDB setup is not configured as a replica set, so v1 uses atomic updates instead of multi-document transactions. Persisted sequence numbers are strictly increasing but may contain gaps after failed candidate writes. Gapless ordering is not claimed.

## Presence persistence and recovery

Redis stores active socket connections in a sorted set per user:

```text
presence:user:{userId}:connections
presence:known-users
```

Each socket ID is a sorted-set entry whose score is its expiry timestamp. Heartbeats refresh the score. Every connection registration, heartbeat, removal, expiry cleanup, and offline transition runs through an atomic per-user Redis Lua operation. The operation prunes expired entries with `ZREMRANGEBYSCORE key -inf now` before calculating online state.

An incremental `SSCAN` over `presence:known-users` runs on a bounded interval. For each sampled user, the service invokes the same atomic per-user cleanup operation. When no active socket remains, the operation records a pending offline timestamp and returns it for durable persistence. The service upserts `UserPresence.lastSeenAt` and then atomically acknowledges the pending timestamp in Redis. Pending timestamps remain retryable if MongoDB is temporarily unavailable. This handles process crashes and missing disconnect callbacks without an unbounded Redis scan. Users are added to `presence:known-users` on connection and may be removed only after durable offline state is written; a new connection adds them again.

The per-user Redis state includes the connection sorted set, an online/offline flag, and a pending last-seen timestamp. Register, remove, and cleanup operations are serialized by Redis's script execution. If one device disconnects while another connects, whichever script runs second sees the first operation's current sorted set; the user is marked offline only when the post-operation set is empty. A later registration changes the state back to online without deleting the durable MongoDB timestamp.

Connection behavior:

- Add the socket ID with `now + PRESENCE_TTL_SECONDS`.
- Join `user:{userId}` only after JWT authentication.
- Refresh the socket score every `PRESENCE_HEARTBEAT_SECONDS`.
- Remove the socket ID on normal disconnect.
- Recalculate through the atomic per-user operation after removal or expiry.
- Persist `lastSeenAt` only for the returned offline transition or a still-pending timestamp.

One device disconnecting does not mark the user offline while another device has a non-expired entry. After an unexpected restart, Redis expiry plus the bounded cleanup pass transitions stale users offline and persists their last-seen time. If Redis loses its data, the durable `UserPresence.lastSeenAt` value is retained; the service rebuilds `presence:known-users` from that collection in bounded pages, treats online state as unavailable until sockets re-register, and never writes a new last-seen value solely because Redis keys disappeared. Every active socket re-registers on its next heartbeat, while users with no re-registration after the presence grace period are atomically transitioned offline and persisted. Presence visibility requires the requester and subject to be the two participants in the same conversation.

## Identity Service integration

Add a private internal router and explicitly mount it from `identity-service/src/server.js`, because the current server mounts only the public `/api/auth` router:

```text
GET  /api/internal/users/search?username=<query>
POST /api/internal/users/lookup
```

Both endpoints require `X-Internal-Service-Token` and reject missing or invalid credentials without returning user data. The token comparison should use constant-time comparison where practical.

Search returns only bounded `{ id, username }` records. Lookup accepts a bounded body such as `{ "userIds": ["..."] }` and returns only existing `{ id, username }` records. Chat uses these endpoints for username search, participant validation, and conversation participant details. No user records are copied into Chat Service.

The internal router is not mounted through the API Gateway and is not a public client API. Compose and deployment networking must keep internal service endpoints private.

## JWT expiration and account state

REST requests verify the JWT on every request. Socket.IO handshake verification records the token `exp` value on `socket.data` and schedules a disconnect when the access token expires. The disconnect returns an authentication error through the `error` event and requires the client to reconnect with a fresh token.

Socket.IO reconnection must supply a fresh token; an expired token is never silently reused.

The current Identity Service deletes refresh tokens on logout but does not provide access-token revocation or an account-deactivation status API. V1 therefore enforces the ten-minute JWT expiry and all conversation authorization checks, but does not claim immediate revocation of already-issued access tokens. Immediate deactivation enforcement would require a later revocation/status mechanism and is not inferred from the current token behavior.

## Socket.IO contract

Handshake requirements:

- Accept a token in `socket.handshake.auth.token` or an authorization bearer header.
- Validate the JWT signature, expiry, and `id` claim.
- Enforce `SOCKET_IO_ALLOWED_ORIGINS`.
- Use WebSocket-only transport for v1 (`transports: ['websocket']`) and do not enable polling fallback.
- Join `user:{userId}` only after authentication.

The only application events are:

```text
conversation:subscribe
conversation:unsubscribe
message:send
message:new
presence:update
error
```

Every event payload is validated. `conversation:subscribe` verifies that the caller is one of the two participants before joining `conversation:{conversationId}`. `conversation:unsubscribe` only removes the caller's own socket. `message:send` requires a valid conversation ID, non-empty text of at most 4,000 characters, and a bounded `clientMessageId`.

Per-user message rate limiting uses Redis and runs before sequence allocation. Rate-limit rejection therefore cannot consume a sequence number.

WebSocket-only transport avoids polling fallback traffic and avoids the sticky-session requirements that arise when Socket.IO begins with HTTP long polling. The trade-off is that clients on networks that block WebSockets cannot connect. Adding polling later would require an explicit transport change plus load-balancer sticky sessions and deployment verification; it is not silently enabled in v1.

## Security and validation requirements

- Configurable Socket.IO allowed origins; no unrestricted production wildcard.
- JWT validation inside Chat Service for REST and sockets.
- Internal service token for both Identity endpoints.
- Participant authorization on every send, history retrieval, synchronization request, and room subscription.
- Maximum message length of 4,000 characters.
- Per-user Redis message rate limiting.
- Presence visible only to the other participant in the same conversation.
- No JWTs, passwords, message bodies, or sensitive user data in logs.
- Request IDs on REST and socket logs.
- Security-relevant authentication and access-denial events logged without secrets or message text.

## Files to add or modify

### New `chat-service` files

```text
chat-service/
  Dockerfile
  .dockerignore
  package.json
  package-lock.json
  .env.example
  README.md
  src/
    server.js
    config/db.js
    config/redis.js
    models/Conversation.js
    models/Message.js
    models/UserPresence.js
    routes/chatRoutes.js
    controllers/conversationController.js
    controllers/messageController.js
    controllers/userController.js
    services/conversationService.js
    services/messageService.js
    services/presenceService.js
    services/identityClient.js
    socket/socketServer.js
    socket/socketAuth.js
    middleware/authMiddleware.js
    middleware/errorHandler.js
    middleware/requestId.js
    utils/logger.js
    utils/cursors.js
  tests/auth.integration.test.js
  tests/conversations.integration.test.js
  tests/messages.integration.test.js
  tests/presence.integration.test.js
  tests/socket.integration.test.js
  tests/user-search.integration.test.js
```

### Existing files to modify

- `api-gateway/src/server.js`: add `CHAT_SERVICE_URL`, authenticated REST proxy for `/v1/chat`, request-ID forwarding, and startup logging. Do not proxy Socket.IO.
- `api-gateway/.env.example`: add `CHAT_SERVICE_URL`.
- `identity-service/src/server.js`: mount the internal user router at `/api/internal/users` after JSON middleware and before the error handler.
- `identity-service/src/routes/internalUserRoutes.js`: new token-protected search and lookup routes.
- `identity-service/src/controllers/internalUserController.js`: bounded privacy-safe search and lookup responses.
- `identity-service/src/middleware/internalServiceAuth.js`: internal token validation.
- `identity-service/tests/internalUser.integration.test.js`: internal token, search privacy, batch lookup, bounds, and missing-user integration coverage.
- `identity-service/package.json` and `identity-service/package-lock.json`: add the test script/dependencies required for the internal endpoint tests if not already available.
- `identity-service/.env.example`: document the internal service token.
- `docker-compose.yml`: add Chat Service on port `3005`, Redis and Identity dependencies, chat database configuration, JWT configuration, internal token, allowed origins, rate-limit settings, and presence timing settings.
- `.env.example`: define the single root `INTERNAL_SERVICE_TOKEN` and document allowed origins. Compose injects this value into both Chat Service and Identity Service; no separate per-service token variables are introduced.
- `README.md`: document the direct-conversation service, ports, REST paths, Socket.IO connection, environment variables, test commands, and local setup.

No Post, Media, Search, or RabbitMQ changes are planned.

## Environment variables and Compose requirements

Chat Service will require:

```text
PORT=3005
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/chat-service
REDIS_URL=redis://localhost:6379
JWT_SECRET=<same secret used by identity-service>
IDENTITY_SERVICE_URL=http://localhost:3001
INTERNAL_SERVICE_TOKEN=<single root value injected into chat and identity by Compose>
SOCKET_IO_ALLOWED_ORIGINS=http://localhost:3000
MESSAGE_MAX_LENGTH=4000
MESSAGE_RATE_LIMIT_POINTS=20
MESSAGE_RATE_LIMIT_DURATION_SECONDS=10
PRESENCE_TTL_SECONDS=60
PRESENCE_HEARTBEAT_SECONDS=20
PRESENCE_CLEANUP_INTERVAL_SECONDS=30
```

Compose will build `./chat-service`, publish `3005:3005`, set `MONGO_URI` to the chat database, set Redis to `redis://redis:6379`, set Identity to `http://identity-service:3001`, and inject the one root `.env` value `INTERNAL_SERVICE_TOKEN` into both Chat Service and Identity Service. Chat depends on healthy Redis and started Identity Service. MongoDB remains consistent with the repository's existing host/Atlas model.

The gateway will receive `CHAT_SERVICE_URL=http://chat-service:3005` in Compose. The gateway will proxy REST only. Clients connect Socket.IO directly to `http://localhost:3005` in local development.

## Phase ordering and dependencies

1. **Contract and configuration:** finalize direct-conversation request/response shapes, cursor format, error codes, root token injection, and Socket.IO origin/transport policy.
2. **Identity internal APIs:** add the internal router, token middleware, bounded search, batch lookup, and `identity-service/tests/internalUser.integration.test.js`.
3. **Chat foundation:** add package scripts, Dockerfile, configuration, logger, request IDs, JWT middleware, root health/readiness endpoints, and gateway/Compose contracts.
4. **Models and indexes:** add the three models, canonical direct-key generation, exact indexes, and startup index checks.
5. **Conversation lifecycle:** implement direct creation, self-conversation rejection, concurrent duplicate recovery, listing, participant detail lookup, and participant authorization.
6. **Messages and synchronization:** implement sequence allocation, duplicate-key recovery, idempotent retries, conditional metadata updates, cursor history, and offline sync.
7. **Socket.IO:** add handshake authentication, expiration disconnects, event validation, room authorization, persistence-before-broadcast, acknowledgements, retry rebroadcast, reconnection, and Redis adapter wiring.
8. **Presence:** add atomic per-user Redis scripts, sorted-set expiry cleanup, multiple-device handling, restart and Redis-data-loss recovery, durable `UserPresence`, and shared-conversation visibility checks.
9. **Tests and local client:** add the integration tests and a minimal Socket.IO test client/script.
10. **Verification:** run the exact service tests, Compose configuration/startup checks, health/readiness checks, gateway REST routing check, and available repository tests. Update README only after observed behavior matches the plan.

## Test plan and exact commands

The Chat Service will use Vitest, Supertest, and `socket.io-client`. Tests will use the repository's local MongoDB/Redis configuration or isolated test configuration documented in the service README; no production credentials are required.

From the repository root after dependencies are installed:

```powershell
Push-Location .\identity-service; npm ci; npm test -- --run; Pop-Location
Push-Location .\chat-service; npm ci; npm test -- --run; Pop-Location
Push-Location .\chat-service; npm run test:integration -- --run; Pop-Location
docker compose config
docker compose up --build -d redis identity-service chat-service api-gateway
Invoke-WebRequest http://localhost:3005/health
Invoke-WebRequest http://localhost:3005/ready
Invoke-WebRequest http://localhost:3000/
docker compose down
```

The suite must explicitly cover:

- Direct conversation creation.
- Self-conversation rejection.
- Concurrent duplicate conversation creation and unique-key recovery.
- Participant authorization for REST, history, synchronization, and room subscription.
- Concurrent message sends and sequence consistency.
- Duplicate message retries without another sequence allocation.
- MongoDB duplicate-key races for the idempotency tuple.
- Existing-message retries that reconcile stale `lastMessageAt` and `lastMessageSequence` without sequence allocation.
- Conditional conversation metadata updates that cannot move sequence or timestamp backward.
- Offline synchronization and cursor pagination.
- Multiple devices using one user identity.
- Redis presence expiry, stale sorted-set cleanup, and recovery after an unexpected restart or missing disconnect callback.
- Atomic connect/remove/expiry races across multiple devices, including disconnect-while-connect interleavings.
- Recovery behavior when Redis loses presence keys, including bounded rebuild and heartbeat re-registration.
- Durable `lastSeenAt` persistence.
- Privacy-safe username search and batch lookup.
- Internal Identity token authentication.
- `identity-service/tests/internalUser.integration.test.js` execution and privacy assertions.
- REST and Socket.IO JWT authentication.
- Expired JWTs on existing Socket.IO connections.
- Socket.IO reconnection with a fresh token.
- WebSocket-only transport behavior and rejection of implicit polling fallback.
- Allowed-origin and event-payload validation.
- Per-user message rate limiting.
- Health and readiness paths matching the Docker commands above.

The current repository package scripts are placeholders, so implementation must add the intended test scripts before these commands are claimed as passing. Actual command output, pass counts, and any unavailable dependency must be reported.

## Acceptance criteria

- Every conversation has exactly two distinct participants and a canonical unique direct key.
- Self-conversation attempts return a validation error.
- Concurrent creation of the same pair returns one persisted conversation to all callers.
- Only the two participants can read history, synchronize, send, or subscribe to the room.
- Messages are persisted before `message:new` broadcast and sender acknowledgement.
- Reusing a client message ID returns the original message without allocating another sequence.
- Concurrent duplicate-key races recover the canonical message safely.
- Conversation metadata cannot move backward under concurrent message writes.
- Database sequence order is canonical, while clients tolerate out-of-order realtime delivery and synchronize missing messages.
- Presence supports multiple devices, Redis expiry, stale-entry cleanup, unexpected restart recovery, and durable last-seen timestamps.
- Presence registration, removal, expiry cleanup, and offline transitions are atomic per user; Redis data loss does not erase durable last-seen state.
- Presence is visible only to the other participant in the same conversation.
- Expired Socket.IO JWTs are disconnected and require reauthentication.
- Username search and batch lookup are internal-token protected and never expose sensitive fields.
- Health/readiness, request IDs, security logs, per-user rate limiting, payload validation, and allowed origins are implemented.
- The exact test and Docker verification commands above pass with observed output.
- No extra runtime collection, delivery subsystem, search engine, orchestration platform, or unnecessary technology is introduced.

## Unresolved decisions requiring approval

1. **Test infrastructure:** implementation will use the existing local MongoDB and Redis services with test-specific database names and Redis key prefixes unless the user requests a separate test harness. No additional runtime service or collection is required.

## Plan verification

The revised artifact was checked for the requested direct-only scope, exactly three MongoDB models, the six allowed Socket.IO events, root health paths matching the Docker commands, complete environment/file/test sections, and removal of the previously rejected feature areas.

VERDICT: PASS
