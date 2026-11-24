# Phase 1 — Local foundation: auth, app shell, streaming chat, and the gamified UI

## Before you start

- A Next.js app already exists in this folder (`design-thinking-agent`). Inspect it first and
  build on it; do not create a new project.
- The full plan is in `docs/PLAN.md` (written in Arabic). Read the sections
  "الفكرة والمبادئ", "مسار الرسالة", "الـ session والذاكرة" and "الشاشات ومحاكاة stakeholders"
  before planning.
- I work on Windows. Every script and command must work in Windows (PowerShell) as well as macOS/Linux.
- Create a `CLAUDE.md` at the root with the project conventions from this prompt
  (stack, folder structure, language/RTL, code rules, "ask before adding dependencies",
  "do not edit files in prompts/ without asking"), so future sessions follow them.

## Context

The product is called **Design Thinking Agent**: a Socratic AI companion that guides student
teams through a Design Thinking workshop. It implements the "AI Companion Agent" proposed in a
published research paper (Unkelos-Shpigel et al., Media and Communication, 2026).

The agent itself (stages logic, Socratic prompts, tools) is NOT part of this phase.
This phase builds the foundation everything else will sit on, and it must feel like a
real, polished product from day one.

## Goal of this phase

A student can run the app on localhost, sign in with Google (emulated), go through a short
onboarding slider, land in a gamified home screen, open a chat, and talk to Gemini with
streamed responses. Everything runs locally. Nothing is deployed.

## Out of scope (do NOT build now)

- Deployment, Vercel, CI, production Firebase project
- Stage transitions logic, Stage Manager, Socratic prompts, function calling
- Teams, file uploads, Project Brief, wireframes, admin page, research events
  Leave clear extension points for these, but do not implement them.

## Tech stack

- Next.js (App Router) + TypeScript (strict) + Tailwind CSS
- Framer Motion for animations
- Firebase JS SDK (client) + Firebase Admin SDK (server)
- Firebase Local Emulator Suite: Auth + Firestore (no cloud project)
- Gemini via the official `@google/genai` SDK, called ONLY from a server route
- Model name read from env `GEMINI_MODEL` (never hardcoded)
- Ask me before adding any other dependency.

## Local setup requirements

- `firebase.json` + `.firebaserc` configured for emulators only
  (demo project id: `demo-design-thinking-agent`)
- Client and Admin SDK connect to emulators automatically in development
- `.env.local.example` listing every variable (GEMINI_API_KEY, GEMINI_MODEL, emulator hosts);
  `.env.local` is git-ignored
- One command to start everything: `npm run dev:all` (emulators + Next.js together, cross-platform)
- README section "Run locally" with exact steps (including prerequisites: Node 20+, Java 11+,
  firebase-tools), written for someone who has never run the project

## Language and direction

- UI language: Hebrew. All UI strings in one file (`src/i18n/he.ts`) so we can add Arabic/English later.
- Full RTL layout (`dir="rtl"`), including sidebar side, icons direction, and animations direction.
- Mixed Hebrew/English text (e.g. "Design Thinking", "Prototype") must render correctly.

## Screens and features

### 1. Sign-in screen

- Google sign-in through the Auth emulator
- Product name ("Design Thinking Agent"), one-line Hebrew tagline, subtle animated background
- Redirect signed-in users away from this page

### 2. Onboarding slider (first sign-in only)

- 5–7 slides: what the companion is, how it works (it asks more than it answers), then an
  overview of the six Design Thinking stages (Empathy, Define, Ideate-Divergent,
  Ideate-Convergent, Prototype, Test) — stages can be grouped across slides
- Swipe/drag on touch, arrows and dots on desktop, keyboard navigation
- "Skip" and "Start" buttons; remember completion in the user's Firestore doc
- Each slide has an illustration area (simple SVG/shape compositions, no external images)

### 3. App shell

- Right-side sidebar (RTL): new chat button, list of past conversations (title + date),
  user card at the bottom with avatar, name, sign out
- Collapsible sidebar; drawer behavior on mobile
- Top bar in the chat area showing the 6-stage journey (see gamification)

### 4. Home / dashboard

- Greeting, "continue your journey" card for the last conversation, "start new" card
- The user's progress summary (see gamification)

### 5. Chat

- Message list with distinct student / companion bubbles, timestamps, avatar for the companion
- Composer: auto-growing textarea, Enter to send, Shift+Enter for new line, disabled while streaming
- Streaming: the companion's answer appears token by token, with a typing indicator before the
  first token and a stop button while streaming
- Markdown rendering for companion messages (lists, bold, code) — safe rendering, no raw HTML
- Errors: a clear inline error with "retry" that resends the same message; the student's
  message is never lost
- Auto-scroll that does not fight the user when they scroll up
- Persist conversations and messages in Firestore (emulator):
  `users/{uid}`, `users/{uid}/conversations/{id}`, `.../messages/{id}`
  This structure is temporary — Phase 2 moves to teams/projects — so keep data access behind
  a small repository layer (`src/lib/data/`) to make that change easy.
- Conversation title = first ~40 characters of the first student message (no LLM call)

### 6. Server route: `/api/chat`

- Verifies the Firebase ID token (Admin SDK) on every request
- Loads the last 20 messages of the conversation from Firestore
- Uses a temporary system prompt file `prompts/base.md` with a placeholder text
  ("You are a friendly design thinking companion. Ask questions more than you answer.")
- Streams the Gemini response to the client, then saves both messages
- Retries Gemini up to 3 times with backoff (1s, 2s, 4s) on transient errors
- Never exposes the API key or raw errors to the client

## Gamification (UI shell now, real logic in later phases)

Build the components with mock/derived data now, wired so later phases only need to feed real values:

- **Stage journey bar**: 6 steps, current step highlighted, completed steps filled, animated
  progress between steps, tooltip with the stage name and its role
- **XP / progress ring**: per conversation and overall
- **Badges**: a small set of locked/unlocked badges (e.g. "First question answered",
  "Empathy explorer", "Idea storm") with an unlock animation; for now unlock 1–2 with simple rules
  (first message sent, 10 messages sent)
- **Celebration moment**: a short, tasteful animation when a badge unlocks or a stage completes
- Gamification must reward thinking, not volume — keep this in mind in the copy and design.
  No leaderboards between teams.

## Design and motion

- Use the `ui-designer` subagent for the visual direction, design tokens, and component styling.
  Before writing UI code, ask it for: color palette, typography (Hebrew-friendly fonts),
  spacing scale, radii, shadows, and per-stage colors. Put the tokens in Tailwind config.
- The look should feel like a modern learning product: warm, playful, but not childish.
- Motion with Framer Motion: page transitions, sidebar open/close, message appear,
  stage bar progress, badge unlock. Durations mostly 150–400ms.
- Respect `prefers-reduced-motion` everywhere.
- Light and dark mode.
- Responsive: works well from 375px mobile to wide desktop.
- Accessibility: keyboard navigable, visible focus, labels on icon buttons, sufficient contrast.

## Code quality

- TypeScript strict, no `any`
- Folder structure: `src/app`, `src/components`, `src/lib` (firebase, gemini, data), `src/i18n`,
  `prompts/`, `docs/`
- ESLint + Prettier configured
- A few meaningful tests (Vitest): message repository, title generation, retry helper
- Small, focused components; no file over ~250 lines

## How to work

1. Start in plan mode. Inspect the existing project and read the docs/PLAN.md sections listed above.
2. Ask me any questions you need before planning.
3. Show me the plan: file structure, components list, data model, and the order of work.
4. Wait for my approval before writing code.
5. Work in steps; after each major step tell me what to run to see it.

## Acceptance criteria

- [ ] `npm run dev:all` starts emulators and the app with no errors (on Windows too)
- [ ] I can sign in with a Google account on the Auth emulator
- [ ] First sign-in shows the onboarding slider; second sign-in skips it
- [ ] I can start a chat, see the answer stream, stop it, and retry after an error
- [ ] Conversations appear in the sidebar and survive a page refresh
- [ ] The stage bar, progress ring and badges render, animate, and one badge unlocks
- [ ] Hebrew RTL looks correct on mobile and desktop, light and dark
- [ ] Reduced-motion mode disables non-essential animations
- [ ] Tests and lint pass
- [ ] `CLAUDE.md` exists with the project conventions
- [ ] README "Run locally" works on a fresh clone
