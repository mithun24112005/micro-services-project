# Frontend/backend integration

## Environment

```env
VITE_API_BASE_URL=http://localhost:3000/v1
VITE_CHAT_SOCKET_URL=http://localhost:3005
SOCKET_IO_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

No credentials are stored in frontend source. The gateway and chat service must share the same JWT secret as the identity service. The frontend origin must be allowed by the Chat Service Socket.IO origin configuration.

## Authentication flow

1. Login/register posts JSON to the gateway.
2. The response’s access token is used as `Authorization: Bearer <accessToken>` for protected REST calls.
3. The refresh token is sent only to `/auth/refresh-token`, never as a Bearer token.
4. A 401 response triggers one refresh request, updates both tokens, and retries the original request.
5. Logout sends the refresh token to `/auth/logout` and then clears local browser state.

Because the existing backend returns refresh tokens in the response body, local storage is an explicit compromise. Prefer an HttpOnly, Secure, SameSite refresh cookie in a future backend revision.

## Feed and media

The feed calls `/posts/get-all-posts?page=&limit=`. Composer validates content length client-side, rejects files above 5 MB, uploads multipart data to `/media/upload`, then passes the returned `mediaId` into `/posts/create-post`. A successful create invalidates the current post query. Media records are loaded from `/media/get-all` and matched against post `mediaIds` for previews.

## Search

Search waits 350ms after the last keystroke, then calls `/search/search?query=` for terms of at least two characters. The UI treats empty results, loading, and API errors as separate states. Search eventual consistency is visible in the research notes rather than hidden by fake trend content.

## Chat

The conversation list and history use the gateway REST endpoints. The socket is direct to Chat Service with `{ auth: { token }, transports: ['websocket'] }`. Messages use `crypto.randomUUID()` as `clientMessageId`, send only `{ conversationId, clientMessageId, body }`, and display the server response as canonical. Reconnect sync uses the highest known server sequence encoded as the backend cursor format. Duplicate broadcasts are collapsed by message ID or sender/client ID.

The gateway maps `/v1/chat/*` to Chat Service `/api/chat/*`. Chat Service must be restarted after changing its environment, and local Socket.IO origins must include the Vite origin (`http://localhost:5173` or `http://127.0.0.1:5173`). User search is intentionally query-based; registering an account does not create a conversation automatically. A conversation appears only after one user searches for the other and creates the direct conversation.

## Failure handling

The frontend surfaces service errors without exposing tokens. Auth failures clear the session. Upload errors reset progress. Chat failures show connection state and disable sending while offline. Media records that cannot be hydrated display an explicit limitation message.

Presence uses the supported `GET /v1/chat/users/:userId/presence` endpoint for initial state and the supported `presence:update` socket event for changes. A failed `message:send` acknowledgement removes the pending state, retains the message body as a failed item, and offers retry with the same `clientMessageId` so backend idempotency remains effective.
