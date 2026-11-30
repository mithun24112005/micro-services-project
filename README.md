# Social Media Microservices

A Node.js and Express backend split into six small services: an API gateway, identity, posts, media, search, and chat. Each service owns its routes and data operations. The services use MongoDB for persistent records, Redis for rate limiting and caching, and RabbitMQ to share post lifecycle events.

This repository is intended for local development and learning. It includes a Docker Compose setup for local infrastructure and service containers, plus targeted automated tests for the identity and chat services. It is not a production deployment configuration and does not yet provide a root-level CI pipeline.

## Contents

- [Project overview](#project-overview)
- [Architecture and data flow](#architecture-and-data-flow)
- [Services](#services)
- [Requirements](#requirements)
- [Local setup](#local-setup)
- [Frontend](#frontend)
- [Run the services](#run-the-services)
- [Testing and verification](#testing-and-verification)
- [API reference](#api-reference)
- [Postman quick start](#postman-quick-start)
- [Data and event behavior](#data-and-event-behavior)
- [Configuration reference](#configuration-reference)
- [Security and GitHub preparation](#security-and-github-preparation)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)

## Project overview

The application currently supports:

- Account registration, login, short-lived JWT access tokens, refresh tokens, and logout.
- Creating, listing, retrieving, and deleting posts.
- Uploading files to Cloudinary and storing their metadata in MongoDB.
- Full-text search over post content.
- One-to-one text chat with Socket.IO realtime delivery, cursor history, offline synchronization, and Redis-backed presence.
- RabbitMQ events that keep search records and media cleanup in sync with post creation and deletion.
- Redis-backed rate limiting and caching in the gateway and services that use Redis.

The repository is not configured as an npm workspace. Install dependencies and run scripts from each service directory.

## Architecture and data flow

```mermaid
flowchart LR
    Client[Postman or client] --> Gateway[API Gateway :3000]
    Gateway --> Identity[Identity Service :3001]
    Gateway --> Posts[Post Service :3002]
    Gateway --> Media[Media Service :3003]
    Gateway --> Search[Search Service :3004]

    Identity --> IdentityDB[(MongoDB)]
    Posts --> PostDB[(MongoDB)]
    Media --> MediaDB[(MongoDB)]
    Media --> Cloudinary[Cloudinary]
    Search --> SearchDB[(MongoDB)]
    Client --> Chat[Chat Service :3005]
    Chat --> ChatDB[(MongoDB)]
    Chat --> Redis
    Chat --> Identity

    Gateway --> Redis[(Redis)]
    Identity --> Redis
    Posts --> Redis
    Search --> Redis

    Posts -- post.created / post.deleted --> RabbitMQ[(RabbitMQ)]
    RabbitMQ --> Search
    RabbitMQ --> Media
```

### Request flow

1. Clients call the API gateway on port `3000`.
2. The gateway forwards identity requests without requiring a JWT. It checks the Bearer access token for post, media, and search requests.
3. The gateway proxies chat REST requests to Chat Service, while Socket.IO connects directly to Chat Service on port `3005`.
4. Chat Service validates the JWT itself and does not trust the gateway's `X-User-Id` header.
5. Each service validates the headers it receives and performs its own data operations.

### Event flow

- Post creation publishes `post.created`; the search service upserts a search document and clears its cached results.
- Post deletion publishes `post.deleted`; the search service removes the search document and clears cached results. The media service attempts to delete associated Cloudinary assets and media records using the post's `mediaIds`.
- The post service waits for a RabbitMQ publisher confirmation before completing its create/delete request. RabbitMQ consumers use durable queues and acknowledge messages after their handlers complete.

Post events are asynchronous relative to the read APIs. A newly created post can take a short time to appear in search results.

## Services

| Service | Default port | Responsibility | Details |
|---|---:|---|---|
| API gateway | 3000 | Public entry point, JWT validation, request forwarding, and shared rate limiting | [api-gateway/README.md](./api-gateway/README.md) |
| Identity service | 3001 | Registration, password verification, access tokens, refresh tokens, and logout | [identity-service/README.md](./identity-service/README.md) |
| Post service | 3002 | Post CRUD, Redis post-list cache, and post lifecycle events | [post-service/README.md](./post-service/README.md) |
| Media service | 3003 | Multipart upload to Cloudinary, media metadata, and post-deletion cleanup | [media-service/README.md](./media-service/README.md) |
| Search service | 3004 | Full-text post search, RabbitMQ indexing, and Redis search-result cache | [search-service/README.md](./search-service/README.md) |
| Chat service | 3005 | One-to-one text messaging, MongoDB history, Socket.IO delivery, cursor sync, and Redis presence | [chat-service/README.md](./chat-service/README.md) |

Each service README lists its configuration, endpoints, and local run instructions.

## Requirements

Install or run the following locally:

- Node.js and npm. The packages use ES modules and current Express/Mongoose releases; use a Node.js release supported by the installed dependencies.
- MongoDB.
- Redis.
- RabbitMQ.
- A Cloudinary account for media uploads.
- Postman or another HTTP client for manual API checks.

MongoDB, Redis, and RabbitMQ must be reachable at the URLs configured for the services. Cloudinary credentials are needed only by the media service.

## Local setup

### 1. Configure environment variables

Each service has an `.env.example` containing variable names and safe local-development placeholders. Create a private `.env` beside each service's `package.json`:

```powershell
Copy-Item .env.example .env
```

Run this command from each service directory. Edit the new `.env` with the correct local URLs and credentials. Do not commit `.env` files. Set the same `JWT_SECRET` in the identity service and API gateway.

Create a strong local JWT secret, for example:

```powershell
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Use separate, unique secrets and managed credentials for deployed environments; do not reuse development values.

### 2. Install dependencies

From the repository root, install each service independently:

```powershell
Push-Location .\api-gateway; npm ci; Pop-Location
Push-Location .\identity-service; npm ci; Pop-Location
Push-Location .\post-service; npm ci; Pop-Location
Push-Location .\media-service; npm ci; Pop-Location
Push-Location .\search-service; npm ci; Pop-Location
Push-Location .\chat-service; npm ci; Pop-Location
```

You can also open a terminal in a service directory and run `npm ci` there.

### 3. Start infrastructure

For native local development, start MongoDB (or use an Atlas connection URI), Redis, and RabbitMQ before starting the services. The default local URLs in the service example files are:

- MongoDB: `mongodb://localhost:27017/<service-database>`
- Redis: `redis://localhost:6379`
- RabbitMQ: `amqp://localhost:5672`

Adjust the URLs if your local installations use different hosts, ports, users, or passwords.

## Run with Docker Compose

Docker Desktop (or Docker Engine with Compose) is required. Compose builds each service image, creates Redis and RabbitMQ, and uses service names as internal DNS names. MongoDB is external to Compose. By default, containers connect to MongoDB running on the Windows host through `host.docker.internal`, using a separate database per service.

1. If using a local MongoDB installation, start it on the host at port `27017`; no root `.env` file is needed for MongoDB.
2. To use MongoDB Atlas instead, copy the root `.env.example` to `.env`, uncomment `MONGODB_URI`, and set it to your Atlas connection URI. URL-encode any special characters in the database password. All services will use the database named in that URI.
3. Create each service's `.env` from its `.env.example` as described above. These files supply the gateway/identity JWT secret and Cloudinary credentials.
4. Make sure `JWT_SECRET` is identical in `api-gateway/.env` and `identity-service/.env`.
5. From the repository root, build and start the stack:

   ```powershell
   docker-compose up --build
   ```

6. Open the API at `http://localhost:3000`. RabbitMQ management UI is at `http://localhost:15672` using the credentials configured in the root `.env` or the local defaults in Compose.
7. Stop the stack with `Ctrl+C`, or run `docker-compose down`. MongoDB data is managed by the host or Atlas and is not removed when containers stop.

The `docker-compose.yml` overrides MongoDB URLs from service `.env` files with per-service host defaults, or the optional root `MONGODB_URI` when set. It also overrides Redis/RabbitMQ URLs with container DNS names. Treat root and service `.env` files as secrets; never commit them.

The service ports are also published to the host for direct local testing: identity `3001`, post `3002`, media `3003`, search `3004`, and chat `3005`.

## Frontend

The React/Vite client lives in `frontend/` and uses the API gateway for REST requests. Socket.IO connects directly to the chat service.

### Frontend setup

```powershell
Set-Location .\frontend
npm ci
Copy-Item .env.example .env
```

Set these frontend variables in `frontend/.env` when the local ports differ:

```env
VITE_API_BASE_URL=http://localhost:3000/v1
VITE_CHAT_SOCKET_URL=http://localhost:3005
```

Run the development client:

```powershell
npm run dev
```

Create a production bundle:

```powershell
npm run build
```

The frontend currently supports authentication, paginated posts, Cloudinary media upload, full-text search, one-to-one chat with history and reconnect sync, light/dark/system appearance, and explicit backend limitation states. It does not invent likes, comments, follows, stories, profile editing, group chat, read receipts, or typing indicators. For local WebSocket access, set `SOCKET_IO_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000` in the chat service environment, or use the values in `chat-service/.env.example`.

Frontend implementation notes:

- [Redesign audit](./docs/frontend-redesign-audit.md)
- [Design system](./docs/design-system.md)
- [Architecture](./docs/frontend-architecture.md)
- [Backend integration](./docs/frontend-backend-integration.md)
- [UI quality checklist](./docs/ui-quality-checklist.md)

## Run the services

Open one terminal per service. In each service directory run:

```powershell
npm run dev
```

For example:

```powershell
Set-Location .\identity-service
npm run dev
```

Start the services in this order:

1. Identity, post, media, search, and chat services after their infrastructure is available.
2. API gateway after Redis and the target services are available.

Use `npm start` instead of `npm run dev` to run a service without nodemon. Logs are written to the service's `logs/` directory when the logger is run from that service folder. Log files and local environment files are ignored by Git.

The gateway exposes `GET http://localhost:3000/`. Search Service exposes `GET http://localhost:3004/health`. Chat Service exposes `GET http://localhost:3005/health` and `GET http://localhost:3005/ready`; `/ready` checks MongoDB and Redis. Identity, Post, and Media do not currently define dedicated health endpoints.

## Testing and verification

Dependencies are installed independently in each service directory. The following commands cover the currently configured automated checks:

```powershell
Push-Location .\chat-service
npm ci
npm test -- --run
Pop-Location

Push-Location .\identity-service
npm ci
npm test -- --run
Pop-Location

Push-Location .\frontend
npm ci
npm run build
Pop-Location
```

Chat and identity integration tests are infrastructure-gated: MongoDB/Redis-backed cases skip when their configured endpoints are unavailable. The gateway, post, media, and search services currently do not have dedicated test files; their package `test` scripts remain explicit placeholders rather than reporting false coverage. Run `node --check` against service JavaScript files and validate the Docker Compose stack before deployment.

## API reference

Gateway URLs are shown below. Unless noted otherwise, protected routes require:

```http
Authorization: Bearer <access-token>
```

Requests that accept JSON should use `Content-Type: application/json`.

### Identity

| Method | Gateway path | Purpose |
|---|---|---|
| `POST` | `/v1/auth/register` | Register an account; returns access and refresh tokens. |
| `POST` | `/v1/auth/login` | Log in with email/password; returns tokens and the user ID. |
| `POST` | `/v1/auth/refresh-token` | Exchange a refresh token for a new token pair. |
| `POST` | `/v1/auth/logout` | Revoke the supplied refresh token. |

Identity routes are public; do not send a Bearer token to register or log in.

### Posts

All post endpoints require a Bearer access token.

| Method | Gateway path | Purpose |
|---|---|---|
| `POST` | `/v1/posts/create-post` | Create a post with `content` and optional `mediaIds`. |
| `GET` | `/v1/posts/get-all-posts?page=1&limit=10` | Get a page of posts. |
| `GET` | `/v1/posts/get-post/:postId` | Get one post by ID. |
| `DELETE` | `/v1/posts/delete-post/:postId` | Delete a post owned by the authenticated user. |

Example create body:

```json
{
  "content": "A searchable post",
  "mediaIds": []
}
```

### Media

All media endpoints require a Bearer access token.

| Method | Gateway path | Purpose |
|---|---|---|
| `POST` | `/v1/media/upload` | Upload one file to Cloudinary using multipart field `file` (maximum 5 MB). |
| `GET` | `/v1/media/get-all` | List media records. |

In Postman, choose **Body → form-data**, add a key named `file`, change its type to **File**, and select a file. Let Postman set the multipart `Content-Type` and boundary.

### Search

| Method | Gateway path | Purpose |
|---|---|---|
| `GET` | `/v1/search/search?query=<terms>` | Search indexed post content. |

Search requires a Bearer access token through the gateway. A direct search-service request instead requires an `X-User-Id` header.

### Chat

Chat REST endpoints require a Bearer access token through the gateway. Socket.IO connects directly to `http://localhost:3005` with the token in the handshake and uses WebSocket-only transport.

| Method | Gateway path | Purpose |
|---|---|---|
| `POST` | `/v1/chat/conversations` | Create or retrieve a one-to-one conversation with another user. |
| `GET` | `/v1/chat/conversations` | List the authenticated user's conversations. |
| `GET` | `/v1/chat/conversations/:conversationId` | Retrieve one conversation. |
| `GET` | `/v1/chat/conversations/:conversationId/messages` | Retrieve cursor-paginated message history. |
| `POST` | `/v1/chat/sync` | Synchronize messages newer than per-conversation cursors. |
| `GET` | `/v1/chat/users` | List up to 100 public users, excluding the authenticated user. |
| `GET` | `/v1/chat/users/search?username=<query>` | Search public usernames. |
| `GET` | `/v1/chat/users/:userId/presence` | Read presence for the other participant in a shared conversation. |

Socket.IO application events are `conversation:subscribe`, `conversation:unsubscribe`, `message:send`, `message:new`, `presence:update`, and `error`. Messages are persisted before they are broadcast.

## Postman quick start

1. Register with `POST http://localhost:3000/v1/auth/register` using JSON such as:

   ```json
   {
     "username": "sampleuser",
     "email": "sample@example.com",
     "password": "replace-with-a-local-password"
   }
   ```

2. Copy the `accessToken` from the response. In Postman, use **Authorization → Bearer Token** for protected requests.
3. Create a post at `POST http://localhost:3000/v1/posts/create-post` with a JSON body containing `content`.
4. Wait for RabbitMQ event processing, then call `GET http://localhost:3000/v1/search/search?query=sample` using the same token.
5. To upload, send `POST http://localhost:3000/v1/media/upload` with a form-data file field named `file`.

Do not use the example password for a real account or environment.

## Data and event behavior

- **Identity MongoDB:** users and refresh tokens. User passwords are hashed with Argon2. Access tokens expire after 10 minutes; refresh tokens expire after 7 days.
- **Post MongoDB:** post content, owner ID, media IDs, and timestamps.
- **Media MongoDB:** Cloudinary public ID/resource type, URL, original filename, MIME type, user ID, and timestamps.
- **Search MongoDB:** post ID, owner ID, content, and timestamps, with a text index on content.
- **Redis:** API gateway and identity rate-limit state, post and search caches, chat presence, chat message rate limiting, and Socket.IO adapter distribution.
- **RabbitMQ:** the durable `facebook_events` direct exchange carries `post.created` and `post.deleted`.
- **Search cache:** normalized queries are cached for 180 seconds and invalidated when post-created or post-deleted events are processed.
- **Post cache:** post lists and individual posts are cached for up to 300 seconds; create/delete operations invalidate post-list keys and delete removes the individual post key.
- **Media cleanup:** the media service deletes a Cloudinary asset before deleting its MongoDB record. If cleanup fails, the event is requeued by the consumer.

For post creation to index and clean up correctly, `mediaIds` must contain media-service MongoDB record IDs, not Cloudinary public IDs or URLs.

## Configuration reference

Each service has a matching `.env.example`; this table summarizes the common variables:

| Variable | Used by | Description |
|---|---|---|
| `PORT` | All services | HTTP listener port. Defaults are 3000–3005 as listed above. |
| `NODE_ENV` | All services | Environment label, commonly `development` locally. |
| `MONGO_URI` | Identity, post, media, search, chat | MongoDB connection string. Under Compose, defaults to host MongoDB with a separate database per service; optional root `MONGODB_URI` overrides all five. |
| `REDIS_URL` | Gateway, identity, post, search, chat | Redis connection string. |
| `REDIS_KEY_PREFIX` | Chat | Redis key namespace, normally `chat:`. |
| `RABBITMQ_URL` | Post, media, search | RabbitMQ AMQP connection string. |
| `JWT_SECRET` | Gateway, identity, and chat | Shared secret for signing and validating access tokens. |
| `IDENTITY_SERVICE_URL` | Gateway | Identity upstream, normally `http://localhost:3001`. |
| `POST_SERVICE_URL` | Gateway | Post upstream, normally `http://localhost:3002`. |
| `MEDIA_SERVICE_URL` | Gateway | Media upstream, normally `http://localhost:3003`. |
| `SEARCH_SERVICE_URL` | Gateway | Search upstream, normally `http://localhost:3004`. |
| `CHAT_SERVICE_URL` | Gateway | Chat upstream for REST, normally `http://localhost:3005`. |
| `INTERNAL_SERVICE_TOKEN` | Compose, identity, chat | One root token injected into Identity and Chat for private user lookup calls. |
| `SOCKET_IO_ALLOWED_ORIGINS` | Chat | Comma-separated allowed browser origins for Socket.IO. |
| `MESSAGE_MAX_LENGTH` | Chat | Maximum text message length; v1 uses 4000. |
| `MESSAGE_RATE_LIMIT_POINTS` | Chat | Per-user message rate-limit points. |
| `MESSAGE_RATE_LIMIT_DURATION_SECONDS` | Chat | Per-user message rate-limit window. |
| `PRESENCE_TTL_SECONDS` | Chat | Redis connection-entry TTL. |
| `PRESENCE_HEARTBEAT_SECONDS` | Chat | Server heartbeat interval for active sockets. |
| `PRESENCE_CLEANUP_INTERVAL_SECONDS` | Chat | Bounded stale-presence cleanup interval. |
| `CLOUDINARY_CLOUD_NAME` | Media | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | Media | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Media | Cloudinary API secret. Keep private. |

## Security and GitHub preparation

- `.env`, `.env.*` (except `.env.example`), `node_modules/`, logs, build output, and coverage output are excluded by the root `.gitignore`.
- The real local `.env` files are not tracked. Before pushing, inspect `git status --short` and confirm no credentials, private keys, or generated logs appear.
- Use only placeholders in `.env.example`. Never paste live credentials into README files, source code, issue descriptions, or commits.
- Rotate a credential immediately if it has been published. Removing a secret from the latest commit does not erase it from Git history.
- The gateway authenticates protected requests with JWTs. Internal service headers such as `X-User-Id` are trusted by the service; do not expose internal service ports directly to untrusted networks.
- Configure TLS, production secrets, restricted CORS, network controls, monitoring, and backups before any public deployment.

## Troubleshooting

| Symptom | Checks |
|---|---|
| A service cannot connect to MongoDB | For native runs, confirm MongoDB is running and `MONGO_URI` is correct. Under Compose, check host MongoDB is listening on port `27017` or verify the optional root `.env` `MONGODB_URI`, Atlas network access, and database-user permissions. |
| Redis connection refused | Start Redis and confirm the service's `REDIS_URL`. Gateway and search startup require Redis to be reachable. |
| RabbitMQ connection or event errors | Start RabbitMQ, check `RABBITMQ_URL`, and confirm post/media/search services are running. |
| Gateway returns a proxy error | Confirm the target service is listening on its configured URL and port; compare the relevant `*_SERVICE_URL` with the service's `PORT`. |
| Protected request returns 401 | Log in again, use the access token (not the refresh token), and send `Authorization: Bearer <access-token>`. |
| Media upload says no file was uploaded | Use `multipart/form-data` with a file field named exactly `file`; keep the file at or below 5 MB. |
| Search returns no matches | Ensure the post was created successfully, wait for the `post.created` event, and search for a word in its content. |
| Search or media deletion appears delayed | Check the relevant service logs and RabbitMQ consumer status; event processing is asynchronous. |
| Chat REST requests fail through the gateway | Check `CHAT_SERVICE_URL`, confirm Chat Service is listening on port `3005`, and call its `/health` and `/ready` endpoints directly. |
| Chat socket stays offline | Confirm `VITE_CHAT_SOCKET_URL` points to Chat Service and that the browser origin is listed in `SOCKET_IO_ALLOWED_ORIGINS`. |

## Known limitations

- Targeted automated coverage exists for identity and chat; the gateway, post, media, and search services still need dedicated behavioral tests.
- The gateway and service rate limits are local configuration and need production review.
- Search results are not currently filtered by the requesting user.
- Media listing currently returns all media records rather than filtering by user.
- Some services do not expose a health endpoint.
- There is no root-level npm workspace or one-command process supervisor.
