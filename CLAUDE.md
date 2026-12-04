# boardcore-packs

Private packs for Boardcore. Read `boardcore/AGENTS.md` and its docs first: these packs follow the same pack contract (`boardcore/docs/11-engine-contract.md`) and rules (packs are pure, plain TypeScript, no imports beyond `@boardcore/pack-sdk`).

- Nothing here is copied into the public `boardcore` repository. Gaps a pack finds in the contract are written up there (as findings in `docs/s11-attack.md` or questions in `docs/10-questions.md`) in words, without rulebook text.
- Mechanics only: card names and numbers, no rulebook text or art.
- Every pack passes `pnpm check`, including the test kit in both adapters.
- In a fresh clone run `pnpm run setup` first (`pnpm setup` is pnpm's own command): the submodule holds the lint plugin, the build tool, `pnpm local-ci` and the merge gate.
- Run `pnpm local-ci` on the committed branch before a pull request. Boardcore's merge gate (`boardcore/.claude/hooks/gate.sh`, registered in `.claude/settings.json`) applies here as in Boardcore: no merge without a pass on the head, pinned with `--match-head-commit`; no pull request while `pnpm lint` or `pnpm typecheck` fails; no push to `main` (README "Local CI and the merge gate").
