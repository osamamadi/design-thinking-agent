# Rooms + workshop join contract, v2 (Team Lead -> developer A, developer B, ui-designer)

**v2 replaces v1.** Change of plan from the user: students join from laptops without a camera, so **no QR**. Rooms are
locked with a **password** the creator chooses (stored hashed), not a generated 4-digit code. Work already done under v1
is in the working tree (uncommitted); this contract says what to keep, change and remove. Nothing below is built yet.

Rules: `CLAUDE.md`, `AGENTS.md` (Next.js 16: read `node_modules/next/dist/docs/` before using any Next API),
`docs/phase-3-contract.md`. All UI strings in `src/i18n/he.ts` (additive keys, edits only where the contract says).
Agents run ONE AT A TIME on master, no worktrees, do NOT commit or push (the Team Lead does).
**No new dependency.** `qrcode.react` is removed (the Team Lead runs `git checkout package.json package-lock.json`
before agent A starts). Hashing uses Node's built-in `node:crypto` only. Never call real Gemini. Never write to the real
Firebase project except the migration, which only the Team Lead applies (agents may dry-run it read-only).

## Run order

| #   | Agent       | Scope                                                                                                  |
| --- | ----------- | ------------------------------------------------------------------------------------------------------ |
| A   | developer   | Server: password module, `roomSecrets`, teams repo (create / join with password, set password), admin reset, summary `open` flag, migration v2, rules, tests |
| B   | developer   | Client plumbing: `createTeam(name, password)`, `joinTeam(teamId, password)`, `setRoomPassword`, admin `resetRoomPassword`, client parsers, tests |
| C   | ui-designer | Screens: join workshop (digits), rooms list + create-with-password + password entry, team header (change password, leave), admin projector view (BIG code + link, no QR) + room controls |
| D   | Team Lead   | Merge check, QA (FULL), print rules -> user pastes -> migration dry run shown -> apply -> commit, push, deploy check |

Part 2 (redesign mock pages) starts only after Part 1 is pushed.

## Product rules

- **Workshop join code**: 6 DIGITS only (leading zeros allowed), unique across workshops. Students type it on the
  "Join workshop" screen. Unchanged from v1.
- **Join link** `<origin>/join/<code>`: still works (the lecturer may post it in Moodle / WhatsApp), through sign-in,
  onboarding and consent. The segment must be exactly 6 ASCII digits, otherwise the "bad link" state; the only thing
  stored is the validated 6 digits; every navigation target is a hard-coded internal path (`safeInternalPath` for anything
  read from a URL). Unchanged from v1 (done by B).
- **Room password**: chosen by the creator when the room is created. Rules: after `trim()` and Unicode NFC
  normalisation, 4 to 64 characters, any characters (letters of any script and digits are fine), case-sensitive.
  Too short / too long = `invalid_password` (not counted by the throttle: such a string can never be right).
- Every room is locked. To enter, the student taps the room and types the password. Max 4 members. One room per student
  per workshop. A student can leave.
- Hint shown wherever a password is chosen or changed (Hebrew, in `he.ts`): "Share this password with your teammates.
  Do not use a personal password."
- Because only a hash is stored, nobody can see a password again. Instead: **any member can change the room password**
  (team header), and **the admin can reset a room's password** (workshop view). Changing it does not remove anyone.
- Auto-delete: after a leave (or an admin remove / move) a room with 0 members AND no messages is deleted in ONE
  transaction: team doc, project doc, ALL docs of the project's `events` subcollection, the room's `roomSecrets` doc, and
  the summary entry. A room with at least one message is never deleted automatically (stays at 0/4).
- No per-workshop code uniqueness is needed any more (passwords may repeat). The old 4-digit room code, `sameCode`,
  `generateCode(4)` and everything that displayed a room code are removed.

## Data

```
workshops/{id}            { name, joinCode (6 digits), status, createdBy, createdAt, previousJoinCode? }
joinCodes/{code}          { workshopId }                          // server only
teams/{id}                { ..., passwordSet: boolean, previousTeamCode? }   // NO secret here (members can read this doc)
roomSecrets/{teamId}      { passwordHash, updatedAt }              // NEW, server only, deleted with the room
roomSummaries/{workshopId}  { rooms: RoomSummary[], updatedAt }    // server only, no secrets
throttles/{key}           { fails, lockedUntil, updatedAt }        // server only (unchanged from v1)
```

Why `roomSecrets` and not a field on the team doc: members read their team doc in the browser (rules), so a hash there
would reach every member's client. The hash lives in a server-only doc and is never returned by any route.

`Team.teamCode` is removed from types, docs, views and exports; `Team.passwordSet` replaces it. `RoomSummary` gains
`open: boolean` (= `passwordSet`). The summary stays maintained incrementally in the same transaction as every mutation
(create / join / leave / delete / admin move / admin remove / set password), and is rebuilt once when missing.

## Hashing (`src/lib/data/password.ts`, server only)

- `node:crypto` `scrypt` (async, `util.promisify`, never `scryptSync` on a request) with a random 16-byte per-room salt,
  `N = 16384, r = 8, p = 1`, 32-byte key. Stored as `scrypt$16384$8$1$<saltBase64>$<hashBase64>` (parameters are in the
  string so they can be raised later).
- Verify: parse the string, recompute with the stored salt and parameters, compare with `timingSafeEqual` (buffers of
  equal length; a malformed stored value verifies as false and is logged without the value).
- Hash / verify run OUTSIDE Firestore transactions (they are slow and transactions retry). Only the throttle counter and
  the membership change run in transactions.
- `maxmem` stays at Node's default; if N is raised later raise `maxmem` explicitly.
- Never log passwords or hashes. Never put either in an error message, an event, an export, a summary, a team doc or any
  response body. Test this explicitly (scan every route's JSON for the hash prefix and the plaintext).

## Throttle (wrong passwords and wrong workshop codes)

Module `src/lib/data/throttle.ts` (v1, keep as is). Keys `room_{workshopId}_{uid}` (wrong ROOM password) and
`workshop_{uid}` (wrong WORKSHOP code). 5 consecutive wrong tries -> locked 60 s; each further wrong try after an unlock
doubles the lock (60, 120, 240, 480, cap 900 s); success resets. While locked the answer is
`{ ok: false, code: "too_many_attempts", retryAfterSec }` WITHOUT hashing or checking anything (so locked requests also
cost no CPU). A try is counted up front inside the same transaction that checks the lock and cleared when the password
turns out right. A "wrong try" = `wrong_password` (room) or `not_found` for a well-formed workshop code. Malformed
workshop codes and `invalid_password` are not counted. Time is injectable.
Known limit, accepted: the throttle is per student, so someone with many accounts could still guess a weak password.
The hint, the 4-character minimum and the admin reset are the mitigations; a per-room aggregate lock is NOT added
(it would let one student lock out a whole room).

## API (never cached; bodies validated in `src/lib/flow/body.ts`)

| Route | Body | Result |
| --- | --- | --- |
| `POST /api/workshop/join` | `{ joinCode }` exactly 6 digits | unchanged from v1 (throttled) |
| `GET /api/rooms` | - | `RoomsResult` (rows: `id, name, firstNames, memberCount, open`); never any secret |
| `POST /api/team` `create` | `{ action: "create", name, password }` | `{ ok, teamId, projectId }`; errors: `no_workshop`, `workshop_closed`, `already_in_team`, `not_found`, `invalid_password`, `invalid_request` |
| `POST /api/team` `join` | `{ action: "join", teamId, password }` | `{ ok, teamId, projectId }`; errors: `not_found` (no such room in the caller's workshop), `room_not_open` (no password set yet), `wrong_password`, `team_full`, `already_in_team`, `workshop_closed`, `too_many_attempts`, `invalid_password` |
| `POST /api/team` `leave` | `{ action: "leave" }` | `{ ok, teamId, projectId, deleted }`; errors: `no_workshop`, `not_in_team` |
| `POST /api/team` `set_password` | `{ action: "set_password", password }` | `{ ok, teamId, projectId }`; the caller must be a member of a room in their active workshop (`not_in_team` otherwise); `invalid_password`; works for a room that has no password yet |
| `POST /api/admin/teams/[id]/members` | `{ action: "remove", uid }` or `{ action: "move", uid, toTeamId }` | unchanged from v1 |
| `POST /api/admin/teams/[id]/password` | `{ password }` | `AdminResult`; errors `not_found`, `invalid_password` (new admin error code), `invalid_request`. Admin only (404 for everyone else), no throttle |

- `join` order: room exists in the caller's workshop (`not_found`) -> room open (`room_not_open`, before any hashing)
  -> throttle -> password (`wrong_password`) -> already a member (idempotent `ok`) -> workshop closed -> already in
  another room -> full. A right password on a full room is `team_full`; a wrong one is always `wrong_password`.
- A member re-joining their own room still has to give the password (no shortcut that leaks anything).
- A room of another workshop is `not_found`. Admin move / remove keep v1 behaviour (no password, max 4, same
  workshop, auto-delete).
- HTTP statuses: `wrong_password` 403, `room_not_open` 409, `invalid_password` 400, `too_many_attempts` 429
  (+ `Retry-After` and `retryAfterSec`), `not_in_team` 409.

## Types (the Team Lead applies these to `src/lib/types.ts` when the user approves this contract)

- `Team`: remove `teamCode`; add `passwordSet: boolean` (`previousTeamCode` is written by the migration only and is not typed).
- `FlowErrorCode`: remove `wrong_code`; add `wrong_password`, `invalid_password`, `room_not_open`.
  (`too_many_attempts`, `not_in_team` stay.)
- `TeamActionBody`: `{ action: "create"; name: string; password: string } | { action: "join"; teamId: string; password: string } | { action: "leave" } | { action: "set_password"; password: string }`.
- `TeamActionResult`: `FlowResult<{ teamId: string; projectId: string; deleted?: boolean }>` (no `teamCode`).
- `RoomSummary`: add `open: boolean`.
- `UseFlowActionsResult`: `createTeam(name, password)`, `joinTeam(teamId, password)`, `leaveTeam()`, `setRoomPassword(password)`.
- `AdminTeamRow`: remove `teamCode`, add `passwordSet: boolean`. `AdminTeamDetail.team`: drop `teamCode`, add `passwordSet`.
- `AdminErrorCode`: add `invalid_password`. `UseAdminActionsResult`: add `resetRoomPassword(teamId, password): Promise<AdminResult>`.
- Exports (`src/lib/admin/export*.ts`) and any view that printed `teamCode` drop that column.

## Migration v2 (`scripts/migrate-numeric-codes.mjs`, A updates it; the Team Lead applies it)

Dry run by default, `--apply` writes, idempotent. Workshops: new unique 6-digit join code for every workshop still on
a letter code (create `joinCodes/{new}`, delete `joinCodes/{old}`, keep `previousJoinCode`). Teams: set
`passwordSet: false`, keep the old code as `previousTeamCode` (for the record, never shown), delete every
`teamCodes/*` doc; (re)build `roomSummaries/{workshopId}` (with `open: false` for those rooms).

**Decision for existing teams (user asked me to choose): the members are asked, and the admin can also set one.**
A migrated room has no password: it is marked `passwordSet: false` / `open: false`, newcomers cannot join it
(`room_not_open`, shown as "not open yet" in the list), and its current members see a banner in the team header,
"set a room password so your teammates can join", until one of them sets it. The admin can set it from the workshop
view at any time. Why: no lecturer action is needed for the rooms to work again, and a room never becomes joinable
without a password a member chose.

## Join by link (done by B in v1, keep)

`/join/[code]`, pending-join storage, `usePendingJoin`, `useStudentFlow` integration, `safeInternalPath`: unchanged.
Only the copy changes (C): the link is shown on the projector view as text, there is no QR anywhere.

## Polling (done by B in v1, keep)

`useRooms({ enabled })`: visible tab only, 15 s, nothing while disabled, one summary-doc read per refresh
(`GET /api/rooms` reads `roomSummaries/{workshopId}` plus the caller). Disabled as soon as the student is in a room.

## UI (ui-designer)

Existing look and feel (the redesign proposal is Part 2, later). Loading / Empty / Error states, RTL logical CSS,
375px, light and dark, `prefers-reduced-motion`. Strings in `he.ts`.

1. **Join workshop**: 6 digits, numeric keypad, throttle countdown. Unchanged from v1.
2. **Rooms screen** (`/team`): list (name, first names, `x/4`, lock icon; full = not tappable; `open: false` = visibly
   "not open yet" and not tappable), "New room". Tapping a room opens a password field (show/hide toggle, no browser
   autofill: `autoComplete="off"`), errors: wrong password, full, not open, throttled (countdown), closed, room gone.
   **New room** = name + password (show/hide, 4 characters minimum with inline validation) + the hint
   "Share this password with your teammates. Do not use a personal password." After creating, a short confirmation
   screen reminds them to share it and may show the password they just typed with a copy button (it lives only in
   component state, never stored or re-fetched), then continues to chat.
3. **Team header** (chat): NO code display any more. "Change room password" (new password field with the same hint and
   validation, success feedback), "Leave room" with confirm, and the "set a room password" banner while
   `passwordSet` is false.
4. **Admin workshop view (projector)**: the 6-digit join code VERY large (readable from the back of a class), the
   `/join/<code>` link in smaller text with a copy button, a full-screen button, a closed-workshop note. The code and
   link appear ONCE on the screen. NO QR, no `qrcode.react` import anywhere. Rooms table: a "password" status
   (set / not set), no code column; per room "Reset password" (admin types a new password or taps "generate", which makes a
   random 8-character one in the browser and shows it ONCE; confirm; clear errors), plus move / remove students as in v1.
5. Dev showcases (`/dev/flow`, `/dev/admin`): update every state above with mock data.

## File ownership

- **A**: `src/lib/data/**` (password.ts new; codes.ts / code-format.ts trimmed to workshop codes; teams, team-membership,
  rooms, paths, convert-team, memory-store as needed), `src/lib/flow/{actions,body,server}.ts`, `src/lib/admin/**` (views,
  access, export*, test-world) + tests, `src/app/api/**`, `firestore.rules`, `src/lib/firebase/rules.test.ts`,
  `scripts/migrate-numeric-codes.mjs`, `src/lib/types.ts` (only the changes listed above, after the Team Lead's pass).
- **B**: `src/lib/flow/client.ts`, `src/lib/hooks/**`, `src/lib/admin/client.ts`, `src/components/flow/routes.ts`
  (digits helpers) + tests.
- **C**: `src/components/**`, `src/app/(flow)/**/*Screen.tsx`, `JoinLink.tsx`, `src/app/(app)/**`, `src/app/dev/**`,
  `src/i18n/he.ts`.
- Anyone changing a file outside their list says so in the report.

## Tests

A: hashing (round trip, per-room salt differs, wrong password, malformed stored string, constant-time path, hash never in
any response / summary / team doc / export / event), password validation (3 / 4 / 64 / 65 chars, Hebrew, emoji, NFC
equivalence, trim), create / join (right, wrong, full, not open, other workshop, closed, already in a room, idempotent
member), set_password (member OK, non-member refused, works on a not-open room), admin reset (non-admin 404, too short),
throttle for rooms and workshop codes (5 wrong -> 60 s lock, doubling, cap, reset, locked requests do no hashing),
auto-delete (deletes team, project, events, `roomSecrets`, summary entry; never with a message), summary `open` flag,
migration (letter codes -> digits, teams marked `passwordSet:false`, `teamCodes` deleted, idempotent), rules (`roomSecrets`
/ `roomSummaries` / `throttles` deny reads and writes for every client, `teamCodes` block gone).
B: client parsers (no `teamCode`, `open` required), `setRoomPassword` / `resetRoomPassword`, polling gating (kept).
C: browser check on the dev showcases at 375px / desktop, light / dark, RTL, long Hebrew names; no QR text or import
left (`grep qrcode`).
QA (FULL, after C): everything above plus a security read of the server code (no password or hash in any response or log,
throttle cannot be bypassed by racing, `room_not_open` returns before hashing, no `scryptSync`), the real
`/join/<code>` signed-out edge cases, and the full automated suite.

## What is done under v1 and how it is treated

- Keep as is: workshop 6-digit codes, `joinCodes`, throttle module and its use for workshop codes, `roomSummaries`
  module (extend with `open`), `DocStore.delete`, leave + auto-delete (extend with `roomSecrets`), admin move / remove,
  `GET /api/rooms`, pending-join + `/join/[code]`, polling hook, `JoinLinkView`, join screen, Lockout countdown, rooms
  list shell, admin members UI.
- Change: everything that creates, reveals, validates or displays a 4-digit room code (teams repo, body validation,
  client parsers, `CodeInput` for rooms, `TeamCodeReveal`, team header code + copy, admin code column, mocks).
- Remove: `qrcode.react` (dependency and `JoinPanel` QR), the room-code generator and `sameCode`, `TEAM_CODE_LENGTH`.

## Implementation notes (A, v2)

- `src/lib/data/password-format.ts` (pure, client-safe) holds `normalizePassword` / `validatePassword`
  (trim, NFC, 4..64 code points; raw input over 1024 UTF-16 units is refused before normalising).
  `src/lib/data/password.ts` (server, `node:crypto`) re-exports them and adds `hashPassword` /
  `verifyPassword` / `scryptHasher` (a `PasswordHasher` interface, so tests inject a fast or counting one).
  `body.ts` imports only the pure module.
- `roomSecrets/{teamId}` is read / written by `src/lib/data/room-secrets.ts` (`createRoomPasswords`:
  `setForMember` for `set_password`, `setForTeam` for the admin route). Both hash before their
  transaction and refuse cheaply (no hashing) when the caller is not a member / the room does not exist.
- `teams.join` does the whole contract order itself, including the throttle (`room_{workshopId}_{uid}`),
  and returns `too_many_attempts` + `retryAfterSec` as a `TeamResult`. Inside the transaction it re-reads
  the secret: if the hash changed since the check (a member changed the password meanwhile) it answers
  `wrong_password`. `teams.create` refuses `already_in_team` with a cheap read before hashing.
- `parseTeamActionBody` returns `TeamActionBody | BodyError | null`; `handleFlowRoute` answers a
  `BodyError` with its own code (`invalid_password` 400) and `null` with `invalid_request`. Other fields
  are checked first, so a malformed body is `invalid_request` whatever the password.
  Admin: `parseRoomPasswordBody` in `src/lib/admin/access.ts`; `ADMIN_ERROR_STATUS.invalid_password = 400`.
- Summary: `RoomSummary.open = team.passwordSet`. A stored summary whose rows lack a boolean `open`
  (written by v1) is treated as missing and rebuilt from the teams, in the transaction or on GET.
- Codes: `generateCode(length)` became `generateJoinCode()`; `sameCode`, `TEAM_CODE_LENGTH` and the
  room-code generator are gone (`FlowDeps.random` stays for tests but rooms no longer use it).
- Migration v2: teams with no boolean `passwordSet` get `passwordSet: false`, their `teamCode` moves to
  `previousTeamCode` and the `teamCode` field is deleted (`FieldValue.delete()`; `docStoreWriter(store)`
  is the test adapter). Dry run on the real project (2026-11-26): 1 workshop code to change, 1 room
  ("Bee", 1 member) to mark not open, 1 `teamCodes` doc and 1 `joinCodes` doc to delete, 1 summary.
- Test helpers: `src/lib/data/room-fixture.ts` (rooms on the memory store with a counting hasher),
  `fakeHasher` / `WORLD_PASSWORD` in `src/lib/admin/test-world.ts`. The leak scan is
  `src/lib/flow/password-leak.test.ts` (real scrypt, every route, every doc, every log line).

## Implementation notes (B, v2)

- Student actions (`useFlowActions()` from `@/lib/hooks`): `createTeam(name, password)`,
  `joinTeam(teamId, password)`, `leaveTeam()`, `setRoomPassword(password)`. All POST `/api/team`
  with the contract bodies (built by `teamBody` in `src/lib/flow/client.ts`, typed as
  `TeamActionBody`) and resolve with `TeamActionResult` = `{ ok, teamId, projectId, deleted? }`;
  never throw. Send the password exactly as typed: the server trims + NFC-normalises it.
  `setRoomPassword` also works for a room with no password yet (the "set a room password" banner).
  The new team state (`passwordSet`) arrives through `useMyTeam()`'s listener, not the result.
- Error codes C should map (all pass through unchanged): `wrong_password`, `invalid_password`,
  `room_not_open`, `team_full`, `not_found` (room gone), `already_in_team`, `workshop_closed`,
  `no_workshop`, `not_in_team`, `too_many_attempts` (+ `retryAfterSec`, from the body or the
  `Retry-After` header, as for workshop codes). `wrong_code` no longer exists.
- `acceptFlow.rooms` refuses the WHOLE `GET /api/rooms` answer (-> `unknown`) when any row lacks a
  boolean `open`; rows keep only `id, name, firstNames, memberCount, open`. `useRooms` and the
  poller are unchanged (gating as in v1).
- Admin: `useAdminActions().resetRoomPassword(teamId, password)` -> `POST
  adminPaths.password(teamId)` (`/api/admin/teams/<id>/password`) `{ password }`, resolves
  `AdminResult` (`{ ok: true }` or `invalid_password` / `not_found` / `invalid_request` /
  `unauthorized` / `unknown`). Note `AdminErrorCode` now includes `invalid_password`, so any
  `Record<AdminErrorCode, string>` message map needs a key for it. The "generate" button
  (random 8-character password) is C's, in the browser.
- Password field helper: `passwordProblem(raw)` in `src/components/flow/routes.ts` returns
  `"too_short" | "too_long" | null` with the server's rules (it calls `validatePassword` from the
  pure `password-format.ts`, so field and route never disagree; code points, so a Hebrew letter or an
  emoji counts as one). An empty field is `"too_short"`: decide yourself whether to show that before
  the first submit. `MIN_PASSWORD_CHARS` (4) / `MAX_PASSWORD_CHARS` (64) are re-exported for the copy.
  Never import `@/lib/data/password` in client code (node:crypto).
- `routes.ts` no longer exports `TEAM_CODE_LENGTH`; `normalizeCode(raw, length)` and
  `JOIN_CODE_LENGTH` stay for the 6-digit workshop code.
