# Claude Code project instructions

See **[AGENTS.md](AGENTS.md)** for the actual project context — what this is, the golden rules, the
language policy, how it works, the commands, the docs index and the repo layout. That file is the
canonical, tool-agnostic source, kept useful for any agent or contributor in this repo, not just
Claude Code.

Two things worth repeating here, because they come up often:

- **Do not commit until asked; never push without asking. No `Co-Authored-By` trailer.**
- **Run `make check` before shipping** — scraper lint/typecheck/test + the SvelteKit app's
  lint/svelte-check/tests/build.
