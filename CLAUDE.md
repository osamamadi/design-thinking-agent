# Design Thinking Agent

A Socratic AI companion that guides student teams through a Design Thinking workshop
(implements the "AI Companion Agent" from Unkelos-Shpigel et al., Media and Communication, 2026).
Full product plan (Arabic): `docs/PLAN.md`. Current phase spec: `docs/phase-1.md`. Contract: `docs/phase-1-contract.md`.

Product context, rules and decisions: `docs/CONTEXT.md` (read it first). Current state: `docs/STATUS-REPORT.md`. Work in progress: `docs/must-list-contract.md`.

Read `AGENTS.md` too: this is Next.js 16 with breaking changes. Check `node_modules/next/dist/docs/` before using any Next API.

## Project context

- Stack: Next.js 16 (App Router, `cacheComponents` on) + React 19 + TypeScript strict + Tailwind CSS 4, Framer Motion,
  Firebase JS SDK (client) + Firebase Admin SDK (server), the real Firebase project `design-thinking-agent` (Auth + Firestore; the emulators in `firebase.json` are only for automated tests), Gemini via `@google/genai` called ONLY from `src/app/api/chat`.
- Run locally: `npm run dev` (against the real Firebase project and real Gemini).
- Test: `npm test` (Vitest). Lint: `npm run lint`. Types: `npm run typecheck`. Format: `npm run format`. Build: `npm run build`.
- Dev URL: app http://localhost:3000.
- Needs Node 20+. Env var names are listed in the README; values go in `.env.local` (git-ignored, never committed).
- Deployed on Vercel (https://design-thinking-agent.vercel.app, framework pinned in `vercel.json`). Env vars live in the Vercel project settings.

## Folder structure

`src/app` (routes, `api/`), `src/components` (ui, auth, onboarding, shell, home, chat, gamification),
`src/lib` (`firebase`, `gemini`, `data` repository layer, `hooks`, `gamification`, `retry.ts`, `title.ts`, `types.ts`),
`src/i18n` (all UI strings), `prompts/` (system prompts), `docs/`.

## Conventions

- UI language is Hebrew; every UI string lives in `src/i18n/he.ts` (so Arabic/English can be added later). Never hardcode UI text in components.
- Full RTL: `dir="rtl"` on `<html>`, logical CSS only (`ms-*`, `ps-*`, `start-*`, `text-start`; never `ml/mr/left/right`),
  flip directional icons and animation direction, use `<bdi>`/`dir="auto"` for mixed Hebrew/English and user text.
- TypeScript strict, no `any`. Small focused components; no file over ~250 lines.
- All Firestore access goes through `src/lib/data/` (the data model is temporary; Phase 2 moves to teams/projects).
- The Gemini model comes from `GEMINI_MODEL`, never hardcoded. The API key never reaches the client or logs; errors sent to the client are mapped codes, not raw messages.
- Every page/component has Loading, Empty and Error states. Respect `prefers-reduced-motion`. Light and dark mode. Works from 375px.
- Gamification rewards thinking, not volume. No leaderboards between teams.
- Commands and scripts must work on Windows (PowerShell) and macOS/Linux: no bash-only syntax in `package.json` scripts.

## Rules for AI sessions

- **Ask before adding any dependency.** Versions are pinned on purpose; do not upgrade existing ones (Vitest stays on 4.x because `@types/node` is 20).
- **Do not edit files in `prompts/` without asking.**
- Never commit secrets or `.env*` files.
- Out of scope until later phases: deployment, stage logic / Stage Manager, Socratic prompts, function calling, teams, uploads, Project Brief, wireframes, admin, research events. Leave extension points, do not implement.
