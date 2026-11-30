# Identity Service

The identity service owns account registration and authentication. It stores users and refresh tokens in MongoDB, hashes passwords with Argon2, and issues short-lived JWT access tokens plus long-lived refresh tokens.

## Responsibilities

- Validate registration and login input.
- Prevent duplicate usernames and email addresses.
- Hash passwords before saving and verify submitted passwords at login.
- Issue JWT access tokens and store refresh tokens in MongoDB.
- Exchange valid refresh tokens for new token pairs.
- Revoke refresh tokens during logout.
- Apply Redis-backed IP rate limiting and a stricter registration rate limit.
- Provide a private, token-protected user lookup API for Chat Service.

## API

Direct service base URL: `http://localhost:3001/api/auth`  
Gateway base URL: `http://localhost:3000/v1/auth`

| Method | Path | Body | Success |
|---|---|---|---|
| `POST` | `/register` | `username`, `email`, `password` | `201`, access and refresh tokens |
| `POST` | `/login` | `email`, `password` | `200`, access and refresh tokens plus user ID |
| `POST` | `/refresh-token` | `refreshToken` | `200`, new access and refresh tokens |
| `POST` | `/logout` | `refreshToken` | `200`, confirmation |

Registration requires an alphanumeric username of 3–30 characters, a valid email address, and a password of at least 6 characters. Login requires a valid email and a password of at least 6 characters.

Example registration:

```json
{
  "username": "sampleuser",
  "email": "sample@example.com",
  "password": "replace-with-a-local-password"
}
```

Registration and login are public endpoints. For later requests, use the `accessToken` as a Bearer token. The refresh token is sent in JSON for refresh and logout; do not use it as a Bearer access token.

## Token behavior

- Access token: signed with `JWT_SECRET`, contains the user's `id` and username, expires after 10 minutes.
- Refresh token: random opaque value stored in MongoDB, expires after 7 days.
- Refresh: a successful refresh issues a new pair and removes the old stored refresh token.
- Logout: removes the provided refresh token from storage.

## Configuration

Create `.env` from `.env.example` in this directory.

| Variable | Purpose | Local default |
|---|---|---|
| `PORT` | HTTP listener | `3001` |
| `NODE_ENV` | Runtime environment | `development` |
| `MONGO_URI` | User and refresh-token database | `mongodb://localhost:27017/identity-service` |
| `REDIS_URL` | IP rate-limit store | `redis://localhost:6379` |
| `JWT_SECRET` | Access-token signing key | Generate a private random value |

The `JWT_SECRET` must match the API gateway's value for protected gateway routes to validate tokens.

### Development and production MongoDB

- **Local development outside Docker:** set `MONGO_URI=mongodb://localhost:27017/identity-service` in this service's ignored `.env`. Run MongoDB on the development machine.
- **Production:** configure `MONGO_URI` as a secret environment variable in the deployment platform, using the Atlas URI for the `identity-service` database. URL-encode special characters in the database password. Do not put production credentials in `.env.example`, source code, or commits.
- **Docker Compose:** `localhost` inside a container is not the host machine. Compose defaults to `mongodb://host.docker.internal:27017/identity-service` to reach MongoDB on the Windows host. Setting the optional root `MONGODB_URI` makes Compose use that URI instead; see the root README for setup.

The application reads `process.env.MONGO_URI`, so deployments can provide the production value without changing code. If a credential has previously been exposed, rotate it before reuse.

## Run locally

```powershell
npm ci
Copy-Item .env.example .env
# Edit .env and set a private JWT_SECRET.
npm run dev
```

For local development, MongoDB and Redis must be available. The service logs MongoDB connection failures and uses Redis for request limiting.

## Data

- `User` records store username, normalized email, Argon2 password hash, and timestamps.
- `RefreshToken` records store the token, associated user ID, expiration date, and timestamps.
- MongoDB TTL index removes expired refresh-token records.

Do not store or log plaintext passwords or refresh tokens. Use unique secrets and production-grade rate limits before deployment.

## Internal user API

Chat Service uses these direct Identity Service endpoints. They are protected by the `X-Internal-Service-Token` header and are not exposed through the API gateway:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/internal/users?excludeUserId=<id>` | List up to 100 public users, optionally excluding one user ID |
| `GET` | `/api/internal/users/search?username=<query>` | Search up to 20 public usernames |
| `POST` | `/api/internal/users/lookup` | Resolve 1–50 user IDs into public `{ id, username }` records |

The internal endpoints never return email addresses or password hashes. Requests with a missing or incorrect internal token receive `401 Unauthorized`.

## Configuration

Add the private service token to `.env` when running outside Compose:

```env
INTERNAL_SERVICE_TOKEN=use-a-private-shared-service-token
```

The value must match Chat Service's `INTERNAL_SERVICE_TOKEN`. In Docker Compose, the root `.env` value is injected into both services.

## Tests

Run the targeted test suite with:

```powershell
npm ci
npm test -- --run
```

The authentication test runs without MongoDB. The database-backed internal-user tests run only when `MONGO_URI` is configured and reachable.
