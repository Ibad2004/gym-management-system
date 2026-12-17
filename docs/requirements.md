# Requirements

Each test name starts with the ID of the requirement it checks.

## Increment 1: login, roles, staff accounts

| ID | Requirement |
| --- | --- |
| AUTH-1 | Log in with email and password. |
| AUTH-2 | Log in with phone number and password. |
| AUTH-3 | Every login failure shows the same generic error. |
| AUTH-4 | After 5 failed logins the account is locked for 15 minutes. |
| AUTH-5 | Session: random 32-byte token, only its SHA-256 hash stored, httpOnly SameSite=Lax cookie (Secure in production), checked in the database on every request. |
| AUTH-6 | A session ends after 60 minutes without activity (sliding). |
| AUTH-7 | New accounts get a one-time password, shown once and stored as a hash; at first login the user must set their own password before anything else. |
| AUTH-8 | Forgot password sends a reset link by email, only to accounts that have an email. |
| AUTH-9 | Reset tokens are stored hashed, expire, and work once. |
| USR-1 | An Admin creates staff accounts (name, email, role). |
| USR-2 | An Admin changes roles; every change writes a RoleChange row. |
| USR-3 | A role change ends that person's sessions immediately. |
| USR-4 | Deactivation ends that person's sessions immediately and blocks login. |
| USR-5 | An Admin can reactivate an account. |
| USR-6 | The last active Admin cannot be downgraded. |
| USR-7 | The last active Admin cannot be deactivated; enforced inside a database transaction. |
| USR-8 | Role checks run on the server for every page and action; the menu depends on the role. |
| USR-9 | The first Admin is seeded from ADMIN_EMAIL and ADMIN_PASSWORD. |

## Increment 2: plans, members, registration with first payment

| ID | Requirement |
| --- | --- |
| PLN-1 | An Admin creates plans: unique name, 1 to 3,650 days, price in whole rupees from 0 to 1,000,000. |
| PLN-2 | Editing a price applies to later purchases only; existing memberships keep their saved price. |
| PLN-3 | An Admin deactivates and reactivates plans; an inactive plan cannot be chosen at registration. |
| PLN-4 | Each plan shows how many members have it as their latest membership. |
| MEM-1 | Registration creates the user, member, membership and first payment in one transaction; if any step fails nothing is saved. |
| MEM-2 | A membership starts today (Asia/Karachi), ends on start + days - 1, and saves the plan price as price_at_purchase. |
| MEM-3 | A member's phone is required (at least 10 digits) and unique across all users in any format; a used phone is refused naming its owner. |
| MEM-4 | Every new member gets a one-time password, shown once and stored only as a hash; they set their own at first login. |
| MEM-5 | Member codes (GYM-0001) come from a database sequence and stay unique when two registrations happen at once. |
| MEM-6 | Status is derived, never stored: Inactive if deactivated, Expired after the end date, otherwise Active; entry is allowed on the end date. |
| MEM-7 | The members list searches on the server by name, phone or code (ignoring case, spaces and dashes), filters by status and dues with counts, shows newest first, 25 per page. |
| MEM-8 | Staff deactivate and reactivate members (nothing is deleted, sessions end) and assign an active trainer. |
| MEM-9 | A member lands on a member home with their code, plan, end date and status, and cannot open staff pages. |
| PAY-1 | The first payment is 0 up to the plan price, Cash or Bank transfer, with a receipt number (R-000001) from a database sequence that stays unique under concurrency. |
| PAY-5 | Dues are derived, never stored: latest membership price minus the sum of its payments, reversals counted as negative. |
