# Messages layout redesign

## Previous layout problems

The Messages route rendered a second, full-height `conversation-sidebar` inside `MessagesPage` next to the persistent `AppShell` sidebar. That created three competing columns: global navigation, message navigation, and the chat surface. The duplicated hierarchy made the chat feel cramped and caused the contextual controls to read as a separate product area.

## New component hierarchy

The app now has one desktop navigation surface:

```text
AppShell
├── Brand + collapse control
├── Primary navigation (Home, Explore, Messages)
├── MessagesSidebar (only on /messages routes)
│   ├── Messages heading + new conversation action
│   ├── Contact search
│   ├── Socket connection state
│   └── People / conversation selection list
├── Profile + Settings
└── Current account + logout
```

`MessagesPage` owns only the chat surface: the fixed conversation header, independently scrolling message history, composer, loading states, and empty state. `MessagesSidebar` is reused for the mobile inbox screen, so responsive behavior does not require a second sidebar implementation.

The existing API, authentication, React Query keys, Socket.IO connection, presence updates, message synchronization, optimistic sending, and retry behavior were preserved. Presence IDs now live in `chatStore`, allowing the unified sidebar and the chat header to reflect the same live state.

## Sidebar width decisions

- Desktop: `336px` maximum, with a `320px` minimum.
- Tablet: `300–312px`, with contact status text hidden when space is tight.
- Mobile: the desktop sidebar is removed from the layout; the reusable Messages context fills the inbox screen above the fixed mobile navigation.

The sidebar has one background and one outer divider. Internal sections use spacing and subtle horizontal separators; the contextual area does not introduce another panel background or vertical boundary.

## Responsive behavior

- Desktop and tablet keep the sidebar and chat as sibling regions in the app shell.
- The sidebar’s people list owns its own overflow so it cannot grow the page beyond the viewport.
- The chat header and composer remain fixed while only `.message-scroll` scrolls.
- Mobile shows the conversation list as the primary Messages screen. Selecting a person navigates to the full-screen conversation, and the existing back button returns to the list.
- The mobile global navigation remains available at the bottom of the viewport.
- Reduced-motion preferences continue to disable transition and animation movement.

## Interaction changes

- The active Messages route now exposes its contextual people list inside the global sidebar rather than beside it.
- Contact selection continues to reuse an existing conversation or creates one through the backend before navigation.
- The new-conversation dialog and user search remain backed by the existing search API, including loading, empty, error, and retry states.
- Sidebar collapse remains available through the existing panel icon and does not create a second navigation surface.

## Skills used

- `gravitas` for repository reconnaissance, policy-driven edits, verification, and evidence reporting.
- `web-design-engineer` for preserving the existing visual world while restructuring the application shell.
- `better-layout` for hierarchy, shared alignment, independent scroll regions, and responsive constraints.
- `emil-design-eng` for restrained transitions, control sizing, focus behavior, and interaction polish.
- `impeccable` for the visual simplification direction; its local launcher was unavailable in this environment, so the existing project context and references were used directly.
- `animate` for keeping motion short, interruptible, and reduced-motion aware.
- `tastemaker` for design restraint and avoiding a generic dashboard treatment.
- `critique-composition` and `critique-visual-hierarchy` were used as local substitutes for the unavailable `interface-review` and `visual-critique` skills.

## Testing performed

- `npm run build` in `frontend/` — passed with 1,757 modules transformed.
- Static reference scan — no remaining JSX implementation of the old `conversation-sidebar`; the only remaining references are legacy CSS selectors that are no longer rendered and can be removed in a later cleanup pass.
- Browser preview attempt — the available browser surface could not reach the local Vite server, so live multi-viewport visual inspection could not be completed in this environment.
