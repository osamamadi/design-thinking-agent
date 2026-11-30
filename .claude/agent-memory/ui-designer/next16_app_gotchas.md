---
name: next16-app-gotchas
description: Next 16 cacheComponents pitfalls and local visual-QA setup found while building the Design Thinking Agent UI
metadata:
  type: project
---

- With cacheComponents, a layout that renders a skeleton INSTEAD of `children` triggers dev error "Could not validate that a segment ... has instant navigation (dropped segment)". Always render children; hide them (`hidden`/`contents` wrapper) until auth resolves.
- usePathname/useParams under a dynamic route need a Suspense boundary; (app)/layout wraps AppFrame in Suspense.
- Dev server HMR can serve stale server modules -> fake hydration mismatches; restart before trusting them. Stopping the background shell does not kill node on Windows: find the PID on the port and stop it.
- Visual QA: no Playwright in the project; a playwright-core exists under the global n8n install (`npm root -g`/n8n/node_modules/playwright-core) and works with system Chrome via executablePath. Keep scripts in the scratchpad, never add deps.

- Playwright on the /dev labs: `getByLabel(..., {exact:true})` fails for selects wrapped in their <label>; use `label:has-text("X") select`. The /dev lab toolbars must sit below z-40, or they cover modal sheets in screenshots. Panel views need a tall viewport (the labs scroll an inner div, so fullPage captures only the viewport).
- `Date.now()` (incl. relativeDay() default arg) evaluated during render of a prerendered client page logs "unstable value Date.now()" (cacheComponents). Use fixed mock times; put clock reads in a child that only mounts when shown.
- Never run `prettier --write` on whole folders here: it rewrites CRLF working copies to LF and dirties every file. Format only the files you changed (if it happens, `git checkout -- <file>` per file; a piped while-loop failed silently once).

- Next 16 allows only ONE `next dev` per project dir: a second one on another port exits ("Another next dev server is already running", prints the PID/port). If a teammate's server for this dir is up, use its port and do not kill it.

- Worktree dev server: a node_modules JUNCTION to the main install breaks Turbopack ("Could not find the Next.js package": realpath outside root), and `--webpack` boots but has NO Tailwind (Tailwind runs only as the `@tailwindcss/turbopack` loader in next.config.ts, no PostCSS config). What worked: `robocopy <main>\node_modules <worktree>\node_modules /E /MT:32` (~1 min, gitignored), then plain `npx next dev -p 3100`.
- Intl.RelativeTimeFormat("he") words differ between Node and Chrome ("לפני שעתיים (2)") -> hydration mismatch; render relative times only after mount (useSyncExternalStore server snapshot 0).

- sr-only spans (position:absolute) inside an overflow-x scroller escape it when the scroller is not positioned; under a `backdrop-blur` header they widened the whole page (blank 375 screenshot, scrollWidth 775). Give scrollers `relative`.
- `<bdi dir="ltr"><kbd>` around key names fixes scrambled "Enter ... Shift+Enter" hints in RTL; one Hebrew string with Latin keys does not.

- The Write tool turns ` `/` ` (and some control escapes) inside source text into the literal characters -> "Unterminated regular expression". After writing such regexes, re-escape with a scratch node script (iterate code points, rewrite as \uXXXX).
- eslint `react-hooks/static-components` flags `const Icon = pick(c); <Icon/>`; use `createElement(pick(c), props)`.
- Worktree dev server has no .env.local (never read it): the root AuthProvider throws auth/invalid-api-key and every page errors. Start `next dev` with dummy NEXT_PUBLIC_FIREBASE_* values (project id demo-dta) to view /dev labs. The built-in browser pane CAN open localhost here. Theme in labs follows the ThemeToggle (data-theme), not emulated prefers-color-scheme.
- Never edit CRLF files with PowerShell Get/Set-Content -Raw replace: multi-line matches fail and PS 5.1 `-Encoding utf8` adds a BOM. Use the Edit tool.
- eslint react-hooks/set-state-in-effect: sync state to a changing prop by "adjust during render" (`const [seen,setSeen]=useState(prop); if (prop!==seen){setSeen(prop); setX(...)}`).

**Why:** cost real time in Phase 1. **How to apply:** check these first when a page errors in dev or screenshots are needed. Related: [[design-tokens-workshop-wall]].
