# boardcore-packs (private)

Xavier's own Boardcore packs of published games, for personal use only. Never distributed, never copied into the public `boardcore` repository (D80).

## Layout

- `boardcore/`: the Boardcore repository as a git submodule, pinned to the commit whose pack SDK, build tool and test kit these packs are written against.
- `packs/<name>/`: one pack each (`manifest.src.json`, `src/`, `test/`, `README.md`, `RULES-AUDIT.md`).
- `tools/local-packs.mjs`: writes each built pack as a pack file (`{ manifest, bundle }`) for a server's `PACKS_DIR`.

## Use

```sh
pnpm setup        # submodule, Boardcore's install and build, then this repo's install
pnpm lint         # Boardcore's lint with type information (oxlint-tsgolint): its pack rules (determinism, no module state, SDK-only imports, writes only to what the function built, read-only parameters, no chained casts), its production rules on packs/*/src (no `any`, no narrowing cast and no disable comment for the cast rule), its promise rules and the needless-cast rule on packs/*/test, and its general rules (type-only imports, no accumulating spread, kept error causes, no useless assignment)
pnpm lint:plain   # the same without type information: the stop hook's fallback where oxlint-tsgolint's binary isn't installed
pnpm check        # lint, typecheck, build every pack, run every pack's tests
pnpm packs out/   # pack files for a local server
```

To move to a newer Boardcore: `git -C boardcore fetch origin <ref> && git -C boardcore checkout <commit>`, run `pnpm setup` and `pnpm check`, compare the rules in `boardcore/.oxlintrc.json` with ours in `.oxlintrc.json` (copy any new pack rule or type-aware rule, and keep `oxlint` and `oxlint-tsgolint` at Boardcore's versions), and commit the new submodule pointer.

The type-aware rules are Boardcore's (`boardcore/docs/09-quality.md`, "Type assertions" and "Type-aware lint"). The cast rule (`typescript/no-unsafe-type-assertion`) has no exemptions: a value gets its type from a check or a decode, never from `as`, and `boardcore/no-cast-rule-disable` refuses a disable comment that names the cast rule or names no rule. `pnpm lint:plain` doesn't run the type-aware rules, so it reports a disable directive for one as unused: fix the code instead. `tsconfig.json` extends Boardcore's root config for its compiler options only (that file's project references are not inherited); `pnpm typecheck` and `pnpm lint` both read the packs' `src` and `test` through it.
