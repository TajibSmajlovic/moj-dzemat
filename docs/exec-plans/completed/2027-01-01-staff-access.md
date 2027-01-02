# Delegate editorial work and invite staff

Status: completed
Updated: 2027-01-02
Owner: Application maintainer

## Acceptance criteria

- [x] The first seed assigns only configured administrators. Reruns preserve later choices.
- [x] The server and navigation give each person only their assigned areas, including media and shared forms.
- [x] Administrators can invite, resend, grant roles, suspend, restore and promote. The last active administrator stays protected.
- [x] Each invitation uses existing first-password setup. Access changes invalidate stale credentials.
- [x] Focused tests and browser checks cover delegation, denied requests and recovery.
- [x] Run full verification before opening the pull request.

## Starting state and decisions

At 46a0cd0 all authenticated accounts can edit everything. The 29 admin route files
share a session guard. Reset links bind to the password version alone. The seed runs
at every startup. Keep four application permissions and editable, additive roles.
Only the protected Administrator role manages people, roles and shared settings.

## Results

1. The migration preserves identity and attribution, disables existing accounts
   and installs ordinary roles. The protected role marks the first successful
   bootstrap. A fresh setup and an upgrade through all 19 migrations passed
   on disposable SQLite databases. The upgrade preserved an existing password
   and post author, dropped the session and kept the unlisted account disabled.
2. All 29 admin paths use the route policy. The server receives relative file
   patterns, so the middleware normalizes the leading slash. Content-only
   edits preserve project links. Project-only news operations check publication
   at read and write time. Contact choices expose only callable details.
3. The two management screens share the invitation and reset flow. Account
   and role writes revoke sessions and password links only for changed access.
   Tests cover protected roles, administrator concurrency, duplicate invitations,
   failed delivery and suspension followed by restoration.
4. Both menus share the same three groups. Permission filtering removes empty
   groups and a single group needs no heading. Integration tests rendered both
   menus for an administrator and checked the sidebar for project-only and
   mixed access.
5. Users and roles introduced centered dialogs. The other admin editors now
   use the same layout. On phones, short confirmations stay compact and editing
   forms fill the screen. Navigation keeps its drawer.

## Verification

- Before the final grouping change, `npm run check:push` passed all static
  checks and 1,121 tests. The OCR fixture required loopback access.
- Brave passed 34 production-build tests for staff, authentication, guides and
  projects. Storybook passed 66 checks for access, guides and projects across
  both themes. Manual checks on the isolated runtime covered invitation,
  promotion, suspension, restoration and project pages from 320 to 1440 px.
- After grouping, all 424 integration tests passed, including three new
  navigation tests for the desktop sidebar and mobile drawer.
- After converting the remaining editors, Brave passed 65 production-build
  tests and 140 Storybook checks across both themes. All 424 integration
  tests passed again. Project news search moved 346 px when results emptied.
  Reserving space for results kept the field still, now covered by a browser test.
- Playwright in Brave checked all 11 additional editors at 320, 375, 820 and
  1440 px. Tab stayed inside each dialog and Escape returned focus to its
  opener. The mobile menu still opened from the left. Checks also covered
  landscape, display cutouts, reduced motion and 125% text. A previous save
  message obscured a validation error at 320 px. Opening a dialog now clears
  old messages while allowing new ones to appear.
- Before opening PR #259, `npm run agent:verify` passed all checks, including
  the end-to-end, PWA, Storybook, visual review and runtime smoke suites.
  After merging master, focused access and presence tests passed and the
  pre-push checks passed 1,126 unit and integration tests.
- Real delivery through the production sender was not tested. The local inbox
  was used for mail. The staff access upgrade procedure in `docs/RELIABILITY.md`
  calls for a production sender check and a test invitation to a controlled
  mailbox. The isolated runtime is stopped.

## Recovery

Before production migration, verify a recoverable database backup and compare the
configured addresses with existing accounts. After cutover, only use a release that
enforces roles. An older release grants every account full administrative access.
