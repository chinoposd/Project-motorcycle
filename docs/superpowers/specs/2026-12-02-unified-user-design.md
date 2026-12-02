# Unified User registration

The requested branch replaces the active Student and Employee roles with User. Manager and Admin retain their existing privileges. Registration has no applicant-type field and always creates an ordinary User. Successful authentication opens the user's overview immediately, including while account verification is Pending. Rejected and Suspended accounts retain their restrictions. Account verification, induction and driving permission remain separate from access to the website.

Use the existing React/Vite and Supabase architecture. Replace role values throughout active application code and tests, and add a forward-only database migration to convert existing profiles, announcement audiences and current role-dependent RPCs. Keep historical migrations and audit records intact. Preserve the pre-existing LiveUserPage overview/ride split.

Registration uses the real session returned by Supabase Auth; never fabricate a browser session. Local Auth configuration disables signup email confirmation. Hosted projects also need Confirm email disabled before immediate signup sessions work. Document that deployment dependency and verify the existing project's public Auth settings without changing hosted data during branch development.

Legacy persisted demo account records can be converted to User on read without changing IDs, password hashes, or administrator privileges. Self-registration cannot request Manager/Admin.

Approach: perform a real role migration rather than merely relabeling the UI. This keeps authorization and admin filters consistent. Compatibility readers normalize trusted legacy profile and owner-snapshot roles, plus old stored demo records, to User. Signup sends no role metadata: the server's default always selects the ordinary role. Role-changing administrative writes require the new database migration, so deploy the database and web bundle together for full functionality.
