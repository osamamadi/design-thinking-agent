# Redesign contract (look only) - mock pages first

Status: step 1 of 3 (mocks under `/dev/redesign`). Nothing on a real screen changes until the
lecturer approves the mocks. Then the same look is applied to the real screens (separate contract
section "Phase B", filled in after approval).

## Goal

The current look is not liked. Redesign it: warm, playful but not childish, a "workshop wall" feel,
large readable text, few big components, nothing crowded. Hebrew RTL, laptop (1280) and phone (375),
light and dark, accessible (WCAG AA, visible focus, 44px touch targets, reduced motion).

## Style reference (do not touch it)

The Google login page is the reference and must stay byte-for-byte unchanged:
`src/app/(auth)/sign-in/SignInScreen.tsx`, `src/components/auth/SignInCard.tsx`,
`src/components/auth/AnimatedBackground.tsx`. Read them and carry over what makes them good:
one big rounded card (`rounded-xl`, `border-line`, `shadow-3`), the brand mark above a very large bold
title, a calm lede, ONE obvious button, generous padding, a few big drifting sticky notes in the six
stage colours as the only decoration. Fewer, bigger things; more air; bigger type.

Skills to use: `frontend-design` (main), `theme-factory` for inspiration only. We follow the login
page, NOT a ready-made theme. Do not copy a theme-factory palette or font.

## Mock pages (all NEW, all on fake data)

| Route | Shows | Real screen it stands in for |
|---|---|---|
| `/dev/redesign` | index with links + theme toggle | - |
| `/dev/redesign/join` | join a workshop: 6-digit code entry, a "found workshop" confirm step | `components/flow/JoinWorkshopForm.tsx`, `FlowFrame.tsx`, `CodeInput.tsx` |
| `/dev/redesign/rooms` | rooms list (open, full, not-open-yet rows), tap a locked row -> password entry inline, "create a room" | `components/flow/RoomsView.tsx`, `RoomRow.tsx`, `RoomPasswordEntry.tsx`, `CreateRoomForm.tsx` |
| `/dev/redesign/chat` | team chat (header, stage strip, messages: companion + me + teammate, composer) WITH the "העבודה שלנו" (Our Work) panel: side panel from md, bottom sheet below md | `components/chat/*`, `components/artifacts/*` |
| `/dev/redesign/admin` | admin workshop view: workshop header + join code panel, teams table with stage tags + password column, tabs | `components/admin/WorkshopView.tsx`, `JoinPanel.tsx`, `TeamsTable.tsx`, `Tabs.tsx` |
| `/dev/redesign/icon` | the new tab icon in a fake browser tab, light and dark, 16/32/64px | `src/app/icon.svg` |

Each of the first five pages has a small state switcher (Default / Loading / Empty / Error) in a
dev-only bar (not part of the design) so every state can be seen and screenshotted. `chat` also has
a switch for the Our Work panel open/closed. Pages follow the page theme toggle (`ThemeToggle`).

### Fake data (use exactly this; fixed timestamps, no `Date.now()` in render)

- Workshop name: `אוקולוגיה חשיבה עיצובית תשפ"ז א` (Hebrew, contains a quote mark; must render in the
  right order, RTL, and be visible on `join` (found step), `rooms` (header) and `admin` (header + projector panel)).
  Wrap with `<bdi>` / `textDir()` from `components/ui/bidi.ts`.
- Join code: `911670` (6 digits, shown LTR, grouped 3+3).
- Rooms: "הנווטים" (3/4, open), "Design Squad" (LTR name, 4/4, full), "הצוות של מחלקת הנדסת תעשייה וניהול, קבוצה ב׳" (long name, 1/4,
  not open yet: no password), "Bee" (1/4, not open yet), "נורות" (2/4, open).
- Members: reuse `MEMBERS` in `src/app/dev/flow/mocks.ts` (import or copy; do not edit that file).
- Chat + Our Work data shapes: `src/lib/types.ts`; reuse `src/app/dev/flow/mocks.ts` and
  `src/app/dev/artifacts/mocks.ts` where they fit. Our Work shows: persona, problem/HMW, ideas (team
  post-its + companion cards), a chosen idea, ratings.
- Admin: reuse shapes from `src/app/dev/admin/mocks.ts`; 5 teams in different stages, one with a long
  Hebrew name, one LTR name.

## Rules (all from CLAUDE.md, restated)

- Look only. No logic, routes, data or API changes. Mocks take props/mock data and call no server.
- All UI strings from `src/i18n/he.ts`. Mock-only strings (page titles of the dev bar, fake content)
  stay inside `src/app/dev/redesign/`. Reuse existing `he.*` keys wherever the real screen has the text.
  If a needed key does not exist, add it under a new `he.redesign` group at the END of `he.ts` (that is
  the only edit allowed in `he.ts`).
- Logical CSS only (`ms-*`, `ps-*`, `start-*`, `text-start`, never `ml/mr/left/right`). Flip directional icons.
  `<bdi>`/`textDir()` for mixed text. Codes and passwords are LTR.
- Light + dark, from 375px up, `prefers-reduced-motion` respected (CSS animation, or Framer `MotionConfig reducedMotion="user"`).
- Loading, Empty and Error state for every page.
- TypeScript strict, no `any`, no file over ~250 lines. Small focused components.
- No new dependency. No version change. Do not edit anything in `prompts/`.
- Next.js 16: read `node_modules/next/dist/docs/` before using a Next API (`AGENTS.md`).
- Mock pages are dev-only: `if (process.env.NODE_ENV === "production") notFound();` like the other `/dev/*` pages.
- Do not touch `src/app/globals.css`. The redesign tokens live in a scoped file
  `src/app/dev/redesign/redesign.css` (a wrapper class `.rd`, overriding/adding CSS variables and a few
  component classes), imported only by the redesign layout. Phase B decides what moves into globals.css.
  Keep every colour as a CSS variable with a light and a dark value; text contrast >= 4.5:1 (large text >= 3:1).
- Never commit secrets or `.env*`.

## File ownership

`ui-designer` owns (creates/edits) ONLY:
- `src/app/dev/redesign/**` (pages, layout, `redesign.css`, mocks, dev bar)
- `src/components/redesign/**` (new presentational components for the mocks)
- the one allowed append to `src/i18n/he.ts` (group `he.redesign`)

Nobody edits: `src/app/(auth)/**`, `src/components/auth/**`, `src/app/globals.css`, any existing
component or screen, `src/lib/**`, `prompts/`, `src/app/icon.svg`.
`developer` is not needed in this step (no logic).
If the agent believes it must change something outside its files, it stops and tells the Team Lead.

## Deliverable of step 2 (ui-designer)

1. The six routes above, working in `npm run dev`, no console errors, `npm run typecheck`, `npm run lint` and `npm test` green.
2. A short `docs/redesign-notes.md`: the design idea in 5-8 lines, the token list (names + light/dark values), what is
   reused vs new, and what each real file would change in Phase B.
3. Self-check at 375 / 768 / 1280, light + dark, Hebrew long text, reduced motion.
4. Commit on its worktree branch. Report: files created, anything outside the list (should be nothing).

## QA level: SMOKE CHECK (qa-tester, once, on the merged result)

Does each page load, 375px not broken, console clean, RTL correct, Hebrew workshop name in the correct
order, dark mode readable. Then screenshots: laptop (1280x800) + phone (375x812), light + dark, for every
screen and state, plus the tab icon page in light and dark.

## Acceptance criteria

1. Login page files unchanged (`git diff` empty for them).
2. The four screens + icon page exist under `/dev/redesign`, on fake data.
3. Works RTL, 375px and 1280px, light and dark; AA contrast; visible focus; reduced motion respected.
4. Hebrew workshop name renders in correct order on join, rooms and admin.
5. typecheck, lint, tests green; no change outside the owned files.

---

## Update 1 (after the first review, decided by the lecturer)

### Mock changes (ui-designer, now)
1. **Admin mock gets the per-row room controls**, designed in the same look: on each team row, (a) move a member to
   another room, (b) remove a member from the room, (c) reset the room password. The real behaviour lives in
   `components/admin/RoomMembers.tsx`, `RoomPasswordReset.tsx`, `TeamsTable.tsx`, `teams-cells.tsx`; read them and
   keep every state they have: row expanded (one panel at a time: members OR password), a full target room disabled
   in the move list, destructive confirm as an inline strip (not a modal), generate-password then confirm then the new
   password shown once with a copy button, loading / error per action. Mock only: no server calls. Works at 375px
   (stacked rows) and 1280px, light + dark, RTL, keyboard (expand with Enter/Space, `aria-expanded`, focus ring).
2. **Fix `/dev/redesign/icon` clipping at 375px** (tab strips cut on the left; the grid item needs `min-w-0`).
3. Keep the "found workshop" step on `join`.
4. Skills: `frontend-design` only. Do not use `theme-factory`.

### Phase B requirements (apply to the real screens, only after the lecturer approves the mocks)
- **"Found workshop" step is kept.** It needs a logic change, so it is a `developer` task, not look-only:
  - the lookup goes through the SAME wrong-code throttle (lockout / attempt counting) as the real join call, with
    no separate or weaker path; a wrong code counts like a wrong code in the join flow;
  - it returns ONLY the workshop name (no id, no join code, no status, no member or room data, no creator);
  - joining still happens only on the confirm button, through the existing join call;
  - tests: throttle shared and enforced, response shape is exactly `{ name }`, wrong/malformed code gives the same
    generic answer as the join call, nothing else leaks (extend the existing flow tests, e.g. `password-leak.test.ts` style).
  The contract for this endpoint is written before Phase B starts (developer owns `src/app/api/**`, `src/lib/flow/**`).
- **QA for Phase B must also cover keyboard use and reduced motion** (not just the smoke check): tab order and visible
  focus on every screen, Enter/Space/Escape/arrow behaviour (admin tabs, row expanders, popovers, Our Work panel and
  sheet, password show/hide), no keyboard trap, focus returns when a panel closes; and with `prefers-reduced-motion:
  reduce` the drifting notes STOP (verify by sampling positions over time), and no other looping animation remains.
- Admin row controls (move, remove, reset password) keep their real logic unchanged in Phase B.
