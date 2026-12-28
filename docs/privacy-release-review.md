# NTAC privacy release review — 2026-12-28

Status: DRAFT. Do not merge or submit this URL to Garmin until the release gates below are resolved. The public static page explicitly labels itself as a review document and has no effective date. This branch does not enable watch collection or change database records.

## Verified baseline

- Repository inspected at `dd3edfca38667d91d6a22c4c372058a583be698d`.
- Project `tdhdmlhwahxcadoeywxi`, Seoul `ap-northeast-2`, organization Free plan (connector metadata).
- Only schema, configuration and code were inspected; no member records were exported.
- `profiles`, `running_profiles` and private heart-rate settings have RLS enabled. This is not proof that every policy or RPC grants the intended scope.
- Current `ntac_disable_member_account` blocks app access and disables memberships. The Edge Function then soft-deletes the Auth account, retaining profile/PT/training records. A successful response is not full erasure.
- `EntryGate` signup has one general privacy checkbox; `AuthGate` setup has another general consent statement. Neither is a complete record of separate health data/league/foreign transfer consents.
- Pulsoid widget URL and sharing settings are stored in the private schema. TV rendering retrieves the external widget; this is separate from the planned Garmin/Zepp integration.
- Weekly report generation in `weeklyAthleteReports.js` uses local `analyzeAthleteWeek`, not an external model call. This finding does not certify all operator activity outside the app.
- Run Trainer currently saves prescription/pace/RPE/start/completion fields, not a measured distance stream.
- Public business contact approved by the operator: `budcompany.kr@gmail.com`.

## Proposed delivery

- `web/public/privacy.html`: independent static policy page. It loads without sign-in, JavaScript, database access, external fonts or trackers. Intended final URL: `https://loveseol716-ops.github.io/ntac-platform/privacy.html`.
- Reusable policy/contact links on welcome, login, signup, member shell and profile dialog. Signup opens item/purpose/retention information in a new tab so typed form fields remain intact.
- No migration, credentials, collection endpoints or account deletion operation is included.

## Release gates

1. **Operator decisions confirmed (2026-12-28):** launch the current web app as a public service; delete member/training/health records on withdrawal except applicable statutory retention; do not add an external member backup. This is not authorization to delete existing members now, nor evidence that historical copies do not exist. Existing off-app exports/sharing remain unverified.
2. **Erasure procedure:** map all user foreign keys and retained free text; separate any legitimate transaction retention from health/training data; implement or document a verified manual erasure workflow with access block, verification, deletion/anonymization, external-copy handling and result notice. Do not equate `deleteUser(id, true)` with record deletion. Never test against a real member.
3. **Consent:** item-level required/optional purpose and retention; separate health information consent; consent version/time and withdrawal; TV and future league disclosure scope. Do not infer retrospective consent from policy publication.
4. **Provider facts:** identify actual Supabase contracting entity, Auth email delivery provider, log/backup processing countries and schedules, applicable subprocessors, transfer basis and refusal consequences. Main DB location does not settle all processing locations.
5. **Retention:** confirm operator copies; distinguish Supabase Free API/DB log access period (1 day) from internal system/security logs. DPA project/account termination deletion periods must not be misapplied to deleting a single member while the project stays active. Official backup documents include different historical statements; confirm actual project conditions rather than claiming “no backup exists.”
6. **Publication:** replace all pending paragraphs with confirmed operational statements; remove draft label/noindex; set effective date/version; check required policy sections and current access controls; publish and verify public URL + existing app functionality. Only then resume Garmin form submission.
7. **Hosting:** GitHub Pages' published limits restrict commercial SaaS and sensitive transactions. Prepare the current React/PWA for Netlify, preserving Supabase. See `docs/web-release.md` for cutover order. No new host has been provisioned and no production URL has changed.

## External workflow status

- Zepp onboarding inquiry already sent from/reply-to `budcompany.kr@gmail.com`; awaiting support. Do not resend the same inquiry.
- Garmin access form not submitted. The browser draft is not durable application storage; restore from the saved registration document when resuming.

## Primary references

- https://www.privacy.go.kr/front/bbs/bbsView.do?bbsNo=BBSMSTR_000000000049&bbscttNo=20885
- https://www.privacy.go.kr/front/contents/cntntsView.do?contsNo=367
- https://supabase.com/terms
- https://supabase.com/legal/customer-resources/data-processing-addendum
- https://supabase.com/legal/customer-resources/subprocessor-list
- https://supabase.com/docs/guides/observability/logs
- https://supabase.com/kb/faqs/platform/free-plan-backups
- https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement
