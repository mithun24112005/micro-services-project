# Search Service

The search service maintains a searchable copy of post content and provides a full-text search endpoint. It consumes post lifecycle events from RabbitMQ, stores search documents in MongoDB, and caches search results in Redis for three minutes.

## Responsibilities

- Index post creation events using an idempotent upsert.
- Remove a search document when a post-deletion event arrives.
- Search indexed content using MongoDB's text index.
- Cache results by normalized query and invalidate search caches after post create/delete events.
- Require the gateway Bearer token, or `X-User-Id` for direct local service calls.

## API

Direct service base URL: `http://localhost:3004`  
Gateway base URL: `http://localhost:3000`

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Basic service process check |
| `GET` | `/search/search?query=<terms>` | Search post content |

Through the gateway, use `GET /v1/search/search?query=<terms>` with a Bearer access token. A direct service request must include `X-User-Id`.

Example:

```http
GET http://localhost:3000/v1/search/search?query=community
Authorization: Bearer <access-token>
```

Search returns up to 10 matching documents ordered by MongoDB text score. Results are not currently restricted to the requesting user.

## Indexing and cache behavior

- The service consumes `post.created` and `post.deleted` from RabbitMQ's `facebook_events` direct exchange.
- A created event upserts by `postId`, making repeated deliveries safe.
- A deleted event removes the search document matching `postId`.
- Both handlers clear keys matching `search:results:*` after updating MongoDB.
- Search result keys use a normalized, lower-case query and expire after 180 seconds.
- If an event handler fails, the durable consumer queue requeues the event.

## Configuration

Create `.env` from `.env.example` in this directory.

| Variable | Purpose | Local default |
|---|---|---|
| `PORT` | HTTP listener | `3004` |
| `NODE_ENV` | Runtime environment | `development` |
| `MONGO_URI` | Search-index database | `mongodb://localhost:27017/search-service` |
| `REDIS_URL` | Search-result cache and startup check | `redis://localhost:6379` |
| `RABBITMQ_URL` | Post-event broker | `amqp://localhost:5672` |

## Run locally

```powershell
npm ci
Copy-Item .env.example .env
# Edit .env if infrastructure runs at different URLs.
npm run dev
```

MongoDB, Redis, and RabbitMQ must be available. Use `npm start` for a non-nodemon run.

## Troubleshooting

- **Empty results:** confirm a post was successfully created, RabbitMQ is connected, and `post.created` was consumed. Wait briefly for asynchronous indexing.
- **No updates after edits/deletes:** inspect the search service log and RabbitMQ queue for handler failures or repeatedly requeued events.
- **Redis errors:** verify `REDIS_URL`; search cache invalidation and reads depend on Redis.
- **Text search errors:** confirm the MongoDB text index on the `content` field is present.
