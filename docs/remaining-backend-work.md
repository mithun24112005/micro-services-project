# Remaining backend work

These are product extensions, not silently simulated frontend features.

1. Add a public profile endpoint with username, avatar URL, biography, and any privacy-aware profile metadata.
2. Add post author hydration or a batch identity endpoint for feed/search cards; current post/search records expose only owner IDs.
3. Add a media-by-ID or post-media endpoint with authorization rules so the frontend does not need to fetch the entire media collection to hydrate a feed.
4. Add post-specific feeds/following and social actions (likes, comments, bookmarks, follows) if the product requires them.
5. Move refresh-token rotation to an HttpOnly Secure cookie flow and add CSRF protection appropriate to the deployment.
6. Add profile update, account settings, and avatar upload APIs.
7. Add chat read receipts, typing indicators, attachment support, and durable unread counts if desired; the current socket contract supports text and presence only.
8. Add gateway health/readiness endpoints for client-facing service health and deployment diagnostics.
9. Add automated contract tests for gateway proxy paths, media ownership, search eventual consistency, and frontend API response shapes.
10. Configure strict production CORS/origin allowlists and ensure `SOCKET_IO_ALLOWED_ORIGINS` includes only trusted deployment origins.
