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
- **Fewer components**: the chat header lost the progress ring and the big journey bar (one stage
  signal: a stage chip + six tiny notes). The admin workshop page splits into three folder tabs
  (teams / join / export) so one big thing is on screen at a time.
- Drifting sticky notes (the login background) only on the student flow screens (join, rooms);
  working screens (chat, admin) keep only the dot grid, so they stay calm.

## Tokens (`src/app/dev/redesign/redesign.css`, scoped to `.rd`)

The base palette is unchanged from `globals.css` (paper, surface, ink, muted, indigo primary,
post-it yellow, six stage colours). New tokens:

| Token | Light | Dark | Use |
|---|---|---|---|
| `--rd-tape` | `rgb(234 226 200 / .86)` | `rgb(255 255 255 / .14)` | masking tape (`.rd-tape`) |
| `--rd-tape-edge` | `rgb(31 27 46 / .10)` | `rgb(0 0 0 / .30)` | tape outline |
| `--rd-pin` | `#4433cc` | `#9488ff` | push-pin head = a taken seat (`.rd-pin`) |
| `--rd-pin-shine` | `rgb(255 255 255 / .6)` | `rgb(255 255 255 / .45)` | pin highlight |
| `--rd-note-edge` | `#d9ae1e` | `#b88f0c` | lower edge of a yellow post-it (`.rd-note`) |
| `--rd-card-rule` | `#4433cc` | `#9488ff` | top edge of the companion's card (`.rd-card`) |
| `--rd-scrim` | `rgb(31 27 46 / .42)` | `rgb(0 0 0 / .6)` | bottom-sheet scrim |
| `--rd-slab` / `--rd-on-slab` | `#1f1b2e` / `#fdfcf8` | `#f1eff7` / `#14121c` | projector code slab |
| `--rd-icon-note/-edge/-fold/-mark` | `#ffd84d` `#b8860b` `#e9b824` `#4433cc` | same | proposed tab icon |
| `--rd-chrome-*` | browser strip colours | (fixed) | icon page only: fake light + dark browser |

Type scale inside `.rd` (overrides Tailwind's `--text-*`): xs 14, sm 16, base 18, lg 20.8,
xl 25.6, 2xl 32, 3xl 40, 4xl 52px. Font stays Rubik (Hebrew + Arabic + Latin).

Classes: `.rd-dots` (wall grid), `.rd-note`, `.rd-tape`, `.rd-pin`, `.rd-card`, `.rd-tilt-a/b/c`
(static tilts, not motion), `.rd-field` (56px input), `.rd-scrim`.

## Reused vs new

- **Reused unchanged**: `AnimatedBackground` (login wall), `Logo`, `ThemeToggle`, `Avatar`,
  `Skeleton`/`LoadingRegion`, `MarkdownBody`, `stageTone`, `textDir`, `ago`/`clock`/`longDate`,
  `page` motion preset, all `he.*` keys of the real screens, the dev mocks of `/dev/flow`,
  `/dev/artifacts`.
- **New** (`src/components/redesign/`): `Frame` (Wall, BrandBar, Sheet, Title, Lede), `BigButton`,
  `States` (RdLoading / RdEmpty / RdError), `StageTicks` + `StageChip`, `TabIcon`;
  `join/` (StepNotes, CodeNote, JoinCode, JoinFound), `rooms/` (RoomsBoard, RoomItem, Seats,
  PasswordInput, CreateRoom), `chat/` (ChatTop, Bubble, Composer, WorkPanel, WorkBoard, WorkIdeas),
  `admin/` (FolderTabs, TeamList, JoinSlab, WorkshopHead + ExportList).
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
  seats as pins; "new room" becomes the dashed slot at the end of the list.
- `flow/RoomPasswordEntry.tsx`, `CreateRoomForm.tsx`, `team/PasswordField.tsx`: 56px fields
  (`.rd-field`), 56px buttons; logic unchanged.
- `chat/ChatHeader.tsx`, `StageStrip.tsx`, `TeamBadge.tsx`: two rows (team + our-work toggle; stage
  chip + six notes). ProgressRing and StageJourneyBar leave the chat header.
- `chat/MessageBubble.tsx`: companion = card with the indigo top edge + "המלווה" label above it;
  mine = pale post-it with note shadow; teammates unchanged in place, bigger text.
- `chat/Composer.tsx`: one wide box with a 56px send button.
- `artifacts/WorkPanel.tsx`, `ArtifactsBoard.tsx`: panel 21/26/28rem (md/lg/xl), dotted paper;
  chosen idea moves to the top; ratings as a list with 3-bar meters instead of the 2x2 matrix.
- `admin/WorkshopView.tsx`, `JoinPanel.tsx`, `TeamsTable.tsx`, `Tabs.tsx`: workshop name as a
  40-52px title; folder tabs (teams / join / export); taped code slab; teams table with stage chip +
  six notes, password "not set" in define ink with a key. (Per-row move/remove and reset controls
  are not in the mock: keep them, styled as the row toggles of the real table.)
- `src/app/icon.svg`: replace with the post-it icon (`TabIcon`), colours from `--rd-icon-*`.

## Checks done (dev server, Chrome via playwright-core)

375 / 768 / 1280, light + dark, every page and every dev-bar state; no horizontal scroll; console
clean (the only warning is framer-motion's own "Reduced Motion enabled" note under reduced motion);
reduced motion: sheets still appear (opacity only), drifting notes stop. Keyboard: focus ring
visible on rows, tabs (arrow keys follow RTL), fields, buttons.
