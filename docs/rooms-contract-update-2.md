# Rooms contract, update 2 (Team Lead -> developer, ui-designer)

Base: `docs/rooms-contract.md` (v2) stays in force. This update adds three user requests before rooms-v2 ships
to master. Wording on student screens stays **חדר** (room). Branch base: `rooms-v2`.

## 1. Admin never sees the home page (developer)

- An admin (`user.role === "admin"`) who opens `/` goes straight to the admin workshops page (`/admin`) with
  `router.replace` (no history entry). While the role is still loading, show the existing loading state, never
  the greeting.
- Remove from the admin's view: the greeting ("ערב טוב, …" + "מה קורה היום בסדנאות?") and the `AdminCard`
  ("ניהול הסדנאות / פותחים סדנה…"). Delete `AdminCard` and the `he.home.adminSub` / admin-card strings if nothing
  else uses them.
- Navigation: for an admin, the "home" link in `NavLinks` / `Sidebar` (and the logo link) points to `/admin`.
  Students are unchanged.

## 2. Room names are unique per workshop (developer)

- Two rooms of the same workshop may not share a name. Compare after `trim()`, collapsing inner whitespace to one
  space, Unicode NFC, and case-folding (`toLocaleLowerCase("und")`-style, so "Bee" = "bee" = " BEE ").
- Checked on `create` inside the same transaction that writes the room (read the workshop's `roomSummaries` doc,
  which already holds every room name; rebuild it if missing as today). Also check before hashing with a cheap read,
  so a taken name costs no scrypt.
- New `FlowErrorCode`: `name_taken` (HTTP 409). Added to `src/lib/types.ts`, the route status map, and the client
  parser (passes through unchanged).
- Admin move/remove/rename are unaffected (there is no rename). Existing duplicate names in real data are left as is.
- Tests: same name, different case/spacing/NFC form -> `name_taken`; same name in another workshop is fine; a deleted
  room frees its name; no hashing happens for a taken name (counting hasher).

## 3. Rooms screen: choose first, then list (ui-designer)

`/team` (and the `/dev/flow` showcase) opens on a **choice** with two big options:

- **פתיחת חדר חדש** -> the existing create form (name + password + hint). Map `name_taken` to a clear inline
  error on the name field ("כבר יש בסדנה חדר בשם הזה. בחרו שם אחר.").
- **הצטרפות לחדר קיים** -> the existing rooms list: every room with its name, first names, `x/4` and a lock icon;
  tap a room -> password field -> join. Full and not-open rooms behave as in v2.
- Both sub-views have a clear "back" to the choice (directional icon flipped for RTL). If the workshop has no rooms
  yet, the join option shows the existing empty state with a button to create one.
- Loading / Empty / Error states, 375px, light/dark, RTL logical CSS, reduced motion, all strings in `he.ts`.

## File ownership

- **developer**: `src/lib/**`, `src/app/api/**`, `src/app/(app)/HomeScreen.tsx`, `src/app/(app)/page.tsx`,
  `src/components/shell/NavLinks.tsx`, `src/components/shell/Sidebar.tsx`, `src/components/home/AdminCard.tsx`
  (delete), tests. Adds only the `name_taken` key to the error-message map in `he.ts` if a `Record<FlowErrorCode,…>`
  forces it; otherwise leaves `he.ts` to the designer.
- **ui-designer**: `src/components/flow/**`, `src/app/(flow)/**`, `src/app/dev/flow/**`, `src/i18n/he.ts`.
  Codes against `name_taken` as described above before the developer's type lands (merge resolves it).

## QA

FULL QA (rooms, passwords, throttle, auth/admin routing, data on create) on the merged result, against the Firebase
emulators / memory store and the dev showcases. Then the Team Lead: rules to the user to paste, migration dry run
shown, apply, merge `rooms-v2` -> `master`, push, check the Vercel deploy and the tab icon live.
