# Phase 1 contract (ui-designer <-> developer)

Source of truth for both tracks. Spec: `docs/phase-1.md`. Product background: `docs/PLAN.md`.
Types: `src/lib/types.ts` (do not edit; ask the Team Lead). Strings: `src/i18n/he.ts`.
Read the bundled Next 16 docs in `node_modules/next/dist/docs/` before using any Next API
(`cacheComponents` is on: anything reading client-only or runtime state goes inside `<Suspense>`).

## Screens and routes

| Route               | Group    | Purpose                                                                                                            |
| ------------------- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `/sign-in`          | `(auth)` | Google sign-in (emulator), product name, Hebrew tagline, animated background. Signed-in users are redirected away. |
| `/onboarding`       | `(auth)` | 5-7 slide slider, only while `onboardingCompleted` is false. Skip and Start both complete it.                      |
| `/`                 | `(app)`  | Home: greeting, "continue" card (last conversation), "start new" card, progress summary (overall ring + badges).   |
| `/chat`             | `(app)`  | New chat (conversation id generated on the client, saved on first message).                                        |
| `/chat/[id]`        | `(app)`  | Existing conversation.                                                                                             |
| `/dev/gamification` | dev only | Showcase to trigger stage progress, ring, badge unlock and celebration. `notFound()` in production.                |

`(app)` layout = app shell: right-side sidebar (new chat, conversations list with title + date, user card with
avatar/name/sign out), collapsible on desktop, drawer on mobile, top bar with the stage journey bar in chat.
Every page and component has Loading, Empty and Error states.

## Components (ui-designer owns, props-driven, no Firebase imports)

- `ui/`: Button, IconButton (aria-label required), Avatar, Tooltip, Skeleton, EmptyState, ErrorState
- `auth/`: SignInCard, AnimatedBackground
- `onboarding/`: OnboardingSlider, Slide, slide illustrations (inline SVG/shapes, no external images)
- `shell/`: Sidebar, ConversationList, UserCard, Drawer, TopBar, ThemeToggle
- `home/`: Greeting, ContinueCard, StartNewCard, ProgressSummary
- `chat/`: MessageList, MessageBubble, MarkdownBody (react-markdown + remark-gfm, no raw HTML), Composer, TypingIndicator, ErrorRetry
- `gamification/`: StageJourneyBar, ProgressRing, BadgeGrid, BadgeUnlock, Celebration

Pages are thin: they call hooks from `@/lib/hooks` and pass data to components.

Chat UI behavior: bubbles for student/companion with timestamps and a companion avatar; composer = auto-growing textarea,
Enter sends, Shift+Enter newline, disabled while streaming; typing indicator before the first token; stop button while
streaming; inline error with "retry"; auto-scroll that does not fight the user when they scroll up.
Onboarding: swipe/drag on touch, arrows + dots on desktop, keyboard navigation, Skip and Start.
Stage journey bar: 6 steps, current highlighted, completed filled, animated progress, tooltip with stage name and role (roles: see `docs/PLAN.md`, "المراحل الستة").

## Hooks (developer implements; single import point `@/lib/hooks`)

Signatures are in `src/lib/types.ts`: `useAuth`, `useConversations`, `useConversation(id)`, `useChat(conversationId)`.

- During the parallel phase the ui-designer creates a stub `src/lib/hooks/index.ts` that re-exports mock hooks from
  `src/lib/mock/` (mock data matching the types, including a streaming simulation and a failing send). On merge the
  developer's real `src/lib/hooks/index.ts` replaces the stub; the Team Lead resolves that conflict by taking the real one.
- `useChat.send` creates the message id on the client, posts to `/api/chat`, parses the NDJSON stream, keeps the student
  message in `messages` on failure (`status: "failed"`), and `retry` resends the same `messageId`.

## Data (developer owns): Firestore emulator, temporary structure

- `users/{uid}`: displayName, email, photoURL, onboardingCompleted, createdAt, stats.studentMessages, badges.{id}.unlockedAt
- `users/{uid}/conversations/{id}`: title, createdAt, updatedAt, messageCount, stage ("empathy" default), completedStages[], xp
- `users/{uid}/conversations/{id}/messages/{id}`: role, text, createdAt, status
- Everything goes through `src/lib/data/` (users.ts, conversations.ts, messages.ts) so Phase 2 can move to teams/projects.
- Client SDK: read via snapshot listeners, plus creating its own `users/{uid}` and setting `onboardingCompleted`. All other writes: server (Admin SDK).
- Rules: `firestore.rules` (drafted by the Team Lead; developer may tighten).

## `/api/chat` (developer owns)

POST, Node runtime, never cached. Headers: `Authorization: Bearer <Firebase ID token>`. Body: `ChatRequestBody`.
Response: `application/x-ndjson`, one `ChatStreamEvent` per line. Pre-stream failures (bad token, bad body) return a JSON
`{ "type": "error", "code": ... }` with a matching HTTP status.

1. Verify token (Admin), validate body (non-empty text, max 4000 chars).
2. If the conversation does not exist, create it (title = first ~40 chars of the text, no LLM). Upsert the student message by `messageId`.
3. Load last 20 messages + `prompts/base.md`, stream Gemini (`@google/genai`, model from `GEMINI_MODEL`, key from `GEMINI_API_KEY`).
   Called ONLY here. `GEMINI_FAKE=1` swaps in a deterministic fake provider (with a trigger text that forces an error, for QA).
4. Retry transient errors (429, 5xx, network) up to 3 times with backoff 1s, 2s, 4s, only before the first token (`src/lib/retry.ts`).
5. On client abort: stop Gemini, save the partial companion text with `status: "stopped"`. On error: do not save a companion message; the student message stays.
6. After a complete reply: update `stats.studentMessages`, evaluate badge rules (first message -> `first-answer`, 10 messages -> `ten-messages`),
   update conversation `xp`, `updatedAt`, `messageCount`; return them in the `done` event.
7. Never return the API key or raw errors; map to `ChatErrorCode`. Log details server-side only.

XP placeholder (replaced in Phase 2 by reflection quality): per student message, 10 XP if >= 12 words, else 3; cap 100 per conversation.

## Firebase wiring (developer)

Client (`src/lib/firebase/client.ts`) connects to the Auth/Firestore emulators when `NEXT_PUBLIC_USE_EMULATORS=true`.
Admin (`src/lib/firebase/admin.ts`, server only) uses `FIREBASE_AUTH_EMULATOR_HOST` / `FIRESTORE_EMULATOR_HOST` and project `demo-design-thinking-agent`.
Env names are in `.env.local.example`. Sign-in uses `signInWithPopup(GoogleAuthProvider)`; first sign-in creates `users/{uid}`.
Route guards are client-side (no cookies or `proxy.ts` in this phase).

## Design and RTL (ui-designer)

Tokens in Tailwind theme CSS (`src/app/globals.css`): palette (light + dark), Hebrew-friendly fonts via `next/font/google`, spacing, radii,
shadows, per-stage colors. Warm, playful, not childish. Light/dark via `data-theme` with an inline pre-hydration script.
Logical CSS only (`ms-*`, `ps-*`, `start-*`, `text-start`, ...); flip directional icons and slide/drawer/progress animation direction for RTL.
`dir="auto"` / `<bdi>` for user text and English terms. Framer Motion presets in one file (`src/components/motion.ts`), durations mostly 150-400ms,
everything respects `prefers-reduced-motion` (`MotionConfig reducedMotion="user"` plus a CSS media query for non-Framer animation).
Accessibility: keyboard navigation, visible focus, aria-labels on icon buttons, AA contrast. Works from 375px up.
Gamification copy and design reward thinking, not volume. No leaderboards.

## File ownership

- **ui-designer**: `src/components/**`, `src/app/**` except `src/app/api/**`, `src/app/globals.css`, `src/i18n/he.ts` (except `errors`), `src/lib/mock/**`, the stub `src/lib/hooks/index.ts`.
- **developer**: `src/lib/**` except `src/lib/types.ts`, `src/lib/mock/**` and the stub hooks index; `src/app/api/**`, `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json`, `scripts/**`, `prompts/**`, all `*.test.ts`, `he.errors`.
- **Team Lead**: `package.json`, configs, `docs/**`, `CLAUDE.md`, `README.md`, `src/lib/types.ts`, `.env.local.example`, merges.

Need a change outside your files or to the contract? Stop and tell the Team Lead. Adding a dependency requires approval.

## Tests (developer)

Vitest: message repository (against an in-memory fake of the data interface), title generation, retry helper, badge/XP rules.
Do not upgrade Vitest or `@types/node` (Vitest 5 would need `@types/node` 22+; Vitest 4.1.x is pinned on purpose).
