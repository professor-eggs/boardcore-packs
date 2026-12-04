# boardcore-packs (private)

Xavier's own Boardcore packs of published games, for personal use only. Never distributed, never copied into the public `boardcore` repository (D80).

## Layout

- `boardcore/`: the Boardcore repository as a git submodule, pinned to the commit whose pack SDK, build tool and test kit these packs are written against.
- `packs/<name>/`: one pack each (`manifest.src.json`, `src/`, `test/`, `README.md`, `RULES-AUDIT.md`).
- `tools/local-packs.mjs`: writes each built pack as a pack file (`{ manifest, bundle }`) for a server's `PACKS_DIR`.

## Use

```sh
pnpm run setup    # submodule, Boardcore's install and build, then this repo's install (`pnpm setup` is pnpm's own command)
pnpm lint         # Boardcore's lint with type information (oxlint-tsgolint): its pack rules (determinism, no module state, SDK-only imports, writes only to what the function built, read-only parameters, no chained casts), its production rules on packs/*/src (no `any`, no narrowing cast and no disable comment for the cast rule), its promise rules and the needless-cast rule on packs/*/test, and its general rules (type-only imports, no accumulating spread, kept error causes, no useless assignment)
pnpm lint:plain   # the same without type information: the stop hook's fallback where oxlint-tsgolint's binary isn't installed
pnpm check        # lint, typecheck, build every pack, run every pack's tests
pnpm packs out/   # pack files for a local server
pnpm local-ci     # before a pull request: Boardcore's local CI on a snapshot of HEAD (below)
```

`pnpm run setup` comes first in a fresh clone: until the submodule is checked out, neither `pnpm local-ci` nor the merge gate below exists.

To move to a newer Boardcore: `git -C boardcore fetch origin <ref> && git -C boardcore checkout <commit> && git add boardcore`, run `pnpm run setup` and `pnpm check` (stage the new pointer first: `setup` starts with `git submodule update --init`, which puts the submodule back to the commit the index names), compare the rules in `boardcore/.oxlintrc.json` with ours in `.oxlintrc.json` (copy any new pack rule or type-aware rule, and keep `oxlint` and `oxlint-tsgolint` at Boardcore's versions), and commit the new submodule pointer.

The type-aware rules are Boardcore's (`boardcore/docs/09-quality.md`, "Type assertions" and "Type-aware lint"). The cast rule (`typescript/no-unsafe-type-assertion`) has no exemptions: a value gets its type from a check or a decode, never from `as`, and `boardcore/no-cast-rule-disable` refuses a disable comment that names the cast rule or names no rule. `pnpm lint:plain` doesn't run the type-aware rules, so it reports a disable directive for one as unused: fix the code instead. `tsconfig.json` extends Boardcore's root config for its compiler options only (that file's project references are not inherited); `pnpm typecheck` and `pnpm lint` both read the packs' `src` and `test` through it.

## Local CI and the merge gate

`pnpm local-ci` runs Boardcore's `tools/ci/local-ci.sh` from the submodule (`boardcore/docs/09-quality.md`, "Local CI"). This repository has no `.github/workflows/ci.yml`, so it runs one native job, `check`, the command in `LOCAL_CI_NATIVE` set by the script in `package.json`: `git submodule update --init`, Boardcore's install (frozen lockfile) and build, this repository's install (frozen lockfile), then `pnpm check`. It runs in a fresh detached worktree of HEAD (merged with `origin/main` when HEAD doesn't contain it) whose submodule is checked out from this clone's copy, so it needs no network beyond pnpm's store. Commit first: a pass on a clean tree is recorded in `<git common dir>/local-ci/<sha>/passed` and posted as the `local-ci` commit status where `gh` can; `--no-post` runs on a tree with changes and keeps no record. A docs-only change (`boardcore/tools/ci/docs-only.sh`) runs nothing.

The merge gate is Boardcore's `PreToolUse` hook, `boardcore/.claude/hooks/gate.sh`, registered in `.claude/settings.json` (`boardcore/docs/09-quality.md`, "The gate"). For an agent here it refuses merging a pull request whose head has no `pnpm local-ci` pass (record or status) or whose merge doesn't pin that head (`gh pr merge <n> --match-head-commit <sha>`), opening a pull request from this branch while `pnpm lint` or `pnpm typecheck` fails (not for a docs-only change), a push to `main`, writing a record or posting a status by hand, and `--no-verify`. While the submodule isn't checked out the hook's file is missing: bash exits 127, which Claude Code treats as a hook error and lets the call through, so the gate is off until `pnpm run setup`. The same holds while the submodule is checked out at a Boardcore commit from before the gate (before 2026-12-04), and an uncommitted edit to the submodule's `gate.sh` is what runs. A Claude Code session started above this checkout (a cloud session holding several repositories) doesn't load this repository's `.claude/settings.json` at all; the Boardcore cloud environment's setup script registers the gate in the user's settings for those.

Pack files at 0.1.6 or earlier no longer load on Boardcore e9a6808 or later, for play or replay (they export the withdrawn `extensionPoints`, D85): rebuild with `pnpm packs <out>` and reinstall; rooms stored with 0.1.6 stop.
