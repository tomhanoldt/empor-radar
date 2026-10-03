# AGENTS.md

Guidance for any coding agent or contributor working in this repository.

## Language policy (always)

- **Code and documentation are always in English.** This includes code comments, identifiers,
  commit messages, log/console output, config comments, Makefile/CI comments, and everything under
  `docs/`, `README.md`, `CLAUDE.md` and this file.
- **User-facing UI strings stay German.** The app is for the girls' D-youth teams of SV Empor
  Berlin (players, coaches, parents), so every string the end user sees — in `src/template.html` and
  in the client (`src/client/app.ts`): section titles, labels, buttons, tooltips, notes — must
  remain German. Do **not** translate the UI to English.

In short: developers read English, the audience reads German. When you touch a German comment,
translate it to English; when you touch a German UI string, keep it German.

## The rest

The full contributor guide is **[CLAUDE.md](CLAUDE.md)** (golden rules, workflow, commands), with
deeper docs under **[docs/](docs/)**. Highlights:

- Docker-first, all TypeScript/Bun — no Python; one pinned Bun image; never install without asking.
- `src/template.html` (shell + data) and `src/client/` (the TypeScript client) are the editable
  sources; never hand-edit the build output `dist/index.html`.
- The shipped client is TypeScript transpiled to vanilla JS and inlined, run client-side under a
  strict CSP (everything embedded).
- Run `make check` before publishing; publish `dist/index.html` to the same artifact URL.
