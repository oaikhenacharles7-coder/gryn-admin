# Phase 5 release rehearsal · 11 December 2026

**Decision — hold production.** Local integration passed. The connected Cloudflare account listed only the production D1 database. A hosted rehearsal still needs isolated infrastructure. The ready state of the existing Vercel deployment says nothing about these development branches.

## Reproduce locally

Use development/phase-5-readiness in both repositories with Node 24, the admin dependencies, Playwright and Chromium installed. From the admin checkout run the following command with the browser path adjusted for your machine.

    GRYN_BACKEND_DIR=../gryn-crm-backend CHROMIUM_EXECUTABLE=/path/to/chromium node scripts/check-release.mjs

The command rebuilds the local preview output twice and exits on the first failure. The last output intentionally has optional features disabled and its API blocked. Never promote this test output. Browser tests intercept all requests, use synthetic accounts, SQLite and memory storage, and simulate external services. They do not contact real students or providers.

## Results

- 40 backend and 43 frontend tests passed with zero skips in the local test set. The backend set covers the phase suites, sync, workflow and release checks.
- Both a desktop owner and a 390px dark-mode staff browser recovered after an initial 503, a dropped work queue request, a dropped task confirmation and an interrupted Mail module download. The repeated save reused its request identifier and produced one receipt and one audit entry. Both browser scenarios also passed with optional features disabled.
- Both SQL migrations ran again without changing existing workspace records or sessions. Audit deletion remained blocked. The narrower queue projection matched dashboard access for the tested roles across three policy configurations.
- The same in-memory fixture contained 5,000 applications. Median time for 11 evaluations including JSON encoding fell from 47.2 to 6.7 ms for Owner and 38.7 to 4.5 ms for staff. The 25-row responses remained 5,765 and 5,778 bytes respectively. This measures queue processing only. Database loading, network transfer, browser rendering and real traffic are outside this timing.

## Hosted acceptance before promotion

1. Provision a separate Worker, D1, file bucket, test keys and permitted preview origin. Verify resource identifiers and ensure mail, social, scheduled delivery and other external sends are isolated. Seed synthetic data only. Never connect the development preview to the production database.
2. Apply the existing base schema, security prerequisites and phase migrations in order. Test a signed restore to a disposable target. Verify access revocation and the owner MFA recovery flow before enabling enforcement.
3. Build a fresh preview against the isolated Worker with matching frontend and backend flags documented in Phases 1–4. Check cookie and origin handling, all relevant roles, actual mobile login, interrupted saves, historical exclusions, attachments, and reminders. Check deployment logs, transferred bytes and end-to-end timings under throttling and concurrent traffic.
4. Rehearse rollback against the hosted test workspace. Disable new UI switches and rebuild before disabling the paired backend switches. Keep old assets, audit records, keys and sessions subject to existing revocations. Check that a saved task survives and that no request is applied twice.
5. Record hosted results and review the exact commits before any production approval. Stop for access leakage, duplicate writes, lost edits, failed recovery, unexpected messages or unexplained performance regressions.
