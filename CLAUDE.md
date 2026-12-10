@AGENTS.md

# n8n-nodes-fluentcommunity — project rules

## What this is

- n8n community node for FluentCommunity, the WordPress community, forum and course plugin by WPManageNinja. Package `n8n-nodes-fluentcommunity`, repo `otaku-solutions/n8n-nodes-fluentcommunity`, MIT.
- Target: verified community node, installable on n8n Cloud.
- Shape: one action node (`nodes/Fluentcommunity`, declarative with programmatic hooks), one polling trigger node (`nodes/FluentcommunityTrigger`), one credential (`credentials/FluentcommunityApi.credentials.ts`).
- Built from the same template as `otaku-solutions/n8n-nodes-fluentcrm`: the shared files (`credentials/`, `nodes/*/shared/`, the trigger's poller) are copied from it, not imported, because verified nodes can't have runtime dependencies. Keep them in step: a fix in one package goes to the other.

## Read first

- `AGENTS.md` and `.agents/*.md`: n8n's own guidance on nodes, credentials, properties and versioning. Not repeated here; do not edit them.
- `.claude/rules/*.md`: FluentCommunity API facts, vendor docs first, node UX, credentials and secrets, the build/lint/test gate, release and publish, branching.
- `docs/n8n-node-checklist.md`: every n8n requirement with its status in this repo. `docs/n8n/`: n8n's node docs and lint rules, copied.
- `docs/research/fluentcommunity-api.md`: the build contract. §3 is the full route inventory, §5 the gotchas, §6 the resource → operation map, §9 the items still to verify.

## Commands

`npm run dev` | `build` | `lint` | `lint:fix` | `test` | `release` (rules for each are in `.claude/rules/`).

## Work tracking

Beads (`bd`, prefix `fluentcommunity`, DoltHub `chowderr/fluentcommunity`). Start with `bd list --status in_progress`, then `bd ready`. Milestones: Foundation → MVP → Pro → Release. One draft PR per issue, stacked; Chowderr merges.
