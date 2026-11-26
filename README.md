# Social Media Microservices

A Node.js and Express backend split into five small services: an API gateway, identity, posts, media, and search. Each service owns its routes and data operations. The services use MongoDB for persistent records, Redis for rate limiting and caching, and RabbitMQ to share post lifecycle events.

This repository is intended for local development and learning. It does not currently include a container orchestration file, automated test suite, or production deployment configuration.

## Contents

- [Project overview](#project-overview)
- [Architecture and data flow](#architecture-and-data-flow)
- [Services](#services)
- [Requirements](#requirements)
- [Local setup](#local-setup)
- [Run the services](#run-the-services)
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
3. For authenticated proxied requests, the gateway forwards the JWT's `id` claim as `X-User-Id`.
4. Each service validates the headers it receives and performs its own data operations.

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
```

You can also open a terminal in a service directory and run `npm ci` there.

### 3. Start infrastructure

Start MongoDB, Redis, and RabbitMQ before starting the services. The default local URLs in the example files are:

- MongoDB: `mongodb://localhost:27017/<service-database>`
- Redis: `redis://localhost:6379`
- RabbitMQ: `amqp://localhost:5672`

Adjust the URLs if your local installations use different hosts, ports, users, or passwords.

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

1. Identity, post, media, and search services after their infrastructure is available.
2. API gateway after Redis and the target services are available.

Use `npm start` instead of `npm run dev` to run a service without nodemon. Logs are written to the service's `logs/` directory when the logger is run from that service folder. Log files and local environment files are ignored by Git.

The search service exposes `GET http://localhost:3004/health`. The gateway exposes `GET http://localhost:3000/`. Other services do not currently define a health endpoint.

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
- **Redis:** API gateway rate-limit state, identity rate-limit state, post response caches, and search result caches.
- **RabbitMQ:** the durable `facebook_events` direct exchange carries `post.created` and `post.deleted`.
- **Search cache:** normalized queries are cached for 180 seconds and invalidated when post-created or post-deleted events are processed.
- **Post cache:** post lists and individual posts are cached for up to 300 seconds; create/delete operations invalidate post-list keys and delete removes the individual post key.
- **Media cleanup:** the media service deletes a Cloudinary asset before deleting its MongoDB record. If cleanup fails, the event is requeued by the consumer.

For post creation to index and clean up correctly, `mediaIds` must contain media-service MongoDB record IDs, not Cloudinary public IDs or URLs.

## Configuration reference

Each service has a matching `.env.example`; this table summarizes the common variables:

| Variable | Used by | Description |
|---|---|---|
| `PORT` | All services | HTTP listener port. Defaults are 3000–3004 as listed above. |
| `NODE_ENV` | All services | Environment label, commonly `development` locally. |
| `MONGO_URI` | Identity, post, media, search | MongoDB connection string. Use a distinct database name per service. |
| `REDIS_URL` | Gateway, identity, post, search | Redis connection string. |
| `RABBITMQ_URL` | Post, media, search | RabbitMQ AMQP connection string. |
| `JWT_SECRET` | Gateway and identity | Shared secret for signing and validating access tokens. |
| `IDENTITY_SERVICE_URL` | Gateway | Identity upstream, normally `http://localhost:3001`. |
| `POST_SERVICE_URL` | Gateway | Post upstream, normally `http://localhost:3002`. |
| `MEDIA_SERVICE_URL` | Gateway | Media upstream, normally `http://localhost:3003`. |
| `SEARCH_SERVICE_URL` | Gateway | Search upstream, normally `http://localhost:3004`. |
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
| A service cannot connect to MongoDB | Confirm MongoDB is running and `MONGO_URI` points to the correct database and credentials. |
| Redis connection refused | Start Redis and confirm the service's `REDIS_URL`. Gateway and search startup require Redis to be reachable. |
| RabbitMQ connection or event errors | Start RabbitMQ, check `RABBITMQ_URL`, and confirm post/media/search services are running. |
| Gateway returns a proxy error | Confirm the target service is listening on its configured URL and port; compare the relevant `*_SERVICE_URL` with the service's `PORT`. |
| Protected request returns 401 | Log in again, use the access token (not the refresh token), and send `Authorization: Bearer <access-token>`. |
| Media upload says no file was uploaded | Use `multipart/form-data` with a file field named exactly `file`; keep the file at or below 5 MB. |
| Search returns no matches | Ensure the post was created successfully, wait for the `post.created` event, and search for a word in its content. |
| Search or media deletion appears delayed | Check the relevant service logs and RabbitMQ consumer status; event processing is asynchronous. |

## Known limitations

- No Docker Compose or other infrastructure provisioning file is included.
- Package `test` scripts are placeholders; no automated project test suite is configured.
- The gateway and service rate limits are local configuration and need production review.
- Search results are not currently filtered by the requesting user.
- Media listing currently returns all media records rather than filtering by user.
- Some services do not expose a health endpoint.
- There is no root-level npm workspace or one-command process supervisor.
