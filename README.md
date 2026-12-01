# Configuration independent acceptance

Candidate-only acceptance branch. Consumes the exact proposed Configuration commit `ccfd48006d0e523d7e6a36f8f5e3081b435bcea6` through its public contract, never private files. Do not merge this branch with the candidate pin. This is a loopback-only synthetic IAM fixture with a real, dedicated PostgreSQL owner; it is not proof of production IAM integration.

## Windows prerequisites

From the Infrastructure repository, start Docker Desktop and verify the current development consumer contract. Provision `configuration_test` once:

```powershell
.\scripts\verify-desktop-consumer-contract.ps1
.\scripts\new-desktop-database-owner.ps1 -Owner configuration_test
```

If the owner already exists, retain its protected material; do not recreate it. A separately scoped second owner must exist for cross-owner denial. No bootstrap credentials are used by these tests.

From this repository, using the baseline adopted from application-test-template at `f16390b00420455683aa1a27c0f53a18d8b28182` (see `toolchain.json`), generate and review the initial lockfile (not fabricated by the assistant):

```powershell
pnpm install --no-frozen-lockfile
if (-not (Select-String -Path pnpm-lock.yaml -SimpleMatch 'ccfd48006d0e523d7e6a36f8f5e3081b435bcea6')) { throw 'Candidate not resolved' }
pnpm toolchain:verify
pnpm typecheck
pnpm db:migrate
pnpm test:postgres
pnpm build
```

Initialise the Git-ignored local session file once; the server and acceptance commands load the same token automatically. Clear any old environment override in each terminal. In terminal 1:

```powershell
Remove-Item Env:CONFIGURATION_TEST_TOKEN -ErrorAction SilentlyContinue
pnpm dev:session
pnpm dev
```

Terminal 2, after the server is available at http://127.0.0.1:3108:

```powershell
Remove-Item Env:CONFIGURATION_TEST_TOKEN -ErrorAction SilentlyContinue
$env:PLAYWRIGHT_BROWSERS_PATH = '0'
pnpm test:browser:install
pnpm test:http
pnpm test:browser
```

Test identities are deliberately synthetic and restricted to this host. Never deploy this application or expose its port externally. Only the migration script reads migration credentials. The host and tests read runtime credentials; the protected files never enter the repository.

## Evidence required before approval

- DB-01: real scoped migration, runtime privilege checks, cross-owner denial, application tenant denial, owner-level logical/PITR recovery and restart persistence. The current suites cover only a subset; record separate recovery and restart evidence. Record the applied Tagline and its change history, stop the host, restart the Docker Desktop backend without deleting volumes, restart the host and verify the same value and history before running mutating tests again.
- Composition: candidate identity and reproducible lockfile; type/build checks; review the measured integration budget.
- HTTP and browser: declaration evidence and effective revision metadata, protected changes, own-request denial, stale digest, persisted settings, independent approval, keyboard and both presentation modes. Automated axe is not complete WCAG acceptance.
- After Configuration approval/merge, resolve accepted master, regenerate lockfile, repeat affected tests, then submit acceptance for approval. No template integration before the owner approves.
