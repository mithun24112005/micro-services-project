# Apple-inspired redesign changelog

## 2026-11-30

### Visual system

- Replaced the warm paper palette with a neutral Apple-inspired light/dark token system.
- Added system-font typography and removed decorative monospace labels from primary product UI.
- Added `data-theme` persistence with light/dark/system choice.
- Added shared material tokens for borders, surfaces, focus, shadows, and motion.

### Shell and navigation

- Refined the desktop rail into a quieter macOS-like utility surface.
- Added theme selection without inventing unsupported notifications.
- Preserved mobile bottom navigation and improved touch target sizing.

### Pages

- Feed: shifted from stacked cards to a breathable editorial stream with content-first media.
- Composer: retained upload/publish behavior while using a cleaner sheet-like surface.
- Explore: upgraded search input, results rhythm, and loading/empty states.
- Messages: refined split-pane proportions, message grouping, composer hierarchy, and connection states.
- Profile/settings: kept backend boundaries explicit while improving identity and preference presentation.
- Auth: simplified the split layout, form hierarchy, focus treatment, and light/dark behavior.

### Motion and QA

- Preserved purposeful opacity/transform transitions and reduced-motion handling.
- Added layout-focused, typography-focused, and color-focused review criteria to the design-system documentation.
- Backend/API/socket behavior was intentionally left unchanged.
