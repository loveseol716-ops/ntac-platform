# NTAC public web release — 2026-12-28

Status: preparation only. The operator selected a public release of the existing web app, not app-store distribution. This branch is not a production deployment. Public contact: budcompany.kr@gmail.com. Garmin and Zepp automatic imports are not available yet.

## Provisioned hosting

- Account verified through the Netlify connection: BUDCOMPANY, budcompany.kr@gmail.com.
- Team: `budcompany`, Free plan, current user Owner.
- Existing sites were checked first (none); created exactly one project `ntac-noltogym`.
- Site ID: `57ba69bc-e18d-4079-a7f9-9b32da5af038`.
- Dashboard: https://app.netlify.com/projects/ntac-noltogym
- Assigned hostname: `ntac-noltogym.netlify.app`. No successful app deploy is confirmed; do not distribute it as a live service URL.
- Verified access: team login required on all deploys; no shared password. Keep private during preparation.
- `.netlify/` is ignored so local account/project linkage is not committed.
- The deployment helper was rejected by automatic approval review because withdrawal erasure, health consent and final privacy-policy verification are incomplete. No alternate production-deployment route was attempted. Resolve those gates before requesting a production deploy again.
- Full environment-variable listing was denied by automatic review to avoid exposing secrets. No secret enumeration workaround was attempted. Targeted writes using build-only scope initially returned HTTP 403. Official Netlify documentation identifies custom scopes as a Pro/Enterprise feature. Retrying the two non-secret browser variables with Free-plan `all` scopes succeeded: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, production context. No server/service-role credential was supplied, and no paid upgrade was made.
- GitHub validation for commit `d9b8c0713d61cfac60d8516d9cb23decafe100b8` completed successfully (run `52210575485`).

## Hosting package

The existing React/Vite app can build at `/` for Netlify using root `netlify.toml`. The default build still uses `/ntac-platform/` until the current host is retired. Supabase database/auth remain in the existing project; this is not a database migration or member export.

- Root config: base `web`, build `npm run build`, publish `dist`, Node 22.
- Required frontend variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. Use the existing project's public browser key, never service-role credentials.
- `VITE_APP_BASE_PATH=/` sets asset paths, PWA scope/start URL/icons and existing base-aware links.
- Password recovery returns to the current app origin and base path, not a hardcoded GitHub Pages URL. Supabase must explicitly allow the new production callback URL.
- Both admin Edge Functions use the server-only `NTAC_ALLOWED_ORIGINS` list of exact HTTPS origins. Unconfigured behavior supports the old origin; an explicitly empty/invalid list permits no cross-origin browser reads. CORS is not authentication; existing JWT and role checks remain.
- Do not allow all `*.netlify.app` sites or arbitrary preview origins against the production database.

## Cutover sequence

1. Connect an operator-owned Netlify account and the existing GitHub repository. Verify the actual plan and project access. No paid upgrade or auto-recharge is authorized.
2. Create a preview of this branch. Keep the project private until the release gates below pass. Supply only the two public Supabase browser variables. Do not point untrusted preview code at production data.
3. Record the assigned stable production origin. Configure Supabase Auth Site URL and exact redirect allowlist; set `NTAC_ALLOWED_ORIGINS` to old plus new origins for transition, then deploy both functions including `_shared/cors.js`. Do not change origins for unrelated ARC/TG apps.
4. Resolve `docs/privacy-release-review.md`: verified withdrawal/erasure, health-data consent, actual provider disclosures and final public policy. Hosting change alone does not meet these gates.
5. With a designated test account, verify login, recovery delivery/return, profile, training saves, Run Trainer, admin access and TV URLs; check deny behavior for member/admin boundary. Do not create workouts or delete real members for testing.
6. Confirm the build's manifest/icons/service worker and mobile installation on the stable origin. Cross-origin local login/storage and installed PWAs do not migrate automatically. Inform members to sign in and add the new address to their home screen; update TV bookmarks.
7. Publish the final branch and verify the public policy and app without host-level authentication. Disable the old Pages deployment workflow and replace the old site with a link to the new origin. Never carry access tokens/recovery hashes automatically to another origin.
8. Update Garmin form website/privacy URLs and finish submission using final operational facts. Zepp support inquiry is already sent; wait for its reply rather than resending.

## Remaining owner action

Netlify connection and project provisioning are complete. Repository continuous deployment and final production activation are not complete. Account agreements, additional GitHub authorization if requested, and any paid plan require the operator; do not ask for a duplicate Netlify connection. The assigned hostname above is not yet a verified live app.

## References

- https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- https://www.netlify.com/solutions/web-applications/
- https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/

Netlify states commercial use is supported on its Free plan within usage limits. Confirm actual account limits before public release; free hosting is not unlimited availability.

## Implementation update

Consent, atomic NTAC erasure and TV opt-in/withdrawal controls are implemented and tested in isolation; see `docs/privacy-release-review.md`. Supabase dashboard settings require sign-in. No production schema or user data was changed. Live validation and final provider/email disclosures remain before requesting production deployment again.

## Verified live preparation

- GitHub CI run 52214165551 passed for commit 4831d611a3b34ca59e5ee5347f1c22708721a775.
- Additive privacy_release migration applied, enforcement remains false. Rollback-only synthetic Auth/profile/consent/withdrawal/erasure smoke passed; zero test users remained. No existing member was deleted.
- Supabase dashboard login succeeded. Custom SMTP is disabled. Existing Auth redirects are the old NTAC URL plus arcgames.kr/account.html and www.arcgames.kr/account.html; no redirect edits made.
- Netlify browser is signed into the personal loveseol716@gmail.com account, which cannot access the existing BUDCOMPANY project. No duplicate project was created. Switch to budcompany.kr@gmail.com for repository linkage.
- User has an ARC domain; prior records include arcstation.kr and arcgames.kr. Registrar/DNS ownership still needs confirmation before adding any email-only subdomain. No DNS or SMTP changes were made.
