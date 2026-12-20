# Contributing

Start with [MOA responsibilities](docs/moa-architecture.md), the [code architecture and data model](docs/architecture.md), and the [tool contract](docs/tool-api.md). Preserve the Coordinator's existing judgment; do not add task-specific routing gates or human read/ack machinery.

## Local setup

Use Node 24.9+, npm and Git. MoA+ v0.3.4 supports the explicit DSH 0.2.1-rc.3 profile in this checkout (22 native packages across 50 file paths) and the separately audited DSH 0.2.2-rc.1 / Desktop Next profile. See docs/native-compatibility.md for exact runtime and platform requirements. The published v0.2.0 runtime used 19 packages / 43 paths; v0.1.23 used three earlier extensions. Do not mix a plugin branch with an older runtime.

```sh
npm ci
node scripts/apply-native-compat.mjs --dry-run
node scripts/apply-native-compat.mjs --backup "$PWD/.superpowers/native-backup"
```

These commands modify only this checkout's native dependencies. They do not modify your installed DSH application. Read [compatibility](docs/compatibility.md) before preparing a separate runtime. Do not broaden or silently apply core patches. Additional native changes need a separately reviewed contract and exact runtime/declaration hashes in the manifest; see `docs/native-moa-contract.md` and `docs/native-moa-residency-contract.md`.

## Make a focused change

Submit changes from a branch through a pull request. `main` requires the GitHub Actions launcher checks on macOS and Linux, an up-to-date branch, and resolved review conversations. These rules also apply to administrators; force pushes and branch deletion are disabled. A separate approving reviewer is not required.

Edit `packages/project-mode/src`; generated `lib` artifacts are committed for Git installation. Build to regenerate them. Keep plugin state schemas separate from public view types, and keep execution state owned by DSH.

Role instructions live in `host/prompts/`. The six model-facing tools live in `host/moa/tools.ts`. Message routing and recovery belong in `messages.ts`, Agent controls in `agents.ts`, and durable result delivery in `host/completion-outbox.ts`. Let the Coordinator decide when another Worker should check a claim.

For behavior changes, add a regression covering a meaningful native or UI boundary, and run the relevant checks. Start with a focused test; before releasing, run the full integration and package checks:

```sh
npm test -- --maxWorkers=1
npm run typecheck
npm run test:native-contract
npm run test:launcher
npm run verify:package
```

The single-worker command is useful on a busy machine because several native integration fixtures use short bounded waits. Do not increase production timeouts or weaken assertions merely to conceal a failing test. For packaging changes, also run `npm run verify:package -- --git-ref=<commit-sha>` from a clean committed checkout; it checks actual Git installation and clean-checkout `npm ci` in addition to npm/forwarder artifacts.

`npm test` runs the production build first; the build also runs release preparation. There is no install/prepare lifecycle hook that patches a consumer's runtime.

## Test map

| Concern | Directory or entry point |
| --- | --- |
| Coordination tools, delegation, source permissions, delivery, Stop, restart and Worker history | `tests/host/` |
| Worker capsules, steering, conversations and timeline | `tests/client/` |
| Native registration, permission boundaries, attachment handling, job transfer and automatic results | `tests/native-contract/` |
| Bundle and native service discovery | `tests/integration/` |
| Installation into fresh consumers | `scripts/verify-package.mjs` |
| Isolated runtime preparation, ownership, retry and diagnostics | `tests/launcher/` |
| Native profiles, protected records, process cleanup and platform-specific behavior | `tests/compat/` |

For a coordination change, inspect the actual model tool list and the final native message. Cover both a direct answer and a task that delegates work. If the Coordinator requests a second opinion, check the visible Worker assignment and its report.

Use [manual verification](docs/manual-verification.md) for real application changes. `tests/application/acceptance-provider` is a scripted model adapter, not proof of natural delegation quality. Do not send test prompts to an existing personal conversation.

## Documentation and releases

Keep README installation claims consistent with the compatibility helper. Keep current release capabilities separate from the historical v0.1.23 media and installation instructions. A version bump must be accompanied by a matching tag and release assets. Update Tool API for transport changes and the architecture guide for ownership changes. Preserve published tags/assets; prepare a new release for runtime changes.

The optional first-run launcher lives in `scripts/project-mode.mjs`; its exact native dependency template and lockfile live in `runtime/rc3`. Keep preparation explicit, reuse the existing compatibility manifest, and verify setup in a new directory. Never use an existing personal profile as an installation fixture. The launcher CI exercises macOS and Linux; a full Windows installation has not been verified.

The updated rc.2 Desktop Next profile separately implements protected Windows
nonpersistent PowerShell/Bash execution, using existing regular records, the
native filesystem owner and Windows Job exit. Run its OS regressions against a
disposable matching runtime with `MOA_COMPAT_MODULES`; use only newly owned
temporary directories for ACL tests. Keep the `partial` enforcement label and
refuse unsupported policies or lifecycle owners. Persistent PTY, PTC and the
experimental command consumers do not gain that lease automatically. The rc.3
runtime has only compatible optional declarations, not this Windows lease
implementation. Do not generalize a scripted OS check into full-preset or
real-model acceptance.

Keep contributions free of credentials, profiles, personal paths, conversations, private screenshots and raw application logs. Do not commit `.superpowers`, `node_modules` or consumer tarballs. Include the MIT license and third-party notices with redistributed bundles.
