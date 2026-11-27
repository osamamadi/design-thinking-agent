# Redesign notes (step 2: mocks under `/dev/redesign`)

Contract: `docs/redesign-contract.md`. Look only, fake data, nothing on a real screen changed.

## The idea

- **One sheet on the wall.** Every screen is the login page's dotted wall plus ONE big paper sheet
  (the login card: `rounded-xl`, `border-line`, `shadow-3`, 40px padding) holding at most two or
  three big things. One obvious button per screen (56px, `text-lg`).
- **One workshop object per screen** is the playful part, never more: the join code is written on a
  taped yellow post-it; seats in a room are push pins; the workshop's name is pinned on a card; the
  companion's message is an index card with a marker-indigo top edge; the projector code is a sign
  with a strip of tape; the team's ideas are tilted post-its.
- **Bigger type everywhere**: base 18px (was 16), small text 16px (was 14). Titles 40-52px bold.
- **Fewer components**: the chat header lost the progress ring; its second row is the stage
  journey (all six Hebrew stage names, see Round 2). The admin workshop page splits into three
  folder tabs (teams / join / export) so one big thing is on screen at a time.
- Wall post-its only on the student flow screens (join, rooms), lg+ only, small and faint in the
  side margins (see Round 2); working screens (chat, admin) keep only the dot grid.

## Tokens (`src/app/dev/redesign/redesign.css`, scoped to `.rd`)

The base palette is unchanged from `globals.css` (paper, surface, ink, muted, indigo primary,
post-it yellow, six stage colours). New tokens:

| Token                                 | Light                             | Dark                     | Use                                           |
| ------------------------------------- | --------------------------------- | ------------------------ | --------------------------------------------- |
| `--rd-tape`                           | `rgb(234 226 200 / .86)`          | `rgb(255 255 255 / .14)` | masking tape (`.rd-tape`)                     |
| `--rd-tape-edge`                      | `rgb(31 27 46 / .10)`             | `rgb(0 0 0 / .30)`       | tape outline                                  |
| `--rd-pin`                            | `#4433cc`                         | `#9488ff`                | push-pin head = a taken seat (`.rd-pin`)      |
| `--rd-pin-shine`                      | `rgb(255 255 255 / .6)`           | `rgb(255 255 255 / .45)` | pin highlight                                 |
| `--rd-note-edge`                      | `#d9ae1e`                         | `#b88f0c`                | lower edge of a yellow post-it (`.rd-note`)   |
| `--rd-card-rule`                      | `#4433cc`                         | `#9488ff`                | top edge of the companion's card (`.rd-card`) |
| `--rd-scrim`                          | `rgb(31 27 46 / .42)`             | `rgb(0 0 0 / .6)`        | bottom-sheet scrim                            |
| `--rd-slab` / `--rd-on-slab`          | `#1f1b2e` / `#fdfcf8`             | `#f1eff7` / `#14121c`    | projector code slab                           |
| `--rd-card-paper`                     | `#f8f7ff`                         | `#232036`                | the companion's card paper (`.rd-card`)       |
| `--rd-wn-opacity`                     | `0.5`                             | `0.32`                   | wall post-its (`.rd-wallnote`)                |
| `--rd-icon-bubble/-bubble-dark/-mark` | `#4433cc` / `#9488ff` / `#ffd84d` | same                     | copy of `src/app/icon.svg` for the icon page  |
| `--rd-chrome-*`                       | browser strip colours             | (fixed)                  | icon page only: fake light + dark browser     |

Type scale inside `.rd` (overrides Tailwind's `--text-*`): xs 14, sm 16, base 18, lg 20.8,
xl 25.6, 2xl 32, 3xl 40, 4xl 52px. Font stays Rubik (Hebrew + Arabic + Latin).

Classes: `.rd-dots` (wall grid), `.rd-note`, `.rd-tape`, `.rd-pin`, `.rd-card`, `.rd-tilt-a/b/c`
(static tilts, not motion), `.rd-field` (56px input), `.rd-scrim`, `.rd-wallnote` (wall post-it),
`.rd-strip` (sideways-scrolling stage strip with faded ends), `.rd-kbd` (key caps in a hint).

## Reused vs new

- **Reused unchanged**: `AnimatedBackground` (login wall), `Logo`, `ThemeToggle`, `Avatar`,
  `Skeleton`/`LoadingRegion`, `MarkdownBody`, `stageTone`, `textDir`, `ago`/`clock`/`longDate`,
  `page` motion preset, all `he.*` keys of the real screens, the dev mocks of `/dev/flow`,
  `/dev/artifacts`.
- **New** (`src/components/redesign/`): `Frame` (Wall, BrandBar, Sheet, Title, Lede), `BigButton`,
  `States` (RdLoading / RdEmpty / RdError), `StageTicks` + `StageChip` (admin), `TabIcon` (BubbleIcon), `WallNotes`;
  `join/` (StepNotes, CodeNote, JoinCode, JoinFound), `rooms/` (RoomsBoard, RoomItem, Seats,
  PasswordInput, CreateRoom), `chat/` (ChatTop, StageJourney, Bubble, Composer, WorkPanel, WorkBoard, WorkIdeas),
  `admin/` (FolderTabs, TeamList, RowControls, MemberPanel, PasswordPanel, JoinSlab, WorkshopHead + ExportList).
- **New strings**: `he.redesign.join.*` (the new "found workshop" step) and
  `he.redesign.admin.tabsLabel`. Dev-bar / index text lives in `src/app/dev/redesign/strings.ts`.

## Phase B: what each real file would change

- `globals.css`: move the `.rd` tokens + type scale to `:root` / `[data-theme=dark]`, add the
  `rd-*` classes (rename without the prefix).
- `flow/FlowFrame.tsx`: wall with drifting notes, step trail as a pill of three small notes,
  the card becomes `Sheet` (shadow-3, 40px padding, larger title).
- `flow/JoinWorkshopForm.tsx` + `CodeInput.tsx`: the field moves onto the taped post-it
  (`CodeNote`), digits shown 3+3; keep `normalizeCode`, lockout, errors. NEW: a "found workshop"
  confirm step after a valid code (needs the workshop name from the join API: developer).
- `flow/RoomsView.tsx`, `RoomRow.tsx`: rows go edge to edge in the sheet, 96px tall, name `text-xl`,
  seats as pins; "new room" sits under the title, above the list.
- `flow/RoomPasswordEntry.tsx`, `CreateRoomForm.tsx`, `team/PasswordField.tsx`: 56px fields
  (`.rd-field`), 56px buttons; logic unchanged.
- `chat/ChatHeader.tsx`, `StageStrip.tsx`, `TeamBadge.tsx`: two rows (team + our-work toggle; stage
  chip + six notes). ProgressRing and StageJourneyBar leave the chat header.
- `chat/MessageBubble.tsx`: companion = card with the indigo top edge + "המלווה" label above it;
  mine = pale post-it with note shadow; teammates unchanged in place, bigger text.
- `chat/Composer.tsx`: one wide box with a 56px send button; the hint is rebuilt from
  `he.redesign.chat` parts with `<kbd>` keys in LTR isolates (he.chat.composerHint as one string
  renders scrambled in RTL).
- `artifacts/WorkPanel.tsx`, `ArtifactsBoard.tsx`: panel 21/26/28rem (md/lg/xl), dotted paper;
  chosen idea moves to the top; ratings as a list with 3-bar meters instead of the 2x2 matrix.
- `admin/WorkshopView.tsx`, `JoinPanel.tsx`, `TeamsTable.tsx`, `Tabs.tsx`: workshop name as a
  40-52px title; folder tabs (teams / join / export); taped code slab; teams table with stage chip +
  six notes (English stage name kept for lecturers), password "not set" in define ink with a key,
  persona yes/no (icon + word). Real table from xl (1280); below that the stacked rows (six
  columns do not fit at 1024). Per-row controls as in the mock (`RowControls`, `MemberPanel`,
  `PasswordPanel`), real logic of RoomMembers / RoomPasswordReset unchanged.
- `src/app/icon.svg`: unchanged (the lecturer kept the speech bubble).

## Checks done (dev server, Chrome via playwright-core)

375 / 768 / 1280, light + dark, every page and every dev-bar state; no horizontal scroll; console
clean (the only warning is framer-motion's own "Reduced Motion enabled" note under reduced motion);
reduced motion: sheets still appear (opacity only), drifting notes stop. Keyboard: focus ring
visible on rows, tabs (arrow keys follow RTL), fields, buttons.

## Round 2 (lecturer review, 2026-11-27)

Direction approved; one round of fixes:

1. **Stage journey** (`chat/StageJourney.tsx`) replaces the six tiny squares: an `<ol>` in a `<nav>`
   of six paper tabs with the Hebrew names from `he.stages[*].label`. Done = check on the stage
   tint, now = stage outline + bold + number on the stage fill + `aria-current="step"`, later =
   dashed and muted. Each tab says "step n of 6, done / current / later" to screen readers (not
   colour alone). All six fit from 1280 (the strip row is 54rem wide there); narrower, it scrolls
   sideways with faded ends and the current tab is centred on mount and on every resize (e.g. the
   work panel opening).
2. Student screens show Hebrew stage names only; `StageChip` (English included) is admin-only.
3. **Companion messages**: `CompanionAvatar` + name + time on every message, an index card on
   faint indigo paper with the indigo top edge and a lifted shadow. Student notes are flat.
4. **Composer hint**: `<kbd>` keys inside `<bdi dir="ltr">`, strings in `he.redesign.chat`. Checked
   in the browser: reads "Enter לשליחה, Shift+Enter לשורה חדשה" in the right order.
5. **Header avatars** sit side by side (gap, no overlap, no ring) with a "+n" disc for the rest.
6. **Wall post-its** (`WallNotes`, `.rd-wallnote`): 4 small notes (48-64px), opacity .5 / .32 dark,
   folded corner, soft drop shadow, lg+ only, in the side margins, 6px drift. Verified at 1280:
   no overlap with text, inside the viewport, positions identical 3s apart with reduced motion.
   The login page's `AnimatedBackground` is no longer used by the mocks (and is untouched).
7. **New room** button sits under the rooms title, above the list (visible without scrolling at
   375x812 and 1280x800); the dashed slot at the end is gone.

- **Icon page**: only the kept speech bubble (`BubbleIcon`, same paths and colours as
  `src/app/icon.svg`) in a light and a dark browser strip at 16/32/64px; post-it proposal removed;
  `min-w-0` on the grid items so 375px does not clip.
- **Admin**: per-row controls (Update 1) finished: one panel at a time, full room disabled in the
  move list, inline confirm strips (danger tint for remove), generate -> confirm -> shown once on a
  taped note with copy (copied / copy failed), loading + error per action (dev bar "action result":
  success / error), Escape or close returns focus to the toggle, `aria-expanded`, 44px targets.
  New persona column (icon + "נשמרה" / "עוד לא"), also in the stacked rows.
