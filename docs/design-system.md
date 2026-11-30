# Lattice design system

## Direction

Lattice is a calm, text-forward social workspace. The system borrows Apple-like principles of clarity, restraint, platform typography, material-aware overlays, and precise feedback without copying Apple identity or screens.

## Tokens

The source of truth is `frontend/src/styles.css`.

### Appearance

- Light canvas: `#f5f5f7`
- Light surface: `#ffffff`
- Dark canvas: `#000000`
- Dark surface: `#1c1c1e`
- Primary text: `#1d1d1f` in light mode and `#f5f5f7` in dark mode
- Secondary text: balanced neutral gray tokens
- Action accent: restrained system blue, `#0071e3` light and `#2997ff` dark
- Semantic colors: green for success/presence, amber for attention, red for destructive/error

### Type

The interface uses `-apple-system`, `BlinkMacSystemFont`, SF system fallbacks, `Segoe UI`, and system UI fallbacks. Headings use tight tracking and strong weight. Body copy stays readable at 15 to 17px with relaxed line height. Metadata is smaller and lower contrast but remains paired with an icon or label when it communicates status.

### Layout and shape

- 8px base rhythm with 12px controls, 16px content surfaces, and 22px sheets.
- `minmax(0, 1fr)` is used for flexible columns to prevent long content overflow.
- Logical properties are used for inline and block positioning so the shell can mirror cleanly.
- Feed content is grouped by spacing and hairline dividers, not repeated cards.
- Floating material is reserved for dialogs, menus, navigation chrome, and mobile controls.

### Interaction states

- All icon-only controls have an accessible label.
- All buttons have hover, pressed, focus-visible, disabled, and pending behavior where relevant.
- Primary actions use filled blue; secondary actions use a quiet surface and border; tertiary actions use text or ghost treatment.
- Focus uses a visible accent ring.
- Dialogs close through the close control, Escape, or a safe outside click and restore focus to the opener.
- Destructive actions are visually semantic and are disabled while the mutation is pending.

### Motion

Motion is functional rather than decorative: short opacity/transform entrances, popovers from their trigger, button press feedback, and a continuous loader while work is active. `prefers-reduced-motion: reduce` removes nonessential travel and transitions.
