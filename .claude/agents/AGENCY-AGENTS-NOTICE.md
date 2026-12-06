# Agency Agents (third-party)

The `engineering-*`, `design-*` and `marketing-*` agent files in this folder come from
[msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) at commit `dca2ec4`,
installed with `scripts/install.sh --tool claude-code --division engineering,design,marketing`.

They are distributed under the MIT License (see `AGENCY-AGENTS-LICENSE`).
`engineering-rapid-prototyper.md` was left out because this repo already has `rapid-prototyper.md`.

To update: re-run the upstream installer with `--path .claude/agents` and review the diff.
