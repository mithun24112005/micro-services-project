# Post Service

The post service owns post records and post-related read/write APIs. It stores posts in MongoDB, caches post reads in Redis, checks ownership before deletion, and publishes post lifecycle events to RabbitMQ for the search and media services.

## Responsibilities

- Create posts with content and optional media-record IDs.
- List posts with pagination.
- Fetch an individual post.
- Delete a post only when the requesting user owns it.
- Cache post lists and individual post responses in Redis.
- Publish `post.created` and `post.deleted` events.

## API

Direct service base URL: `http://localhost:3002/api/posts`  
Gateway base URL: `http://localhost:3000/v1/posts`

All routes require the gateway-validated Bearer access token. Direct service calls require `X-User-Id`.

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/create-post` | Create a post |
| `GET` | `/get-all-posts?page=1&limit=10` | List posts |
| `GET` | `/get-post/:postId` | Fetch one post |
| `DELETE` | `/delete-post/:postId` | Delete an owned post |

Create body:

```json
{
  "content": "A post to publish",
  "mediaIds": []
}
```

`content` is required and must be 1–5000 characters. `mediaIds` is optional and must be an array of strings. When attaching media, use the media service's MongoDB record IDs.

## Caching and events

- Individual post cache key: `post:<postId>`, TTL 300 seconds.
- Post-list cache keys use `posts:<page>:limit:<limit>`, TTL 300 seconds.
- Create/delete operations clear post-list cache keys. Delete also clears the individual post key.
- The service publishes to the durable `facebook_events` direct exchange and waits for RabbitMQ publisher confirms.
- `post.created` includes `postId`, `userId`, `content`, `createdAt`, and `mediaIds`.
- `post.deleted` includes `postId` and `mediaIds`.

Search indexing and media cleanup happen asynchronously in their respective consumers.

## Configuration

Create `.env` from `.env.example` in this directory.

| Variable | Purpose | Local default |
|---|---|---|
| `PORT` | HTTP listener | `3002` |
| `NODE_ENV` | Runtime environment | `development` |
| `MONGO_URI` | Post database | `mongodb://localhost:27017/post-service` |
| `REDIS_URL` | Post cache | `redis://localhost:6379` |
| `RABBITMQ_URL` | Post-event broker | `amqp://localhost:5672` |

## Run locally

```powershell
npm ci
Copy-Item .env.example .env
# Edit .env if your local dependency URLs differ.
npm run dev
```

MongoDB, Redis, and RabbitMQ must be available before requests that create or delete posts. Use `npm start` for a non-nodemon run.

## Responses and access control

Creation returns `201`. Invalid post IDs return `400`; missing posts or posts not owned by the current user return `404`. The service obtains the user ID from `X-User-Id`, which the gateway sets after validating the access token.
