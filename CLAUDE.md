@AGENTS.md

## Claude Code specifics
- The owner writes in Arabic: reply in Arabic unless asked otherwise. Code, commits and docs stay in English.
- On this Windows machine, Git Bash rewrites `/ar/...` arguments into Windows paths. Use PowerShell when passing URL paths to Node scripts.
- Start the app with `npm run dev` (or `.claude/launch.json`). Run Studio acceptance tests with `E2E_BASE_URL=http://localhost:3000 npm run test:studio`.
- Update `docs/agent-handoff.md` at the end of every hand-off.
