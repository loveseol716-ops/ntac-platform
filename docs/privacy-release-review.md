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
2. Auth redirect and SMTP delivery verified: Site URL remains GitHub Pages; exact Netlify root added to allowlist, retaining both ARC callbacks and old NTAC callback. Resend custom SMTP enabled for NTAC project only with `no-reply@ntac.arcstation.kr` (Tokyo sending region), verified domain and tracking disabled. Synthetic signup confirmation and reset emails both reported Delivered. Synthetic confirmation link returned to the private Netlify origin and signed in successfully; member displayed the expected pending-assignment screen. Independent optional health consent was rendered unchecked, and general-only consent saved. A reset link requested before confirmation was invalid; a fresh reset link returned successfully but exposed a recovery routing bug: EntryGate delegated to AuthGate after the PASSWORD_RECOVERY event had already fired. The release branch now passes recovery mode explicitly and bypasses profile/member routing during recovery. Private Netlify deployment `f2815ae28f20ad054e4314ed9354b9a8512c8796` verified live. A newly sent reset email returned to the correct dedicated new-password screen with two password fields, no onboarding/profile questions, and no credential in the URL. Synthetic session was signed out after inspection. Actual new-password save and subsequent login remain unverified.
3. Resend disclosures updated: Plus Five Five, Inc., Tokyo sending, US storage, 30-day general email/log retention and 90-day post-termination deletion per official documentation. Confirm remaining provider/overseas processing, applicable legal basis, retention/disposal records and operational disclosures. The draft is not suitable for Garmin submission.
4. Verify live sign-in, recovery delivery/return, profile/training/admin and TV flows using designated test accounts. Activate enforcement only with the new frontend ready.
5. Netlify BUDCOMPANY repository linkage and private deployment verified for commit `0318a52147657b4fbaa0ec25731ff169baa49a69`; project remains team-login protected. Verify later release commits and retire old hosting only after verified cutover.

Garmin form is not submitted. Zepp inquiry was already sent; do not resend. Neither watch import is available. Public contact: budcompany.kr@gmail.com.

## References

- https://supabase.com/docs/guides/auth/managing-user-data
- https://supabase.com/docs/guides/auth/auth-smtp
- https://resend.com/security/gdpr
- https://resend.com/legal/dpa
- https://supabase.com/legal/customer-resources/data-processing-addendum
- https://www.privacy.go.kr/front/contents/cntntsView.do?contsNo=367

## Live verification and staged member transition

- A designated synthetic SMTP account was erased on production through the NTAC transactional erasure routine. The synthetic Auth identity and profile were both verified absent. No actual member was erased. This is not a substitute for the end-to-end admin browser/Edge verification.
- Resend delivery logs showed successful delivery; the unused manually created SMTP key was removed. The active official Supabase integration key was retained.
- All ordinary public-schema tables had RLS enabled at inspection. Security advisor RPC-execution warnings still need per-function review (including shared event endpoints); RLS enabled does not prove all access paths are correct.
- Existing members have not yet recorded the new version's health consent. Enforcement remains off; immediate activation would prevent existing training flows from functioning. Never mark consent on a member's behalf. Once the final policy and permissions are confirmed, notify members and offer an explicit general/health choice using the verified new client; retain rights and account management for members who decline. Do not enable new health collection or new public sharing before consent. Test the cutover and opt-out path before activation.
- Owner confirmed on 2026-12-29 that no member training/health records are separately held in spreadsheets, Google Drive or paper documents. Supplier backups/logs and statutory transaction records are distinct; document applicable statutory transaction retention and confirm the disposal process. Confirm the specific applicable foreign-processing arrangements and basis for transfer. Draft v0.6 records the operator confirmation and verified vendor information but is not an adopted policy.
- Password save and login with the new password, origin-limited admin endpoints, live member/admin/TV permission regression and remaining provider disclosure details are still open. Public hosting and Garmin submission remain pending.

## 2026-12-29 live regression checks

- Verified real production SQL with isolated synthetic accounts in a rollback-only transaction: explicit consent/refusal, account-management access after refusal, member-to-member running record isolation via actual RLS, member denial from admin queue/erase, write denial without consent, withdrawal and atomic erasure. No synthetic accounts remained. Enforcement is still off in the live database.
- Discovered that the live TV function was subsequently changed by migration `20261228101053_group_tv_show_participant_display_names` and ignored TV hiding. A rollback-only actual live TV test reproduced the hidden synthetic participant exposure. Applied `20261228221905_ntac_tv_consent_transition` after first testing the candidate in a rolled-back transaction. Retested the live function with a synthetic class/wall and anonymous token: hiding, positive opt-in, and explicit refusal even during compatibility mode all pass. No actual member's choices or records were changed. Legacy participants with no recorded consent still retain the existing recommendation-display behavior while global enforcement is off; this exception must end at the membership consent cutover.
- Nested AuthGate now handles only authentication while EntryGate owns the signed-in routing; prevents legacy onboarding from mounting before the new privacy gate. Source and regression assertions updated. 
- Security advisors still report broad SECURITY DEFINER execution warnings; do not change shared ARC/TG permissions indiscriminately. The final privacy policy, actual account reset/save/relogin and Edge/admin browser regression, and member consent transition remain open. No production public activation or Garmin submission performed.

## Further staged rollout verification — 2026-12-29

- Exact two known NTAC browser origins (GitHub Pages and the private Netlify project) are the default CORS allowlist; explicit configuration still overrides the default. Unrelated origins are not allowed. Password endpoint adds deleted-actor/deleted-target checks and canonical UUID validation; handler and CORS tests passed locally. Production `ntac-admin-password` version 3 ACTIVE, existing JWT/getUser/role checks retained.
- Production atomic erasure endpoint `ntac-admin-delete-member-v2` version 1 ACTIVE. New release client targets v2; the existing client and legacy endpoint remain compatible during transition. At cutover, retire legacy deletion route after new admin UI smoke test. No member account was modified or deleted by these deployments. Actual HTTP signed-in browser smoke test and reset/relogin still outstanding.
- Applied `20261228222629_ntac_explicit_consent_transition`. On live server, explicit refusal/withdrawal blocks training API access and subject health writes even with the global release flag off; members without any new decision retain legacy access until cutover. Account/rights management remains reachable. Candidate tested inside a rollback transaction, migration applied and actual live retest passed. Zero synthetic accounts remain.
- EntryGate now reflects the same explicit refusal/withdrawal rule. Isolated database fixture tests cover legacy no-choice access, refusal, withdrawal, TV and erasure. GitHub CI run 52399034749 passed for commit 8f0876071533380bfccd0b2d9bbd0d3e1e6405fc.
- Existing members have not supplied consent to the new policy. Keep global enforcement off; no consent may be recorded on a member's behalf. Final privacy disclosures require provider-specific retention/foreign processing confirmation and a verified policy; the old app and private Netlify deployment remain in place. Netlify connector requested reauthentication when reading the project status. Public activation and Garmin submission not completed.
