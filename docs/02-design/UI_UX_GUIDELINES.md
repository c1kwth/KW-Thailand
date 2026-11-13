# Office Workspace — UI/UX Guidelines
**Version:** 1.0 draft | **Precedence:** `DESIGN_SYSTEM.md` owns visual tokens.

## Product pattern
Desktop-first operational workspace. Left sidebar, top header, breadcrumb, persistent search entry where useful, profile/theme controls. Navigation should show only permitted destinations; the server separately enforces authorization.

## Black Hole visual direction
Use monochrome, fine analog film grain, vignette, diffuse rings and cosmic dust as **contained decoration** on login illustration, dashboard hero, onboarding/empty states. Keep tables, filters, modal forms, menus and navigation text on opaque untextured surfaces. No neon, exaggerated sci-fi game visuals, or invented metrics.

## Standard application pages
- Login: compact centered card with email/password and Google methods, clear validation and contact-admin guidance, no self-sign-up. Keep the interface simple; do not add enterprise SSO, passkeys, hardware-key controls or unverified security claims. Show no recovery link until a working recovery flow exists.
- Dashboard: welcome hero, permitted modules, quick links, optional activity only when real data exists.
- User list: search, status, pagination, role display, clear invite/create/deactivate actions (authorized staff only).
- User detail: identity summary, account state, assigned roles, privileged action history.
- Role management: role permission checklist/matrix, restricted privilege changes and confirmation.
- Profile/security: self data, linked sign-in methods, security actions where supported.
- Module placeholders: accessible coming-soon message; no domain records or fake data.

## Login and sidebar reference adaptation
- Use a centered typographic KW Thailand wordmark until an approved logo asset is provided. Do not recreate an official logo from a screenshot.
- Put the Google sign-in action above the email/password form, separated by a labeled divider. Keep the primary email submit action visually distinct. Do not copy the reference's enterprise authentication or compliance claims.
- Group existing sidebar destinations under Workspace and administration. Show the administration group only to an eligible administrator. Do not add links to unimplemented modules, roles, audit or settings screens just because the reference contains them.
- Use the sidebar primary/foreground tokens for the selected destination, with icons, labels and `aria-current`. Keep sign-out in the sidebar footer and the mobile drawer close control inside the drawer.
- Render only deliberate account-display fields, never serialized session objects, token strings, debug data or invented version/online counters. Truncate long account labels without hiding navigation controls.
- Per the user's explicit 2026-11-12 decision, use fixed dark mode across the app through the root layout. Reuse existing dark semantic tokens, retain light tokens for possible future use, and add no theme picker or second palette.
- Login password visibility is off by default and toggled by a named, keyboard-accessible eye button that does not submit the form or clear the entered password.
- Remember-account is an explicit opt-in to store only the email on the current browser. It must not save passwords, session cookies or tokens, extend session lifetime, or imply persistent authentication. Explain this beside the checkbox and caution against use on shared devices. Unchecking removes the saved email without clearing the current input. Browser-storage failure must not prevent login.

## Components and behavior
### Implemented read-only user directory

`/dashboard/users` uses the existing fixed-dark workspace shell and semantic tokens. The heading is **User Management** with **Access Directory** above it. Four cards show global account totals and active, pending and disabled counts. These counts do not change with filters.

The labeled GET form applies name/email search, status, current implemented role and page size through the URL. It resets to page 1. Pagination preserves normalized filters. The default page size remains 20, and the form offers 10, 20, 50 and 100. An explicitly requested valid size remains selectable. Use the shared shadcn `InputGroup` for search and `Select` for the three dropdowns. Base UI supplies the named form inputs; do not add duplicate hidden fields. Visible labels name the triggers and popup listboxes. Controls occupy one row when space permits and wrap on narrow screens.

Use the existing shadcn `Card`, `Avatar`, `Badge`, `Checkbox`, `Table`, `Dialog` and `Button` primitives for the cards and directory. The table shows initials from the delivered name or email, name, email, role, status, Module Access and a read-only details dialog. Module Access displays `ยังไม่มีข้อมูลสิทธิ์` because module-grant data is not implemented; never infer grants from role or present placeholder text as persisted permissions. Selection applies only to loaded rows and resets when query, page or delivered dataset changes. The toolbar exports selected loaded rows or clears selection. The header refreshes server data and exports the loaded page. CSV includes only id, name, email, role and status, with UTF-8 BOM, CRLF separators and formula-prefix protection.

No invite, edit, suspend, MFA, department or activity controls are implemented. `ADMIN` is an accepted target policy, not an implemented role or filter. Role and module-grant edits remain deferred.

### Shared interaction patterns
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
- Fixed dark appearance verified under light and dark OS preferences, including initial page load and navigation.
- Black Hole texture is atmospheric, never behind readable table/form content.
- All actions have empty/loading/error/denied states.
- User-facing copies are understandable in the selected app language (language strategy TBD).
- No module-specific CSS overrides that conflict with global tokens.
