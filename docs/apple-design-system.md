# Apple-inspired design system

## Product thesis

Lattice is a calm social workspace where technology disappears behind the writing, images, and people. The visual system is inspired by Apple’s broader principles—quiet surfaces, system typography, precise spacing, restrained blue actions, and material-aware overlays—without copying Apple identity, logos, assets, or proprietary screens.

## Tokens

### Light appearance

```css
--bg: #f5f5f7;
--surface: #ffffff;
--surface-secondary: #fbfbfd;
--surface-tertiary: #f0f0f2;
--text: #1d1d1f;
--text-secondary: #6e6e73;
--text-tertiary: #86868b;
--border: rgba(29, 29, 31, .12);
--accent: #0071e3;
--accent-strong: #0066cc;
--accent-wash: #e8f2ff;
--success: #248a3d;
--warning: #9a6700;
--danger: #c9342d;
```

### Dark appearance

```css
--bg: #000000;
--surface: #1c1c1e;
--surface-secondary: #2c2c2e;
--surface-tertiary: #3a3a3c;
--text: #f5f5f7;
--text-secondary: #c7c7cc;
--text-tertiary: #98989d;
--border: rgba(255, 255, 255, .14);
--accent: #2997ff;
--accent-strong: #64b5ff;
--accent-wash: rgba(41, 151, 255, .18);
--success: #30d158;
--warning: #ffd60a;
--danger: #ff453a;
```

Both appearances share an 8px spacing base, 12px content surfaces, 16px control corners, 22px sheet corners, 44px minimum control height, and a shadow system that stays soft and low contrast. Color is semantic: blue means action/link, green means healthy presence or success, amber means attention, and red means destructive/error.

## Typography

Use the platform stack: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", Inter, ui-sans-serif, system-ui, sans-serif`. Display headings use weight 650–700 and tight tracking only where needed. Body copy stays 15–17px with 1.55–1.65 line-height. Metadata uses 12–13px and tertiary color. No monospace costume is used in the product UI.

## Surface and material language

- Main content stays opaque and readable.
- Navigation, popovers, modal backdrops, and mobile chrome may use `backdrop-filter` with a solid fallback.
- Borders are one-pixel hairlines from `--border`; elevation is used to separate floating material, not every content block.
- Content cards are mostly borderless on the feed; the stream is grouped by spacing and a single divider line where needed.
- Pills are reserved for compact status, not primary containers.

## Motion

The authored moment is a quiet material transition: page content enters through opacity and a small translate, popovers scale from the trigger, and new messages use a short rise. Curves use `--ease-out` and remain under 280ms. Hover movement is pointer-gated. Reduced-motion users receive opacity/color state changes without positional travel.

## Responsive composition

- Desktop: 248px rail plus a centered content frame; messaging uses a 328px list and a full-height thread.
- Tablet: rail becomes compact and content gutters shrink; no secondary column is forced onto feed/search.
- Mobile: bottom tab bar, full-width content, and list → conversation navigation for messaging. Safe-area insets and `100dvh` keep controls usable.

## Accessibility contract

Every icon-only control has an accessible label. Focus rings use the accent token. Error/success states pair color with icon and text. Disabled states retain readable labels. Placeholder text is not the only label. Dark mode keeps contrast through token pairs rather than opacity-only text.
