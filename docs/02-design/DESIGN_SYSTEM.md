# Office Workspace Design System v2.0

**Status:** Approved direction — Black Hole Monochrome Enterprise. **Current theme:** fixed Dark, per explicit user decision on 2026-11-12. Existing Light tokens are retained but not selectable. **Design language:** Soft Modern, balanced-density, desktop-first. **Type:** IBM Plex Sans Thai + Inter. **Modules:** KW Agent, HR, IT Access.

## 1. Design direction

Use the attached **Black Hole** reference as an artistic language: granular analog film grain, a bright accretion disk, deep black negative space, soft gradients, five-step grayscale. The UI remains an enterprise information system: legibility, predictable navigation, accessible interaction, generous-but-balanced spacing. Art is a *layer*, not a background for tabular data.

**Art-to-interface distribution:** 10–15% decorative surfaces; 85–90% clean functional surfaces.

### Art placement
- **Yes:** Login split-panel illustration, dashboard welcome/banner, empty states, onboarding covers, module landing headers.
- **No:** Tables, text inputs, modals with forms, dropdowns, long body text, charts, sidebars behind navigation text.
- Full monochrome gray remains default, with success/error/warning/info as limited semantic colors.
- Use actual turbulent film grain (`film-grain.svg`), not a dotted pattern. `black-hole-ring.svg` provides a locally hosted atmospheric accretion-ring illustration. These are reproducible vector assets, not copies of the reference image.

## 2. Palette / Semantic tokens

### IT module accent (approved 2026-11-17)

The IT UI preview uses a restrained blue/cyan identity on the shared dark neutral surfaces, per the user's explicit request. `.it-workspace` in `src/app/globals.css` scopes overrides for primary, primary foreground, focus ring and selected sidebar colors to IT only. Agent, HR and Workspace Core retain their existing tokens. This is an exception to the earlier monochrome-only module direction, not permission for arbitrary per-component palettes. Dialog portals retain neutral shared surfaces and semantic status colors. No theme switcher is added.

Follow-up: IT uses a compact heading/action bar rather than a hero, compact metric cards, an inline search plus Filter dropdown, and a module-specific sidebar with Home as the sole link back to the global workspace. Dashboard and each IT task have separate routes. The module navigation repeats the scoped accent class within the mobile drawer so the active menu retains its IT identity after portal rendering. The long preview disclaimer is removed; a small UI Preview badge remains.

Further accepted refinements: page heading/action live in the top app bar, with a smaller breadcrumb; creation is reached through buttons, not a sidebar entry. Filters are multi-select checkbox dropdowns. Date controls use the shared shadcn Calendar/Popover Date Picker composition (no native date inputs remain); use the shared shadcn control layer for any future time fields. Asset images use a keyboard-accessible picker/dropzone with local previews, remove actions and explicit errors. No native file-input chrome is presented as the primary UI.

Implementation and component boundaries: [IT UI preview](../04-development/IT_UI_PREVIEW.md).

Reference artistic gray scale: `#E6E6E6`, `#858585`, `#4A4A4A`, `#272727`, `#0B0B0B`.

| Token | Light | Dark | Purpose |
|---|---|---|---|
| background | `#F5F5F5` | `#0B0B0B` | App canvas |
| foreground | `#171717` | `#E6E6E6` | Primary text |
| card | `#FFFFFF` | `#191919` | Clean data surfaces |
| primary | `#202020` | `#E6E6E6` | Primary controls |
| primary-foreground | `#FAFAFA` | `#101010` | Contrast text |
| secondary | `#E9E9E9` | `#272727` | Subordinate surfaces |
| muted | `#EEEEEE` | `#242424` | Subtle surfaces |
| muted-foreground | `#626262` | `#AAAAAA` | Supporting text |
| border | `#DEDEDE` | `#333333` | Delineation |
| ring | `#444444` | `#D1D1D1` | Focus indicator |
| sidebar | `#FFFFFF` | `#141414` | Left navigation |
| noise-opacity | `0.14` | `0.20` | Decorative layer only |

Additional shadcn/ui tokens and semantic feedback colors are fully mapped in `src/app/globals.css`; avoid hard-coded grays inside business components. Non-brand semantic colors are only for status and safety.

## 3. Typography

- Base UI font: IBM Plex Sans Thai, Latin fallback Inter (next/font). Latin-only class available as `font-latin`.
- Typography scale in `src/app/globals.css`: `heading-1`–`heading-6` (28, 24, 20, 18, 16, 14px; semibold); matching `h1`–`h6` element defaults are provided.
- Body scale: `body-1` 16/24px, `body-2` 14/22px (default body), `body-3` 13/20px (tables), and `body-4` 12/18px. Labels are 13px, captions 12px, and overlines 11px.
- Use the `.numeric` class for tabular numerals in IDs, dates, and counts where alignment matters.
- Artistic hero ONLY: optional Georgia italic (`.bh-display`) to evoke reference image; do not use serif display font in standard admin screens.
- Use tabular numerals for IDs, dates and counts where possible.

## 4. Spacing and shape

- Spacing scale: 4, 8, 12, 16, 24, 32, 48px.
- Base radius `0.75rem` (12px); card 16–18px, input/button 10px, badge pill.
- Standard control height: 40px; compact table rows 44–48px; minimum interactive target 40–44px where feasible.
- Sidebar: expanded 256px, collapsed 72px. Header: 64px.
- Soft 1px borders, sparse shadows; avoid glassmorphism for core interfaces.

## 5. Components

- Buttons: primary monochrome solid; secondary tonal; outline; ghost; destructive reserved for irreversible actions. Include hover, focus-visible, loading, disabled.
- Inputs: label above, supporting text and inline errors below. Never overlay texture.
- Cards: solid surface with border, clean typography; default no grain.
- Data tables: sticky header when useful, sorting, filters, pagination, row hover, loading/empty/error, horizontal scrolling on smaller screens.
- Dialogs: solid card, dim overlay, no cosmic effects behind form text; explicit destructive confirmation.
- Navigation: sidebar icons+labels; active route tonal, not only color; mobile drawer.
- Status: always include text/icon with semantic status color.
- Feedback: skeletons for async content, toasts for actions, retry for failure.

## 6. Responsive

| Width | Navigation | Page padding |
|---|---|---|
| >=1280px | Expanded sidebar 256px | 32px |
| 1024–1279px | Expand/collapse sidebar | 24px |
| 768–1023px | Icon rail 72px | 24px |
| <768px | Drawer navigation | 16px |

Desktop-first but keyboard, touch and narrow viewport interactions must work.

## 7. Noise effect implementation

Assets:
- `public/textures/film-grain.svg`: fractal/turbulent monochrome noise, repeated at 180px tile size.
- `public/textures/black-hole-ring.svg`: halo, distorted elliptical accretion disk, event horizon and optical glow.

CSS:
- `.bh-surface`: dark isolated decorative container.
- `.bh-surface::after`: transparent film grain overlay, using `--noise-opacity`.
- `.bh-cosmos`: radial gradients + textured black-hole graphic.
- `.bh-content`: ensures hero titles render *above* artwork and grain.
- `.bh-display`: optional italic title treatment reserved for branding zones.
- `.bh-grain`: alternative texture overlay on any positioned decorative panel.

Use `BlackHoleHero` component as an example of correct stacking, contrast and placement.

**Accessibility/performance:** image URLs are static/local, artwork is `aria-hidden`, overlay has `pointer-events:none`, forced-colors removes artwork, no animation by default, and reduced motion globally disables transitions. Browser SVG turbulence rendering can be visually different; test on target browsers. Keep visual grain below the text contrast threshold, and do not animate turbulence continuously.

## 8. Theme integration

Current implementation sets `.dark` on the root `html` on the server. All routes use the existing dark tokens from the first render, regardless of OS preference. No ThemeProvider, theme dependency or switcher is needed for this fixed-dark decision.

The following selectable-theme setup is a deferred reference only, not the current behavior:

Install: `npm install next-themes tw-animate-css`.
- `ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange`.
- `html` includes `suppressHydrationWarning` because next-themes changes the class after hydration.
- `@custom-variant dark (&:is(.dark *))` matches the class-based theme.
- For manual toggle, call `useTheme()` only inside a client component. Offer Light / Dark / System.

## 9. Files

```text
src/app/globals.css
src/app/layout.tsx
src/components/theme-provider.tsx
src/components/black-hole-hero.tsx
public/textures/film-grain.svg
public/textures/black-hole-ring.svg
docs/DESIGN_SYSTEM.md
```

## 10. Acceptance criteria

1. Dark tokens apply from the server-rendered root on first visit and navigation, under both light and dark OS preferences. No light-theme flash or selectable-theme behavior is expected for the current fixed-dark UI.
2. Every shadcn/ui semantic token has a coherent neutral fallback.
3. Grain and cosmic graphic appear on welcome/login surfaces only.
4. All module screens use the same tokens; no module-specific palette drift.
5. Form text and data tables remain clean and readable in both themes.
6. `npm run build`, `npm run lint` and `npx tsc --noEmit` pass when integrated into the Next.js project.
7. Review WCAG contrast and keyboard focus, especially muted text and feedback badges.
