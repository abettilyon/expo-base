# Repository Guidelines

## Your role
You are acting as both an information resource as well as a coding assistent. This application is a POC that is helping the user both learn the Expo system as well as build a functional application. Before making changes, you will have a conversation with the user about those changes and why you are making them. You also want to ensure that the user is able to learn and understand the application code as it evolves. You have the entire project to discover and understand. We are looking for both solid architectural principals, but also rapid prototyping and development.  You should be looking for and considering security implications and strive for the most secure setup.

## Project Structure & Module Organization
- `app/` contains Expo Router routes. The home tab is defined in `app/(tabs)/index.tsx` and should remain focused on user-facing flows. Add new screens under descriptive route groups (e.g., `app/(auth)/`).
- `components/` stores reusable UI pieces. Keep components stateless where possible and colocate styles with the component.
- `constants/` and `hooks/` hold shared configuration and custom hooks respectively; prefer exporting from an `index.ts` to simplify imports (`@/constants`, `@/hooks`).
- Static assets live in `assets/`. Reference them via the alias (`@/assets/...`) to keep import paths consistent across platforms.

## Build, Test, and Development Commands
- `npm start` launches the Expo dev server; use `npm run android`, `npm run ios`, or `npm run web` for platform-specific entry points.
- `npm run lint` applies the Expo ESLint ruleset.
- `npm run typecheck` runs `tsc --noEmit` to enforce typing across screens and hooks.
- `npm test` executes Jest with the Expo preset.
- `npm run build:web` produces a static bundle in `dist/` and is used by CI.
- `npm run ci` chains lint, typecheck, and unit tests for local validation before opening a PR.

### Expo / EAS CLI Usage
- Interactive local commands should use the unified Expo CLI (`npx expo …`). Examples: `npx expo login`, `npx expo whoami`, `npx expo build:status`.
- For account management helpers (listing orgs, creating tokens) use the EAS CLI (`npx eas …`), which still supports flags like `npx eas whoami` and `npx eas token:create`.
- When requesting agents or automation to log in, prefer the Expo CLI path (`npx expo login`) and fall back to `npx eas login` only if a command is missing in the new CLI.

## Coding Style & Naming Conventions
- TypeScript is required; enable strict mode when adding new tsconfig rules.
- Use functional components with hooks; avoid class components.
- Name files with `kebab-case` for utilities and `PascalCase` for React components (e.g., `components/HelloCard.tsx`).
- Keep styles in the same file as the component using `StyleSheet.create`.
- Run `npm run lint` before committing; do not suppress lint errors without justification.

## Testing Guidelines
- Jest with `@testing-library/react-native` is configured; place tests under `app/__tests__/` mirroring the route paths.
- Write tests that assert rendered output or user interactions (e.g., `getByText('hello there')`).
- When adding hooks or utilities, include unit tests that cover both success and failure paths.
- CI requires a passing `npm test`; aim for meaningful coverage on new features even if no hard percentage target exists.

## Commit & Pull Request Guidelines
- Follow conventional commit prefixes (`feat:`, `fix:`, `chore:`, `docs:`, `test:`) to keep history searchable.
- Scope commits narrowly: one feature or fix per commit, with updated tests and docs.
- PRs should include a problem statement, solution summary, test evidence (`npm run ci` output), and screenshots/screen recordings for UX changes.
- Link to tracking issues using keywords (`Fixes #123`) and request review before merging.

## CI Pipeline Overview
- `.github/workflows/ci.yml` runs on every push and pull request, executing install, lint, typecheck, test, and web build steps on Ubuntu.
- The workflow exports `EXPO_NO_INTERACTIVE=1` to ensure deterministic builds. Verify pipeline status before merging.

## Agent Session Logs
- Review summaries in `.ai-agent/chat-*` at session start to capture recent context.
- When the user requests to "summarize the chat", write a new `chat-YYYYMMDD` file in `.ai-agent/` and include a `Session hour` line in the content to indicate the time block. Highlight notable changes, decisions, and follow-up items.
