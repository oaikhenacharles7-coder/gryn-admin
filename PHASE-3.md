# Phase 3 · Admin and staff frontend

Development only. Based on gryn-admin 4108647 and tested locally against gryn-crm-backend b317d8e (Phase 2). The student and agent app is unchanged. The release does not switch live API destinations or enable backend policies.

## What moved

The portal coordinates permission gates, navigation, forms and saves. Dashboard, admissions, visas, payments and finance, staff and daily work, and reports have separate view modules. Shared forms and table controls live in view-controls.mjs. The dashboard build preserves stylesheet order, drops duplicate links, minifies local styles, and bundles mailbox CSS with Mail. It keeps the initial shell inline so delayed secondary downloads cannot strand the main navigation.

Ten optional bundles load as needed. These cover Mail, school search, social media, quick lists, owner security, email setup, social setup, Coridr, commission reporting and application support tools. Feature loading checks that the page is still attached before mounting and allows a failed Mail download to retry. Keep previous versioned bundles available when switching deployments with long-lived tabs.

## Local and staging builds

Install the pinned dependencies and use Node 24. A normal npm run build keeps the existing API contract. For the Phase 1 and 2 feature build enable only matching backend capabilities in an isolated workspace.

| Frontend build variable | Backend prerequisite | Behaviour |
|---|---|---|
| GRYN_COMPACT_SAVES=true | Phase 1 save responses and request receipts | Sends a request ID and block hashes when a matching baseline is available. A damaged success reply triggers a read for verification. |
| GRYN_STAFF_MODULES=true | Phase 1 migration and CRM_STAFF_MODULES=true | Activity has its own route. Quick list on leads, applications, tasks and notifications reads 40 summaries at a time. |
| GRYN_SECURITY_V2=true | Phase 2 migration, signing configuration and CRM_SECURITY_V2=true | Owner settings for active sessions, sign-out and record history. MFA policy is independent and enforced by the backend. |

Quick list does not replace a full record, the initial authorised workspace, or the ordinary edit forms. The settings and history views do not store private responses in persistent browser storage. A compatibility build still uses traditional saves and legacy activity. Rebuild without the three options to revert to that contract.

Use GRYN_API_UPSTREAM for the separate staging Worker. Development previews with no isolated upstream keep the existing API block. Do not route development traffic to the live service.

## Verification

Run npm test and npm run build. For the optional browser checks, install Playwright and Chromium in the test environment. Set GRYN_BACKEND_DIR to the checked-out Phase 2 repository. CHROMIUM_EXECUTABLE can point to an existing Chromium binary. Run node scripts/test-phase-three.mjs after the feature build. For the compatibility build run the same command with GRYN_TEST_LEGACY=true.

The script intercepts browser traffic locally, uses the Worker handler with SQLite and fake bindings for workspace, activity, list, session and history requests, and substitutes provider responses for email, social media and search. It covers a 1400px owner view and 390px staff view in dark mode. No live mail, external provider calls, recipient notifications or production data are involved.

On the local feature build the initial admin HTML was 457,179 bytes vs 560,992 previously. Staff was 449,843 vs 553,529. These are uncompressed initial HTML sizes including embedded scripts and styles. They exclude the workspace response, media and optional features. They do not measure live speed. Cloud staging validation remains before rollout.
