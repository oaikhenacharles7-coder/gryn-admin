# Isolated Gryn CRM rehearsal · 11 December 2026

[Open the protected preview](https://gryn-crm-staging-cm11wswe6-oaikhenacharles7-4738.vercel.app/) with the authorised Vercel team account. Choose Open staff dashboard. The account is shared, so opening another session can replace the previous one. Use sample data only. The staging gateway blocks business writes. Controls inherited from the main app may still offer edits, which will not persist.

## Deployment boundaries

The preview uses a separate Vercel project named gryn-crm-staging with team login protection. Only preview deployments receive the sensitive STAGE_KEY. The project's initial default deployment has no key and its gateway returns 503. The preview talks only to the staging Worker. The live CRM domains, API settings and production database were left unchanged.

Build from the Phase 5 admin code at 5eb414b with the four Phase 5 UI switches enabled and GRYN_API_UPSTREAM set to the staging Worker origin. Run python3 package.py from this directory. The resulting files.json contains the static staff page, optional chunks, logo, staging entry page and restricted Node gateway for the Vercel files API. Do not commit generated files. Deploy only to the isolated preview project. Confirm sign-in protection and preview status before handing out the link.

## Hosted results

| Check | Result |
|---|---|
| Staff page and workflow JS | HTTP 200 for both files. Staff entry redirected to the marked staging page |
| No session | HTTP 401 from the state endpoint |
| Access | The test officer saw six of twelve leads, seven queue rows and a four-item application page. The other officer's task stayed hidden |
| Save and replay | One receipt, one task creation and one completion update. Replaying the save left revision 5 unchanged |
| MFA | Owner enrolment required. Access was denied before setup. One recovery code worked once and was rejected on reuse |
| Backup | Signed snapshot verified and one file checked in private storage |
| Recovery | 86 workspace rows restored to separate D1 storage. The reconstructed workspace matched revision 10, including twelve leads, twelve applications and the completed task |
| Worker rollback | Returned to the pre-drill Worker. Staging remained reachable and the task remained complete |

The integration checks ran on Cloudflare using internal Worker requests against test bindings. Vercel served the staff page, staging entry, protected checks and API gateway. The browser fault and mobile layout scenarios were local. A real user device, simultaneous staff activity, external mail delivery and production throughput were outside this hosted check. No promotion is implied.

The protected /stage/test endpoints return recorded evidence after the first run. A fresh test requires a new isolated fixture and independent credentials. Reopening those endpoints alone does not rerun the tests.
