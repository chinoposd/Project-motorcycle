# User registration (development branch)

Active roles are `User`, `Manager`, and `Admin`. Registration has no role selector and always creates `User`. Existing Student/Employee profile roles are converted by `20261202054603_unified_user_roles.sql` while preserving IDs, account status, driving permissions, sessions, and historical audit evidence. Announcement audiences are merged and deduplicated. Current role-dependent routines in both `public` and `app_ops` are updated; their grants and safety checks remain in place.

After a real signup session is returned, the user enters the website immediately. Pending accounts can use their overview and profile; vehicle requests still require account approval, induction and driving permission. Rejected/Suspended accounts retain the restricted screen and appeal process.

## Deployment order

1. Review and apply the new migration to the intended Supabase environment, then deploy the web bundle from this branch together with it. Old web versions that only understand Student/Employee are incompatible with the migrated role values.
2. Ensure Auth > Email > Confirm email is disabled for immediate signup sessions. The local `supabase/config.toml` sets `auth.email.enable_confirmations = false`. A read-only check of the currently configured hosted project's public Auth settings on 2 December 2026 returned `mailer_autoconfirm: true` and `disable_signup: false`; no hosted settings were changed.
3. Validate signup in that environment and review an account before granting driving permission. No hosted test account was created and this branch's migration has not been applied to the shared hosted database.

The visible demo shortcuts now use `user@demo.wu.ac.th`, `manager@demo.wu.ac.th`, and `admin@demo.wu.ac.th`. The existing demo password remains unchanged. Previously registered demo accounts retain their IDs and password hashes; legacy Student/Employee values are converted to User when those records are read. Both old built-in demo identities remain usable as User with their own existing IDs, credentials, closures, active sessions and trip ownership. Their histories are not combined with the new demo user.

Trusted legacy profile and owner-snapshot responses are normalized to User during rollout. Signup does not send role metadata; the old and new database triggers choose their ordinary default. This lets ordinary signup/sign-in work while the migration is being prepared. Role-changing administrative writes still require the new migration. Pending Manager/Admin accounts remain gated; only Pending User gets immediate website access.

## Validation

Run `npm test` and `npm run build`. The role migration is exercised against PGlite, including legacy profiles, announcement audiences, historical reviews, safe signup defaults, User operational permissions and staff-access denial. Browser signup validation uses intercepted Auth/profile responses for both old and migrated role values so it creates no records in the shared project. Browser plugin not available; regular Playwright with installed Chrome is used for desktop and mobile checks.
