# NTAC privacy release review — 2026-12-28

Status: frontend/Edge changes remain on the release branch; additive server migration applied with enforcement disabled. Policy remains a draft until provider/email configuration and live checks are verified. No existing member has been deleted or exported.

## Implemented

- Separate unchecked general/health consent, server timestamps and version `2026-12-28.1`.
- Refusal retains account management and rights requests; member training access and new health writes are blocked when enforcement is enabled. Guards cover coach-originated writes, PT notes, fitness paces and profile health text.
- Withdrawal confirms the member email, withdraws health consent, stops TV sharing and enters the owner/admin processing queue.
- Erasure requires owner/admin, exact target email, explicit identity/retention review and a non-staff target. NTAC profile/training/health/PT records are deleted in one transaction; unexpected restrictive FKs roll the whole operation back.
- Auth is deleted atomically only when no other service/storage reference remains. Shared event identities are retained with a minimal NTAC-withdrawn marker; NTAC access is blocked and external event records are preserved.
- TV has a visible opt-in control. Its response filters hidden/nonconsenting/pending-withdrawal members. First consent and revocation reset TV sharing; members can opt in again from their profile.
- No external member backup is added. Operator review includes separately held copies and legitimate transaction retention, which cannot be inferred from database deletion.

## Validation and limits

The PGlite test uses actual NTAC column/constraint metadata and synthetic users, never production member data. It covers consent versions/choices, permissions, write guards, TV payload filtering, withdrawal, PT/health erasure, atomic rollback, shared-event preservation, Auth deletion and old-token blocking. Scheduling/pace helpers are stubbed for the TV privacy test. The reduced Auth/schema fixture does not replace a live Supabase smoke test.

The real Edge handler is tested with mocked Supabase calls for JWT/role boundaries, review/email checks, RPC error propagation and shared-auth results. Render tests verify unchecked consent and disabled deletion confirmation. Existing password, reviewer, CORS, build and hosting checks remain required.

## Remaining rollout gates

1. Apply the additive migration with enforcement off, then deploy frontend and origin-limited Edge Functions. Migrations `20261228031941_privacy_release` and `20261228082133_privacy_release_followup` were applied; source filenames match live migration history. The follow-up covers the legacy TV endpoint and fixes the running timestamp function search_path. A rollback-only transaction on the real project verified Auth signup, consent, withdrawal and atomic erasure using synthetic accounts; zero test accounts remained.
2. Verify Supabase Auth redirects and actual SMTP provider/delivery. Supabase dashboard login succeeded. Site URL still points to GitHub Pages; allowlist also contains the two ARC callback URLs. Custom SMTP is disabled, so production member-email delivery remains blocked.
3. Finish actual provider/overseas processing and retention disclosures, including email provider. The draft is not suitable for Garmin submission.
4. Verify live sign-in, recovery delivery/return, profile/training/admin and TV flows using designated test accounts. Activate enforcement only with the new frontend ready.
5. Netlify is provisioned and private; repository/CD linkage and app deployment are incomplete. Browser login currently uses loveseol716@gmail.com and cannot access the project owned by budcompany.kr@gmail.com. Retire old hosting after verified cutover.

Garmin form is not submitted. Zepp inquiry was already sent; do not resend. Neither watch import is available. Public contact: budcompany.kr@gmail.com.

## References

- https://supabase.com/docs/guides/auth/managing-user-data
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/legal/customer-resources/data-processing-addendum
- https://www.privacy.go.kr/front/contents/cntntsView.do?contsNo=367
