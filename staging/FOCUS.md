# Phase 6 Focus dashboard

Build the protected preview with `GRYN_FOCUS_DASHBOARD=true` alongside the Phase 5 UI flags and the staging Worker origin. Run the existing staging packaging script from this directory. Use the preview environment of the separate staging project.

The opening dashboard uses the saved staff view for its summary, register and attention counts. It shows current applications in role scope and excludes archived and terminal cases. Deposit and CAS figures group those stages together. Figures are across the staff member's current case scope. The detailed work queue is requested when opened. The existing reports, role-specific panels, and date filters are under Dashboard reports and activity.

To compare with the previous layout, build with `GRYN_FOCUS_DASHBOARD=false`. The Focus flag is off by default. The hosted staff preview uses test records and the existing read-only staging gateway. The Mail module retains its current reading controls. Provider accounts are outside the staging gateway.
