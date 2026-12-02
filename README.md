# Configuration independent acceptance

Consumes Configuration through its public contract, never private files. The independently exercised candidate was `ccfd48006d0e523d7e6a36f8f5e3081b435bcea6`; Configuration PR #19 was squash merged at `cde435c69f85a1722eb9a1761b04aeb185533306` with only security lockfile changes relative to that candidate. Track accepted master and record actual resolutions in the committed consumer lockfile. This is a loopback-only synthetic IAM fixture with a real, dedicated PostgreSQL owner; it is not proof of production IAM integration.

## Windows prerequisites

From the Infrastructure repository, start Docker Desktop and verify the current development consumer contract. Provision `configuration_test` once:

```powershell
.\scripts\verify-desktop-consumer-contract.ps1
.\scripts\new-desktop-database-owner.ps1 -Owner configuration_test
```

If the owner already exists, retain its protected material; do not recreate it. A separately scoped second owner must exist for cross-owner denial. No bootstrap credentials are used by these tests.

From this repository, using the baseline adopted from application-test-template at `f16390b00420455683aa1a27c0f53a18d8b28182` (see `toolchain.json`), refresh and verify the consumer lockfile (the revision check below is for this adoption; use the current accepted revision for later updates):

```powershell
pnpm install --no-frozen-lockfile
if (-not (Select-String -Path pnpm-lock.yaml -SimpleMatch 'cde435c69f85a1722eb9a1761b04aeb185533306')) { throw 'Accepted Configuration revision not resolved' }
pnpm toolchain:verify
pnpm typecheck
pnpm db:migrate
pnpm test:postgres
pnpm build
```

The dev command creates the Git-ignored local session file if missing; the server and acceptance commands load the same token automatically. Clear any old environment override in each terminal. In terminal 1:

```powershell
Remove-Item Env:CONFIGURATION_TEST_TOKEN -ErrorAction SilentlyContinue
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
- Composition: accepted dependency identity and reproducible lockfile; type/build checks; review the measured integration budget.
- HTTP and browser: declaration evidence and effective revision metadata, protected changes, own-request denial, stale digest, persisted settings, independent approval, keyboard and both presentation modes. Automated axe is not complete WCAG acceptance.
- Refresh and commit the consumer lockfile after changes to accepted Configuration master; verify the resolved revision and rerun affected tests.
