# Requirements (from the approved SRS v1.1)

The IDs below are the official requirement IDs. Tests and commit messages use these IDs exactly. One test may name several IDs.

## Functional requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-AUTH-1 | The system shall let a user log in with email or phone number and a password. | Must |
| FR-AUTH-2 | The system shall let a user log out. | Must |
| FR-AUTH-3 | The system shall require a new user to set their own password at the first login. | Must |
| FR-AUTH-4 | The system shall let a user who has an email reset a forgotten password through a link sent by email. | Must |
| FR-AUTH-5 | The system shall end a session after 60 minutes of inactivity. | Must |
| FR-AUTH-6 | The system shall lock an account for 15 minutes after 5 failed login attempts. | Must |
| FR-AUTH-7 | The system shall give each new user a one-time password for the first login. | Must |
| FR-AUTH-8 | The system shall let a logged-in user change their own password. | Should |
| FR-AUTH-9 | The system shall let a Receptionist or Admin issue a one-time password to a member who has no email. | Must |
| FR-USR-1 | The system shall let only the Admin create staff accounts (Receptionist, Trainer, Admin). | Must |
| FR-USR-2 | The system shall let only the Admin assign or change the role of an account. | Must |
| FR-USR-3 | The system shall let only the Admin deactivate or reactivate a staff account. A deactivated user cannot log in. | Must |
| FR-USR-4 | The system shall not allow the last active Admin to be removed, deactivated or downgraded. | Must |
| FR-USR-5 | The system shall record every role change with who made it, for whom, the old and new role, and the time. | Must |
| FR-USR-6 | The system shall not offer public sign-up. | Must |
| FR-USR-7 | The system shall check the permission of the user on the server for every request, and apply the ownership rules of section 3.2. | Must |
| FR-USR-8 | The system shall show the Admin the list of role changes. | Should |
| FR-USR-9 | The system shall end a user's sessions when their role changes or their account is deactivated. | Must |
| FR-MEM-1 | The system shall let a Receptionist or Admin register a member with full name, phone number, optional email, emergency contact and a plan. | Must |
| FR-MEM-2 | The system shall give each member a unique member ID and create the member's login. | Must |
| FR-MEM-3 | The system shall let a Receptionist or Admin search members by name, phone number or member ID. | Must |
| FR-MEM-4 | The system shall let a Receptionist or Admin edit a member's details. | Must |
| FR-MEM-5 | The system shall let a Receptionist or Admin assign a member to a trainer. | Must |
| FR-MEM-6 | The system shall show each member as Active, Expired or Inactive. Active and Expired come from the expiry date. Inactive means the member was deactivated. | Must |
| FR-MEM-7 | The system shall not allow two accounts with the same phone number, or with the same email when one is given. | Must |
| FR-MEM-8 | The system shall let a Receptionist or Admin deactivate or reactivate a member. | Must |
| FR-PLN-1 | The system shall let the Admin create a plan with a name, a duration and a price in PKR. | Must |
| FR-PLN-2 | The system shall let the Admin edit a plan. A change applies only to later purchases. | Must |
| FR-PLN-3 | The system shall let the Admin deactivate a plan without deleting the history of members who used it. | Must |
| FR-PAY-1 | The system shall let a Receptionist or Admin record a payment with the member, amount, method (cash or bank transfer), reference and date. | Must |
| FR-PAY-2 | The system shall create a receipt with a unique number for every payment. | Must |
| FR-PAY-3 | The system shall not allow a payment to be deleted. Only the Admin can correct a mistake, with a reversing entry. | Must |
| FR-PAY-4 | The system shall show the dues of each member and a list of all members with dues. | Must |
| FR-PAY-5 | The system shall save the plan price with each membership, and link every payment to a membership. | Must |
| FR-PAY-6 | The system shall work out dues as the saved price minus the payments for that membership, after reversals. | Must |
| FR-PAY-7 | The system shall let a Receptionist or Admin print or show the receipt of a payment. | Should |
| FR-REN-1 | The system shall renew a membership by adding the plan duration to the current expiry date if it is still active, or to today's date if it has expired. | Must |
| FR-REN-2 | The system shall list memberships that expire within 7, 14 or 30 days. | Should |
| FR-REN-3 | The system shall record a payment together with each renewal. | Must |
| FR-CHK-1 | The system shall give each member a unique QR code. | Must |
| FR-CHK-2 | The system shall show the name, plan, expiry date and status of a member when the QR code is scanned. | Must |
| FR-CHK-3 | The system shall log a check-in with the time if the member is Active, and refuse it with the reason if the member is Expired or Inactive. | Must |
| FR-CHK-4 | The system shall ignore a second check-in of the same member within 10 minutes of the last successful one. | Must |
| FR-CHK-5 | The system shall let a Receptionist or Admin check in a member by member ID if the QR code cannot be scanned. | Must |
| FR-CHK-6 | The system shall keep the attendance history of every member. | Must |
| FR-CHK-7 | The system shall save every refused check-in with the time and the reason. | Must |
| FR-DSH-1 | The system shall show the Admin the revenue for today and this month, active and expired members, new members this month, and check-ins per day for the last 30 days. | Should |
| FR-DSH-2 | The system shall let the Admin choose a date range for the figures. | Could |
| FR-TRN-1 | The system shall show a trainer the members assigned to that trainer. | Must |
| FR-TRN-2 | The system shall show a trainer the attendance, dues and expiry dates of assigned members only. | Must |
| FR-MP-1 | The system shall show a member their plan, start date, expiry date and status. | Must |
| FR-MP-2 | The system shall show a member their payment history. | Must |
| FR-MP-3 | The system shall show a member their attendance history. | Should |
| FR-MP-4 | The system shall show a member their QR code on a phone-sized screen. | Must |
| FR-MP-5 | The system shall show a member their dues. | Must |

## Non-functional requirements

| ID | Area | Requirement |
| --- | --- | --- |
| NFR-SEC-1 | Security | Passwords shall be stored only as salted hashes. |
| NFR-SEC-2 | Security | Every permission and ownership rule shall be enforced on the server, not only in the interface. |
| NFR-SEC-3 | Security | Every input shall be validated on the server. |
| NFR-SEC-4 | Security | Payments and role changes shall be recorded with the user and the time. |
| NFR-PRIV-1 | Privacy | The system shall store only the personal data it needs, and shall show a member only their own data. |
| NFR-PERF-1 | Performance | Lists and search for up to 1,000 members shall load in under 3 seconds on a 10 Mbps connection. |
| NFR-PERF-2 | Performance | A QR check-in shall show its result in under 2 seconds. |
| NFR-USE-1 | Usability | A receptionist shall be able to register a member and record the first payment in under 3 minutes. |
| NFR-USE-2 | Usability | Every screen shall be usable on a 360 px wide phone, with buttons at least 44 px high. |
| NFR-REL-1 | Reliability | The database shall be backed up automatically every day, and a restore shall be tested once before release. |
| NFR-REL-2 | Reliability | A failed action shall show a clear message and shall not leave half-saved data. |
| NFR-COMP-1 | Compatibility | The system shall work in the current versions of Chrome, Edge, Firefox and Safari. |
| NFR-MNT-1 | Maintainability | The code shall be typed (TypeScript), version-controlled in Git, and covered by automated tests. |
| NFR-MNT-2 | Maintainability | Database changes shall be made through versioned migrations. |
| NFR-SEC-5 | Security | All traffic shall use HTTPS. |
