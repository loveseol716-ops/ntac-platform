# NTAC public web release — 2026-12-28

Status: preparation only. The operator selected a public release of the existing web app, not app-store distribution. This branch is not a production deployment. Public contact: budcompany.kr@gmail.com. Garmin and Zepp automatic imports are not available yet.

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

Netlify account sign-in/connection is required to provision the actual site. Account agreements and any paid plan require the operator. Application code, builds and settings can be prepared beforehand. No final hostname is invented in this document.

## References

- https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- https://www.netlify.com/solutions/web-applications/
- https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/

Netlify states commercial use is supported on its Free plan within usage limits. Confirm actual account limits before public release; free hosting is not unlimited availability.
