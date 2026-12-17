# Requirements: Increment 1

Each test name starts with the ID of the requirement it checks.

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
