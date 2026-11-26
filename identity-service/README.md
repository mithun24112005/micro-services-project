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

## Run locally

```powershell
npm ci
Copy-Item .env.example .env
# Edit .env and set a private JWT_SECRET.
npm run dev
```

MongoDB and Redis must be available. The service logs MongoDB connection failures and uses Redis for request limiting.

## Data

- `User` records store username, normalized email, Argon2 password hash, and timestamps.
- `RefreshToken` records store the token, associated user ID, expiration date, and timestamps.
- MongoDB TTL index removes expired refresh-token records.

Do not store or log plaintext passwords or refresh tokens. Use unique secrets and production-grade rate limits before deployment.
