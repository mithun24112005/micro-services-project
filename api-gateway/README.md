# API Gateway

The API gateway is the public HTTP entry point for the microservices. It listens on port `3000` by default, applies security headers, CORS and a Redis-backed rate limit, validates access tokens for protected routes, and forwards requests to the identity, post, media, search, or chat service.

## Responsibilities

- Provide one client-facing host for all backend services.
- Forward identity routes to the identity service.
- Validate Bearer access tokens before forwarding post, media, search, and chat REST requests.
- Forward the token's `id` claim as `X-User-Id` to the post, media, and search services.
- Apply a shared request limit of 150 requests per IP per 15 minutes using Redis.
- Log incoming requests and upstream response status.

Socket.IO does not pass through the gateway. Browser clients connect directly to Chat Service on port `3005`; the gateway only proxies Chat Service's REST API.

The gateway does not own application records. MongoDB writes occur in the respective services.

## Routes

| Method | Public path | Upstream path | Auth |
|---|---|---|---|
| `GET` | `/` | Gateway response | No |
| `POST` | `/v1/auth/register` | Identity `/api/auth/register` | No |
| `POST` | `/v1/auth/login` | Identity `/api/auth/login` | No |
| `POST` | `/v1/auth/refresh-token` | Identity `/api/auth/refresh-token` | No |
| `POST` | `/v1/auth/logout` | Identity `/api/auth/logout` | No |
| `POST` | `/v1/posts/create-post` | Post `/api/posts/create-post` | Bearer token |
| `GET` | `/v1/posts/get-all-posts` | Post `/api/posts/get-all-posts` | Bearer token |
| `GET` | `/v1/posts/get-post/:postId` | Post `/api/posts/get-post/:postId` | Bearer token |
| `DELETE` | `/v1/posts/delete-post/:postId` | Post `/api/posts/delete-post/:postId` | Bearer token |
| `POST` | `/v1/media/upload` | Media `/api/media/upload` | Bearer token |
| `GET` | `/v1/media/get-all` | Media `/api/media/get-all` | Bearer token |
| `GET` | `/v1/search/search?query=...` | Search `/search/search?query=...` | Bearer token |
| `POST` | `/v1/chat/conversations` | Chat `/api/chat/conversations` | Bearer token |
| `GET` | `/v1/chat/conversations` | Chat `/api/chat/conversations` | Bearer token |
| `GET` | `/v1/chat/conversations/:conversationId` | Chat `/api/chat/conversations/:conversationId` | Bearer token |
| `GET` | `/v1/chat/conversations/:conversationId/messages` | Chat `/api/chat/conversations/:conversationId/messages` | Bearer token |
| `POST` | `/v1/chat/sync` | Chat `/api/chat/sync` | Bearer token |
| `GET` | `/v1/chat/users` | Chat `/api/chat/users` | Bearer token |
| `GET` | `/v1/chat/users/search?username=...` | Chat `/api/chat/users/search?username=...` | Bearer token |
| `GET` | `/v1/chat/users/:userId/presence` | Chat `/api/chat/users/:userId/presence` | Bearer token |

The media proxy preserves the multipart body and boundary. Do not add JSON body parsing or overwrite its multipart `Content-Type` in the media proxy configuration.

## Configuration

Create `.env` from `.env.example` in this directory.

| Variable | Purpose | Local default |
|---|---|---|
| `PORT` | Gateway listener | `3000` |
| `NODE_ENV` | Runtime environment | `development` |
| `REDIS_URL` | Rate-limit store | `redis://localhost:6379` |
| `JWT_SECRET` | Verify identity-service access tokens | Set the same secret used by identity-service |
| `IDENTITY_SERVICE_URL` | Identity upstream | `http://localhost:3001` |
| `POST_SERVICE_URL` | Post upstream | `http://localhost:3002` |
| `MEDIA_SERVICE_URL` | Media upstream | `http://localhost:3003` |
| `SEARCH_SERVICE_URL` | Search upstream | `http://localhost:3004` |
| `CHAT_SERVICE_URL` | Chat REST upstream | `http://localhost:3005` |

## Run locally

```powershell
npm ci
Copy-Item .env.example .env
# Edit .env and set the shared JWT_SECRET.
npm run dev
```

Start Redis and the upstream services, including Chat Service when using messaging, before starting the gateway. Use `npm start` for a non-nodemon run.

## Authentication notes

The gateway expects `Authorization: Bearer <access-token>`. It verifies the JWT using `JWT_SECRET`; refresh tokens are not accepted as access tokens. After verification, the gateway forwards the JWT `id` claim as `X-User-Id`.

Direct service ports are intended for local development. Do not expose services that trust `X-User-Id` to public networks without a trusted network boundary or service-to-service authentication.

## Rate limit and diagnostics

Requests are limited to 150 per IP during a 15-minute window. Redis must be available for the configured rate-limit store. A proxy error usually means the upstream is stopped, listening on another port, or configured with a bad URL. Chat REST proxy failures should be checked against `CHAT_SERVICE_URL`; realtime socket failures should be checked against Chat Service's `SOCKET_IO_ALLOWED_ORIGINS` setting instead.

The gateway root response is a simple process check:

```http
GET http://localhost:3000/
```

The gateway currently has no dedicated health-check route for its upstream dependencies.
