# Unified User Signup Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans inline. The user requested implementation on a separate branch.

**Goal:** Replace Student/Employee with User and open the website immediately after successful registration.
**Architecture:** Keep React/Vite and trusted Supabase profile authorization. Migrate database roles with a new migration; allow Pending users through the website gate while retaining the driving gate.
**Tech Stack:** TypeScript, React, Vite, Supabase, node:test, PGlite.
**Spec:** docs/superpowers/specs/2026-12-02-unified-user-design.md

## Global Constraints
- Preserve existing LiveUserPage changes and historical migrations.
- Active roles: User, Manager, Admin. Self-registration always creates User.
- Immediate website access does not grant driving permission or account approval.
- Do not apply this development branch to the shared hosted database.

## Review Focus
- Old stored demo accounts retain IDs and can log in as User.
- Pending users can view the website but cannot request a ride.
- Rejected/Suspended users and ordinary users cannot gain staff access.
- Role migration preserves driving permission, account status and historical audits.
- Signup requires a real Auth session; hosted email confirmation remains a deployment dependency.

### Task 1: Unified roles and website access
- [x] Add failing behavior tests for User signup, role access and Pending website access.
- [x] Update application roles, registration UI, admin filters, demo data and legacy demo readers.
- [x] Preserve overview/ride split and test both views explicitly.

### Task 2: Database compatibility and signup configuration
- [x] Add migration tests for existing profile conversion, safe signup defaults and User RPC authorization.
- [x] Create a forward migration, update local Auth config and document hosted deployment.
- [x] Verify the migration using PGlite, including existing rows.

### Task 3: Verification
- [x] Run the full test suite and production build.
- [x] Exercise registration, automatic login and role navigation in the browser.
- [x] Review the final diff and report deployment dependencies.

## Progress
- Branch created: codex/unified-user-signup, based on manager at 25e1687.
- Baseline: 98/99 tests pass; adminx3UserPage expects combined overview/ride, conflicting with existing local split. Update that test to verify each view.
- Task 1 and Task 2 complete. New role/access tests were run RED then GREEN; legacy profiles and existing announcement audiences migrate in PGlite while historical audits and privileges remain intact.
- Final review: independent read-only review by review_unified_user. One fix pass reproduced and fixed ride route props, legacy prototype reset, built-in identity/history ownership, Pending staff gating, Pending issue reporting, and trusted legacy profile/snapshot compatibility. Reproduction tests were RED before fixes, then GREEN.
- Final verification: npm test -- --test-concurrency=1, 113/113 passing. npm run build passed; existing large-chunk warning remains. Desktop 1440x1000 and mobile 390x844 Playwright checks passed; no page/console errors or horizontal mobile overflow. Signup -> Pending User overview -> ride navigation -> reload retains identity passed against both migrated and legacy API response values, with no hosted account creation.
- Decision: preserve existing reload-to-landing behavior; the session remains authenticated. No additional routing behavior was requested.
- Deployment: shared hosted DB and Auth configuration unchanged. Public Auth settings already permit signup sessions. New database migration must be deployed for role-changing administrative writes. Work remains on the requested branch without merge or push.


## Develop integration

- User requested integration into develop on 2 December 2026. Integration starts at origin/develop 758ce30 and includes the feature commit 2c6ffd2.
- Preserve the current develop landing page, dashboard layout, history/navigation, and driving permission request/document-review workflows. Conflict resolution changes only the utility/privacy role predicates and adds Pending User guidance/report gating to the latest LiveUserPage.
- Test fixtures now seed approved, reviewed driving requests before granting fixture permissions. A new integration test exercises User account approval, request/cancel/re-request, denial without verified documents, and permission grant only after document review and induction.
- Verification: npm ci; npm test -- --test-concurrency=1 (120/120 passing); npm run build (passing, existing large-chunk warning). Browser checks at 1440x1000 and 390x844 passed signup, Pending User access, ride navigation and authenticated reload against both migrated and legacy API responses. No real accounts or hosted database changes were created.
- Independent integration review found no blocking source/test issues. Preserve the original working directory and its unrelated edits. Publish with a normal fast-forward push to develop; no force push.
