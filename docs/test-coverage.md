# Test coverage

One row per functional requirement in [srs-requirements.md](srs-requirements.md).
Status is Covered (built and tested), Partly (part built, or built without a test) or Not built yet.

| ID | Tests | Status | Notes |
| --- | --- | --- | --- |
| FR-AUTH-1 | `tests/auth/login.test.ts`: FR-AUTH-1: logs in with email and password and creates a session<br>`tests/auth/login.test.ts`: FR-AUTH-1: logs in with phone number and password, in any common format<br>`tests/auth/login.test.ts`: FR-AUTH-1, NFR-SEC-2: returns the same generic error for every kind of failure | Covered |  |
| FR-AUTH-2 | None | Partly | Log out is built (session row removed, cookie cleared) but has no automated test. |
| FR-AUTH-3 | `tests/auth/one-time-password.test.ts`: FR-AUTH-3: at first login the user must set a password before reaching any other page<br>`tests/auth/one-time-password.test.ts`: FR-AUTH-3: setting the password ends the user's other sessions but keeps the current one | Covered |  |
| FR-AUTH-4 | `tests/auth/reset.test.ts`: FR-AUTH-4: sends a reset link by email to an account that has an email<br>`tests/auth/reset.test.ts`: FR-AUTH-4: does nothing for accounts without an email, unknown addresses or inactive accounts<br>`tests/auth/reset.test.ts`: FR-AUTH-4: the reset token is stored only as a hash and expires after 30 minutes<br>`tests/auth/reset.test.ts`: FR-AUTH-4: a reset token works exactly once<br>`tests/auth/reset.test.ts`: FR-AUTH-4: two parallel uses of the same token: only one succeeds<br>`tests/auth/reset.test.ts`: FR-AUTH-4: a new request makes the older link invalid, and a reset ends all sessions<br>`tests/auth/reset.test.ts`: FR-AUTH-4: made-up tokens are refused | Covered |  |
| FR-AUTH-5 | `tests/auth/session.test.ts`: FR-AUTH-5, NFR-SEC-1: issues a random 32-byte token and stores only its SHA-256 hash<br>`tests/auth/session.test.ts`: FR-AUTH-5, NFR-SEC-1: session cookie is httpOnly, SameSite=Lax, and Secure only in production<br>`tests/auth/session.test.ts`: FR-AUTH-5, NFR-SEC-1: every request is checked against the database; unknown or removed tokens fail<br>`tests/auth/session.test.ts`: FR-AUTH-5: a session idle for 60 minutes expires and is removed<br>`tests/auth/session.test.ts`: FR-AUTH-5: activity slides the 60-minute window forward | Covered |  |
| FR-AUTH-6 | `tests/auth/login.test.ts`: FR-AUTH-6: locks the account for 15 minutes after 5 failed logins<br>`tests/auth/login.test.ts`: FR-AUTH-6: a successful login resets the failed-login counter | Covered |  |
| FR-AUTH-7 | `tests/auth/one-time-password.test.ts`: FR-AUTH-7, NFR-SEC-1: a new account gets a one-time password stored only as a hash, with must_change_password set<br>`tests/members/register.test.ts`: FR-AUTH-7, FR-AUTH-9: a one-time password is returned once, stored only as a hash, and must be changed at first login | Covered |  |
| FR-AUTH-8 | None | Partly | Built on the My account page (current password required) but has no automated test. |
| FR-AUTH-9 | `tests/members/register.test.ts`: FR-AUTH-7, FR-AUTH-9: a one-time password is returned once, stored only as a hash, and must be changed at first login | Partly | A one-time password is issued at member registration. Issuing a new one later to a member without email is not built. |
| FR-USR-1 | `tests/users/roles.test.ts`: FR-USR-1, FR-USR-2, FR-USR-3, FR-USR-7, NFR-SEC-2: Admin server actions refuse non-Admin callers and change nothing<br>`tests/users/roles.test.ts`: FR-USR-1, FR-USR-4: an Admin can use the staff actions, and the last-Admin rule shows as an error<br>`tests/users/staff.test.ts`: FR-USR-1: creates a staff account with name, email and role<br>`tests/users/staff.test.ts`: FR-USR-1, FR-MEM-7: refuses a second account with the same email | Covered |  |
| FR-USR-2 | `tests/users/roles.test.ts`: FR-USR-1, FR-USR-2, FR-USR-3, FR-USR-7, NFR-SEC-2: Admin server actions refuse non-Admin callers and change nothing<br>`tests/users/staff.test.ts`: FR-USR-2, FR-USR-5, NFR-SEC-4: every role change writes a RoleChange row<br>`tests/users/staff.test.ts`: FR-USR-2, FR-USR-5: choosing the same role again changes nothing and writes no row | Covered |  |
| FR-USR-3 | `tests/auth/session.test.ts`: FR-USR-3, FR-USR-9: a session of a deactivated user is refused even if it was not removed<br>`tests/users/roles.test.ts`: FR-USR-1, FR-USR-2, FR-USR-3, FR-USR-7, NFR-SEC-2: Admin server actions refuse non-Admin callers and change nothing<br>`tests/users/staff.test.ts`: FR-USR-3, FR-USR-9: deactivation ends sessions immediately and blocks login<br>`tests/users/staff.test.ts`: FR-USR-3: reactivation lets the person log in again | Covered |  |
| FR-USR-4 | `tests/users/roles.test.ts`: FR-USR-1, FR-USR-4: an Admin can use the staff actions, and the last-Admin rule shows as an error<br>`tests/users/staff.test.ts`: FR-USR-4: the last active Admin cannot be downgraded<br>`tests/users/staff.test.ts`: FR-USR-4: an Admin can be downgraded while another active Admin remains<br>`tests/users/staff.test.ts`: FR-USR-4: the last active Admin cannot be deactivated<br>`tests/users/staff.test.ts`: FR-USR-4: two Admins removing each other at the same time leaves one active Admin (transaction) | Covered |  |
| FR-USR-5 | `tests/users/staff.test.ts`: FR-USR-2, FR-USR-5, NFR-SEC-4: every role change writes a RoleChange row<br>`tests/users/staff.test.ts`: FR-USR-2, FR-USR-5: choosing the same role again changes nothing and writes no row | Covered |  |
| FR-USR-6 | None | Partly | There is no sign-up page or action, but no test checks this. |
| FR-USR-7 | `tests/members/roles.test.ts`: FR-USR-7, NFR-SEC-2: Plans is Admin only; Members is Admin and Receptionist only<br>`tests/members/roles.test.ts`: FR-USR-7, NFR-SEC-2: signed-out users are sent to login from every new page area and action<br>`tests/members/roles.test.ts`: FR-USR-7, NFR-SEC-2, NFR-PRIV-1: Trainer and Member are refused on every new page area and action<br>`tests/members/roles.test.ts`: FR-USR-7, NFR-SEC-2: a Receptionist is refused on Plans but may use the member actions<br>`tests/members/roles.test.ts`: FR-USR-7, NFR-SEC-2: an Admin may use the plan actions<br>`tests/members/roles.test.ts`: FR-USR-7, NFR-SEC-2: every new page and action file checks the right area on the server<br>`tests/members/roles.test.ts`: FR-MP-1, FR-USR-7, NFR-PRIV-1: a member lands on their home with code, plan, end date and status, and cannot open staff pages; staff land on Members<br>`tests/users/roles.test.ts`: FR-USR-7, NFR-SEC-2: only Admin may open staff and role-change areas; everyone may open the dashboard<br>`tests/users/roles.test.ts`: FR-USR-7, NFR-SEC-2: without a session every protected area sends the user to /login<br>`tests/users/roles.test.ts`: FR-USR-7, NFR-SEC-2: a non-Admin is turned away from Admin pages on the server<br>`tests/users/roles.test.ts`: FR-USR-1, FR-USR-2, FR-USR-3, FR-USR-7, NFR-SEC-2: Admin server actions refuse non-Admin callers and change nothing<br>`tests/users/roles.test.ts`: FR-USR-7, NFR-SEC-2: every page under the signed-in area checks the role on the server | Covered |  |
| FR-USR-8 | None | Partly | The Role changes page is built; only its Admin-only access is tested, not the list itself. |
| FR-USR-9 | `tests/auth/session.test.ts`: FR-USR-3, FR-USR-9: a session of a deactivated user is refused even if it was not removed<br>`tests/members/list.test.ts`: FR-MEM-8, FR-USR-9: deactivating keeps the member, blocks login and ends sessions; reactivating restores<br>`tests/users/staff.test.ts`: FR-USR-9: a role change ends that person's sessions immediately<br>`tests/users/staff.test.ts`: FR-USR-3, FR-USR-9: deactivation ends sessions immediately and blocks login | Covered |  |
| FR-MEM-1 | `tests/members/register.test.ts`: FR-MEM-1, FR-MEM-2, FR-PAY-1: creates user, member, membership and first payment together<br>`tests/members/register.test.ts`: FR-MEM-1, NFR-REL-2: if a step fails inside the transaction nothing is saved<br>`tests/members/register.test.ts`: FR-MEM-1, FR-PAY-5: membership starts today in Karachi, ends start + days - 1, saves the plan price<br>`tests/members/register.test.ts`: FR-MEM-1, NFR-SEC-3: phone is required and needs at least 10 digits<br>`tests/members/register.test.ts`: FR-MEM-1: the database refuses a Member account without a phone<br>`tests/members/register.test.ts`: FR-MEM-1, FR-MEM-5: name is required; trainer is optional but must be an active Trainer | Covered | Registration happens with the first membership and payment in one transaction. |
| FR-MEM-2 | `tests/members/register.test.ts`: FR-MEM-1, FR-MEM-2, FR-PAY-1: creates user, member, membership and first payment together<br>`tests/members/register.test.ts`: FR-MEM-2: member codes come from a sequence: GYM-0001, GYM-0002<br>`tests/members/register.test.ts`: FR-MEM-2, FR-PAY-2: member codes and receipt numbers stay unique under simultaneous registrations | Covered |  |
| FR-MEM-3 | `tests/members/list.test.ts`: FR-MEM-3: newest member first<br>`tests/members/list.test.ts`: FR-MEM-3: search matches name, phone digits and member code, ignoring case, spaces and dashes<br>`tests/members/list.test.ts`: FR-MEM-3, FR-PAY-4: counts follow the search, and search combines with a filter<br>`tests/members/list.test.ts`: FR-MEM-3: pages hold 25 rows | Covered |  |
| FR-MEM-4 | None | Not built yet | Members cannot be edited after registration. |
| FR-MEM-5 | `tests/members/list.test.ts`: FR-MEM-5: only an active Trainer can be assigned; None removes the trainer<br>`tests/members/register.test.ts`: FR-MEM-1, FR-MEM-5: name is required; trainer is optional but must be an active Trainer | Covered |  |
| FR-MEM-6 | `tests/members/list.test.ts`: FR-MEM-6, FR-PAY-4: filter pills count Active, Expired, Inactive and With dues<br>`tests/members/status.test.ts`: FR-MEM-6: Active up to and including the end date, Expired the day after, Inactive when deactivated<br>`tests/members/status.test.ts`: FR-MEM-6: list and profile derive the same status from the database on each day<br>`tests/members/status.test.ts`: FR-MEM-6, FR-PAY-6: status and dues are not stored in any table | Covered |  |
| FR-MEM-7 | `tests/members/register.test.ts`: FR-MEM-7: a phone used by anyone is refused in any format, naming the owner<br>`tests/members/register.test.ts`: FR-MEM-7: two registrations of the same phone at once: one wins, the other gets the message<br>`tests/members/register.test.ts`: FR-MEM-7: an email already used is refused; an empty email is allowed<br>`tests/users/staff.test.ts`: FR-USR-1, FR-MEM-7: refuses a second account with the same email | Covered |  |
| FR-MEM-8 | `tests/members/list.test.ts`: FR-MEM-8, FR-USR-9: deactivating keeps the member, blocks login and ends sessions; reactivating restores | Covered |  |
| FR-PLN-1 | `tests/plans/plans.test.ts`: FR-PLN-1: creates a plan with name, days and whole-rupee price<br>`tests/plans/plans.test.ts`: FR-PLN-1: refuses a duplicate name in any letter case<br>`tests/plans/plans.test.ts`: FR-PLN-1, NFR-SEC-3: validates days 1 to 3,650 and price 0 to 1,000,000 whole rupees | Covered |  |
| FR-PLN-2 | `tests/plans/plans.test.ts`: FR-PLN-2, NFR-SEC-3: editing a price validates the new price<br>`tests/plans/plans.test.ts`: FR-PLN-2, FR-PAY-5: a price change applies to later purchases only; old memberships keep their price | Covered |  |
| FR-PLN-3 | `tests/plans/plans.test.ts`: FR-PLN-3: an inactive plan cannot be chosen at registration; reactivating allows it again | Covered |  |
| FR-PAY-1 | `tests/members/register.test.ts`: FR-MEM-1, FR-MEM-2, FR-PAY-1: creates user, member, membership and first payment together<br>`tests/members/register.test.ts`: FR-PAY-1, NFR-SEC-3: amount must be given, whole rupees, 0 up to the plan price<br>`tests/members/register.test.ts`: FR-PAY-1, FR-PAY-6: paying 0 registers the member with the full price as dues and no receipt<br>`tests/members/register.test.ts`: FR-PAY-1, NFR-SEC-3: method must be Cash or Bank transfer | Partly | Only the first payment at registration is built. There is no separate payment screen, and no reference or date field. |
| FR-PAY-2 | `tests/members/register.test.ts`: FR-MEM-2, FR-PAY-2: member codes and receipt numbers stay unique under simultaneous registrations | Covered | Every payment row gets a receipt number; a first payment of 0 creates no payment and so no receipt. |
| FR-PAY-3 | None | Partly | There is no way to delete a payment, and the database supports reversing entries, but the Admin reversal screen is not built. |
| FR-PAY-4 | `tests/members/list.test.ts`: FR-MEM-6, FR-PAY-4: filter pills count Active, Expired, Inactive and With dues<br>`tests/members/list.test.ts`: FR-MEM-3, FR-PAY-4: counts follow the search, and search combines with a filter | Covered |  |
| FR-PAY-5 | `tests/members/register.test.ts`: FR-MEM-1, FR-PAY-5: membership starts today in Karachi, ends start + days - 1, saves the plan price<br>`tests/plans/plans.test.ts`: FR-PLN-2, FR-PAY-5: a price change applies to later purchases only; old memberships keep their price | Covered |  |
| FR-PAY-6 | `tests/members/register.test.ts`: FR-PAY-1, FR-PAY-6: paying 0 registers the member with the full price as dues and no receipt<br>`tests/members/status.test.ts`: FR-MEM-6, FR-PAY-6: status and dues are not stored in any table<br>`tests/members/status.test.ts`: FR-PAY-6: dues are the saved price minus payments, reversals counted as negative<br>`tests/members/status.test.ts`: FR-PAY-6: only the latest membership counts for dues | Covered |  |
| FR-PAY-7 | None | Partly | Receipt numbers show after registration and on the member profile; there is no printable receipt and no test. |
| FR-REN-1 | None | Not built yet |  |
| FR-REN-2 | None | Not built yet |  |
| FR-REN-3 | None | Not built yet |  |
| FR-CHK-1 | None | Not built yet |  |
| FR-CHK-2 | None | Not built yet |  |
| FR-CHK-3 | None | Not built yet |  |
| FR-CHK-4 | None | Not built yet |  |
| FR-CHK-5 | None | Not built yet |  |
| FR-CHK-6 | None | Not built yet | The member profile shows an empty Attendance card only. |
| FR-CHK-7 | None | Not built yet |  |
| FR-DSH-1 | None | Not built yet |  |
| FR-DSH-2 | None | Not built yet |  |
| FR-TRN-1 | None | Not built yet |  |
| FR-TRN-2 | None | Not built yet |  |
| FR-MP-1 | `tests/members/roles.test.ts`: FR-MP-1, FR-USR-7, NFR-PRIV-1: a member lands on their home with code, plan, end date and status, and cannot open staff pages; staff land on Members | Partly | Member home shows plan, end date and status; the start date is not shown yet. |
| FR-MP-2 | None | Not built yet |  |
| FR-MP-3 | None | Not built yet |  |
| FR-MP-4 | None | Not built yet |  |
| FR-MP-5 | None | Not built yet |  |

Totals: Covered 27, Not built yet 19, Partly 9 (of 55).

## Tests without an SRS ID

| Test file | Test |
| --- | --- |
| `tests/plans/plans.test.ts` | Extra: counts members whose latest membership uses each plan |
| `tests/users/roles.test.ts` | Extra: the sidebar menu depends on the role |
| `tests/users/seed.test.ts` | Setup: creates the first Admin from ADMIN_EMAIL and ADMIN_PASSWORD |
| `tests/users/seed.test.ts` | Setup: does nothing when an Admin already exists |
| `tests/users/seed.test.ts` | Setup: refuses missing or weak values |

## Non-functional requirements named by tests

These tests also name NFR IDs: NFR-PRIV-1, NFR-REL-2, NFR-SEC-1, NFR-SEC-2, NFR-SEC-3, NFR-SEC-4.
