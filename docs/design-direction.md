# Design direction

## Product positioning

Lattice is a small, text-forward social workspace for people who prefer signal over performance: field notes, creative progress, and direct conversations. The product is not a metrics dashboard or a photo-first clone.

## Research references

The direction was informed by current public product patterns, not copied UI: [Threads](https://www.threads.com/) for text-first publishing, [Instagram](https://www.instagram.com/) for content focus and media rhythm, [Discord](https://discord.com/) for conversation persistence and presence, and [Linear](https://linear.app/) for restrained density, clear navigation, and confident surface hierarchy. The repository’s own chat service contracts were treated as the source of truth for behavior.

## Chosen direction: studio journal

An editorial, warm, lightly technical interface. The light canvas makes writing and images feel like artifacts on a desk. Ink navigation and a single vermilion accent give the product a recognizable voice without relying on a purple SaaS gradient. Thin rules separate context; space does most of the grouping.

### Design read

```yaml
artifact: authenticated social application
audience: people sharing ideas, work-in-progress, and direct notes
visual-language: editorial studio journal with restrained tool-like precision
mode: greenfield
visual-variance: 7/10
motion-intensity: 3/10
information-density: 5/10
asset-dependence: 5/10
brand-fidelity: 4/10
```

### Positioning questions

- Narrative role: an everyday working surface; hierarchy must support quick return visits rather than a one-time reveal.
- Viewing distance: 10 cm on mobile and about 1 m on desktop; type is large enough to scan but not oversized like a marketing page.
- Visual temperature: calm, tactile, quietly energized by the vermilion action color.
- Capacity: the central feed has a readable 60ch measure; the message view gives the conversation the full remaining viewport.

## System

| Token | Decision | Reason |
| --- | --- | --- |
| Canvas | `#f7f4ed` warm paper | reduces the institutional feel of a pure white app |
| Surface | `#fffdf8` | content sits above the canvas without floating-card excess |
| Ink | `#1f211d` | high-contrast reading color |
| Soft ink | `#676a60` | secondary metadata remains legible |
| Accent | `#d95b3e` vermilion | one clear publishing/action signal |
| Success | `#43866a` | restrained presence/confirmation semantic |
| Type | Manrope + Playfair Display italic for editorial emphasis + DM Mono for system labels | two expressive families plus a technical annotation voice |
| Spacing | 4px base, common steps 8/12/16/22/28/34 | consistent rhythm without over-boxing |
| Radius | 8px controls, 14px surfaces, 22px modal | softened but not pill-heavy |
| Shadow | one low-contrast elevation | surfaces are grouped primarily by spacing and background |
| Motion | `cubic-bezier(.23, 1, .32, 1)`, 150–260ms, opacity/transform | feedback and spatial continuity only |

## Layouts

- Desktop: 246px persistent navigation rail, a constrained content column for feed/discovery, and a two-pane messaging workspace.
- Tablet: narrower rail and content gutters; message history keeps a stable readable measure.
- Mobile: bottom navigation with three primary destinations; messages become a deliberate two-step list → thread flow. Content bleeds to the viewport while controls remain inset.

## Component language

Text-first cards, editorial eyebrow labels, compact icon buttons, hairline rules, and strong primary actions. Cards do not expose fake likes/comments. User identity uses initials because the backend does not provide avatar URLs. Empty states explain the next useful action rather than inventing activity.

## Animation principles

Animation is occasional feedback or spatial continuity: cards rise in softly, menus pop from their trigger, and the spinner indicates an active request. No decorative motion runs behind reading content. Hover transforms are gated by pointer capability, durations remain below 300ms, and `prefers-reduced-motion` removes positional movement.

## Accessibility

Semantic headings and forms, visible focus rings, labels for every icon-only control, keyboard-friendly enter-to-send behavior, reduced-motion support, readable contrast, and mobile safe-area padding are included. The remaining accessibility gap is automated browser/assistive technology verification against a live environment.
