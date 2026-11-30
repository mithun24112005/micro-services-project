# UI quality checklist

## Visual system

- [x] Light and dark tokens share the same semantic roles.
- [x] System typography and a restrained blue action color are used consistently.
- [x] Feed content is grouped by space and separators instead of repeated floating cards.
- [x] No fabricated counts, social actions, or recommendation modules are presented.
- [x] Messages respects the hidden-sidebar affordance and keeps the reopen control separate from the page heading.

## Responsive behavior

- [x] Desktop uses a persistent rail and centered content frame.
- [x] Collapsed desktop rail has an explicit reopen button.
- [x] Mobile uses bottom navigation and a list-to-thread chat transition.
- [x] Chat and composer use `100dvh` and safe-area-aware mobile chrome.
- [x] Flexible columns use `minmax(0, 1fr)` and `min-width: 0` where needed.
- [ ] Browser captures at 1440px, 1280px, 768px, 390px, and narrow mobile are not verified in this run.

## Accessibility and interaction

- [x] Visible `:focus-visible` styling is present.
- [x] Icon-only controls have accessible labels.
- [x] Dialogs trap focus, close with Escape, and restore focus.
- [x] Menus close on outside pointer input and Escape.
- [x] Forms preserve values on failure and disable only the pending action.
- [x] Upload and publish states show progress or pending labels.
- [x] Failed chat sends remain visible with a retry action.
- [x] Empty, loading, error, disabled, and success states exist for the primary surfaces.
- [ ] Screen-reader and 200% zoom verification are not completed.

## Reliability and performance

- [x] Access-token refresh is single-flight and retries the original request once.
- [x] Chat messages deduplicate by server ID or sender/client ID.
- [x] Chat reconnect calls sequence-based sync.
- [x] Older message loading preserves the scroll offset.
- [x] Post media uses stable aspect-ratio CSS and lazy image loading.
- [x] Selected media object URLs are revoked during cleanup.
- [ ] The component-coherence scan still reports pre-existing hard-coded radius values in the shared stylesheet; a broad token migration was intentionally not attempted in this pass.

## Verification evidence

- `npm run build` in `frontend`: passed.
- `git diff --check`: passed.
- Tastemaker anti-slop scan: passed across 24 frontend files.
- Motion audit: only the existing continuous spinner remains as a medium note.
- Live browser, service integration, assistive technology, and real-device gesture testing: not verified.
