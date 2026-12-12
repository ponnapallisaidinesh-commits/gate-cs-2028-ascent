# Authentication and data ownership

The public build uses Supabase Auth with PKCE. Only the project URL and a publishable key belong in the browser. The private monitor capability belongs in the Netlify function environment. A database password, service-role key, Google client secret or SMTP password must never be put in this repository or in frontend variables.

## Before enabling signups

1. Apply the single migration and enable email confirmation, password strength checks, secure password changes and Auth rate limits. Disable anonymous and phone sign-in. A profile phone is unverified and is never an identifier for sign-in or recovery.
2. Set the exact production HTTPS site URL. Allow only its /callback and /recover routes. Use the same browser for signup and recovery links. The app exchanges the one-time code using the stored verifier. The recovery screen requires a recovery flow. Never paste a link or code into a support ticket.
3. In Google Cloud allow the Supabase callback https://PROJECT_REF.supabase.co/auth/v1/callback. Put Google credentials only in the Supabase provider settings. Test consent, denial and an independent Google account. A verified Supabase identity never automatically receives local study data.
4. Test actual delivery before advertising email access. Supabase default mail is restricted to project-team addresses. Do not give students administrative access to receive mail. Use Google or an independently verified zero-cost SMTP service if available. If neither works, defer public registration.
5. Validate the deployed URL on desktop and mobile. Check signup, refresh, password recovery, logout, and denial of another account's data and file path. Dashboard logout ends the current session. Profile also supports revoking other or all refresh sessions. Issued access tokens may remain valid until expiry.

## Migration

Follow [FREE_SETUP.md](FREE_SETUP.md#5-one-time-owner-transfer). The local tool requires the existing password and a verified email code for the target. It copies only study data and attachments into an empty destination. It never transfers the old hash. Preserve the offline backup. If verification fails, pause writes and continue on the original installation. Reconcile any later cloud edits before retrying. Do not delete or overwrite either workspace to force a retry.
