# CRM interface review

Enable the Focus build and read-only preview flags documented in FOCUS.md. The shared layout covers admin and staff. The hosted preview uses the staff entry and the dedicated staging API.

The rebuild includes a mobile navigation dock, a register with a single Student 360 action, a new Student 360 layout, and Mail controls in the same interface. A student name opens their overview. The row action opens the Applications tab, where the existing application, assignment and add actions remain available by role.

The staging gateway provides a fixed read-only sample inbox after validating the staging staff session. It does not connect to provider accounts. The live Mail module continues to use the existing API.

Run the frontend test suite and the Phase 3 browser script with the Focus flags enabled. The browser script checks both register links, profile actions, queue loading after an interruption, mobile overflow, and inbox navigation with the same sample mailbox fixture.
