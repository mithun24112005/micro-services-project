# Media Service

The media service accepts multipart file uploads, stores the file in Cloudinary, and saves the Cloudinary identifiers and file metadata in MongoDB. It also consumes post-deletion events to remove media assets associated with deleted posts.

## Responsibilities

- Accept one multipart file field named `file`.
- Enforce a 5 MB upload limit and buffer the file in memory for the upload request.
- Upload media to Cloudinary and save the returned `public_id`, resource type, secure URL, filename, MIME type, and user ID in MongoDB.
- List media records.
- Consume `post.deleted` events and remove associated Cloudinary assets and MongoDB records.

## API

Direct service base URL: `http://localhost:3003/api/media`  
Gateway base URL: `http://localhost:3000/v1/media`

All routes require a Bearer access token through the gateway. Direct service calls require `X-User-Id`.

| Method | Path | Body | Purpose |
|---|---|---|---|
| `POST` | `/upload` | `multipart/form-data`, file field `file` | Upload a file; max 5 MB |
| `GET` | `/get-all` | None | List media records |

In Postman, choose **Body → form-data**, add `file`, select **File** as the field type, and choose a file. Do not manually set the multipart boundary; Postman generates it.

Successful upload returns `201`, a media record ID, and the secure URL. Use that returned media record ID in a post's `mediaIds` array when you want the deletion event to clean up that asset.

## Deletion event behavior

The service consumes `post.deleted` from the `facebook_events` RabbitMQ exchange using a durable queue. It looks up media records by the event's media IDs, deletes each asset from Cloudinary using its stored resource type, then deletes the corresponding MongoDB record. A failed handler is requeued.

The event only includes media IDs explicitly attached to the post. Media not referenced in the post record will not be removed by post deletion.

## Configuration

Create `.env` from `.env.example` in this directory.

| Variable | Purpose | Local/default value |
|---|---|---|
| `PORT` | HTTP listener | `3003` |
| `NODE_ENV` | Runtime environment | `development` |
| `MONGO_URI` | Media metadata database | `mongodb://localhost:27017/media-service` |
| `RABBITMQ_URL` | Post-deletion event broker | `amqp://localhost:5672` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary account name | Set your account value |
| `CLOUDINARY_API_KEY` | Cloudinary API key | Set your account value |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | Set privately; never commit |

## Run locally

```powershell
npm ci
Copy-Item .env.example .env
# Set MongoDB, RabbitMQ, and Cloudinary values in .env.
npm run dev
```

MongoDB, RabbitMQ, and valid Cloudinary credentials are required for uploads and cleanup. Use `npm start` for a non-nodemon run.

## Notes

- Cloudinary uploads may succeed even if saving the MongoDB record subsequently fails. Check service logs before retrying an upload to avoid duplicate assets.
- Uploads are memory-buffered and limited to 5 MB. Production deployments should review upload concurrency and resource limits.
- The current list endpoint returns all media records and is not filtered by user.
