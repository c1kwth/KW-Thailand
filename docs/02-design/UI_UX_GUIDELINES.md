# Office Workspace — UI/UX Guidelines
**Version:** 1.0 draft | **Precedence:** `DESIGN_SYSTEM.md` owns visual tokens.

## Product pattern
Desktop-first operational workspace. Left sidebar, top header, breadcrumb, persistent search entry where useful, profile/theme controls. Navigation should show only permitted destinations; the server separately enforces authorization.

## Black Hole visual direction
Use monochrome, fine analog film grain, vignette, diffuse rings and cosmic dust as **contained decoration** on login illustration, dashboard hero, onboarding/empty states. Keep tables, filters, modal forms, menus and navigation text on opaque untextured surfaces. No neon, exaggerated sci-fi game visuals, or invented metrics.

## Standard application pages
- Login: Google and local methods, clear validation/recovery, no self-sign-up.
- Dashboard: welcome hero, permitted modules, quick links, optional activity only when real data exists.
- User list: search, status, pagination, role display, clear invite/create/deactivate actions (authorized staff only).
- User detail: identity summary, account state, assigned roles, privileged action history.
- Role management: role permission checklist/matrix, restricted privilege changes and confirmation.
- Profile/security: self data, linked sign-in methods, security actions where supported.
- Module placeholders: accessible coming-soon message; no domain records or fake data.

## Components and behavior
- Buttons: primary/secondary/outline/ghost/destructive, disabled/loading/focus states; destructive changes require confirmation.
- Form: labels above inputs, helper/error text inline, no placeholder-only label; map server validation issues to fields.
- Data table: sensible column widths, sorting where meaningful, filter/search and pagination, skeleton/empty/error views; scrolling instead of unreadable compressed columns.
- Dialog: explicit cancel/confirm; prevent duplicate submissions; preserve drafts where feasible.
- Feedback: loading indicator, success toast, actionable error and retry; never rely solely on color.
- Use semantic statuses with text, not just green/red pills.

## Responsive
>=1280px sidebar 256px; 1024–1279px collapsible; 768–1023px rail; <768px drawer. Main gutters 32/24/24/16px respectively (design targets). Primary actions remain usable on mobile. Test keyboard/tab order, touch, zoom, contrast and reduced-motion preference.

## Privacy-aware UX
Do not include employee personal data in toasts, browser-visible debug panels or unauthorized navigation previews. Do not offer disabled controls that imply users have an action they cannot actually perform.

## Review checklist
- Both theme modes and default system theme verified.
- Black Hole texture is atmospheric, never behind readable table/form content.
- All actions have empty/loading/error/denied states.
- User-facing copies are understandable in the selected app language (language strategy TBD).
- No module-specific CSS overrides that conflict with global tokens.
