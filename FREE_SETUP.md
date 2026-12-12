# Ascent · zero-cost deployment

## 1. Keep spending at zero

Use a new Supabase **Free** organization and project, a Netlify **Free** team, a GitHub Free public repository, the included netlify.app hostname and an optional Google OAuth web client. Keep billing disconnected. Never add a payment method, buy credits, choose metered add-ons, enable phone authentication or switch to paid SMTP. If any setup screen asks for payment, stop. Downtime or postponing a deployment is preferable to spending money.

Limits checked 12 December 2026. Verify current terms before creating resources.

* [Netlify pricing](https://www.netlify.com/pricing/) describes a hard 300-credit monthly limit on the current Free plan. Production deploys, requests, bandwidth and compute consume credits. The team can pause when exhausted. Keep deploy frequency low. [Scheduled Functions](https://docs.netlify.com/build/functions/scheduled-functions/) are available across plans, operate on published deploys and have a 30-second limit. They are not guaranteed to run during a pause.
* [Supabase pricing](https://supabase.com/pricing) lists 500 MB Postgres, 1 GB Storage and 5 GB egress plus 5 GB cached egress per free project. Inactive projects may pause after one week. No uptime or durable backup guarantee. Monitor usage and keep independent local copies. The 10 MB attachment limit is per object. Replaced and removed attachments can still consume storage. Public code does not require open registration. Restrict signups after onboarding if this is a personal site.
* [Default Supabase email](https://supabase.com/docs/guides/auth/auth-smtp) is for testing. It is restricted to addresses on your project team and currently allows two messages per hour. Verification, owner transfer and recovery can exhaust this. Use your own project-team email for the owner. Never grant students project access just for email. For other students prefer Google sign-in. Reliable general email registration and recovery require a separately verified zero-cost SMTP option. If unavailable, wait or use Google. No paid fallback is enabled.
* An optional profile phone is unverified and stored only in the private profile table. It cannot authenticate or recover an account.

## 2. Database and authentication

1. In a dedicated blank Supabase Free project, open SQL Editor and run supabase/migrations/001_ascent.sql once. It creates private, user-scoped study and profile tables, a private ascent-files bucket and two narrow scheduler functions. Do not apply to an existing conflicting schema. Confirm RLS is enabled and there are no unrelated permissive storage policies. No service-role key is needed anywhere.
2. In Auth enable email/password and **Confirm email**, disable anonymous sign-ins and phone, require 12+ characters, keep secure password changes and the built-in auth rate limits. Do not raise limits to work around free quotas. Enable the password change notification template where available. [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits).
3. In the dashboard API settings copy the project URL and **publishable** sb_publishable_ key. These are browser-visible by design. Never use an admin, secret or service-role key. Access protection comes from RLS. Profile and workspace reads/writes must match auth.uid(). File names must start with that user's UUID directory. Other users cannot write the shared report.
4. Pick the exact Netlify site name. With https://my-ascent.netlify.app as the example, set Supabase Site URL to that origin. Allow only the exact redirect URLs https://my-ascent.netlify.app/callback and https://my-ascent.netlify.app/recover. Add localhost equivalents only in a separate test project. Keep the default ConfirmationURL links for signup and password recovery. PKCE requires opening the link in the original browser and profile. Avoid tracking wrappers and mail clients that pre-open links.
5. For the local transfer command, add the Supabase template variable {{ .Token }} to the **Magic Link** email template. Use only your verified project-team address. Do not paste the code into chat. This email OTP is separate from browser recovery.
6. Google OAuth is optional. In Google Cloud configure the consent screen and a Web application OAuth client with openid, email and profile. Use the Supabase-provided redirect URI, normally https://PROJECT_REF.supabase.co/auth/v1/callback. Enter the client ID and secret only in Supabase Auth → Providers → Google. Add your account as a test user if the consent screen is in testing. The browser returns via /callback, where Supabase JS exchanges the code with PKCE. Supabase handles provider identities and its own verified-email linking rules. No email match imports legacy study data.

## 3. Optional daily monitoring

The included Netlify function runs at 03:15 UTC. It checks official 2027 CS and GA PDF hashes, the document index and dated notices. A changed hash can be a formatting change. Review the source manually. No syllabus is auto-applied. The site shows the last saved report or the bundled snapshot with a warning. If you skip the scheduler, remove the monitor schedule block and function from the deployment copy before publishing, or runs will fail and may consume credits.

Generate a scheduler secret and its SHA-256 digest once in a private local terminal.

    python -c "import secrets,hashlib; s=secrets.token_urlsafe(48); print(s); print(hashlib.sha256(s.encode()).hexdigest())"

Save the first line in Netlify as ASCENT_MONITOR_SECRET for the production function runtime. Never commit it. Use **only the second line** in Supabase SQL Editor.

    insert into ascent_private.scheduler(hash)
    values (decode('REPLACE_WITH_SECOND_LINE_HEX','hex'));

The function uses the publishable key and this capability to read/write only the shared report through RPC. No admin key is required. A first successful production run should update Notices. Inspect the last successful timestamp and warnings. Keep the project URL and publishable key available to both builds and functions.

## 4. Local verification and publication

From the extracted clean ZIP with Node 22+ and Python 3.11+ run the following. The dummy values are for offline tests only. Use a new shell or replace them with real publishable settings for a real build.

    npm ci
    npm test
    npm audit
    export SUPABASE_URL=https://test.supabase.co
    export SUPABASE_PUBLISHABLE_KEY=sb_publishable_test
    npm run build
    python -m pip install requests werkzeug playwright
    python cloud/test_migration.py
    python cloud/browser_test.py
    python cloud/browser_test.py --launch

On Windows PowerShell use $env:SUPABASE_URL and $env:SUPABASE_PUBLISHABLE_KEY instead of export, set CHROMIUM to your Chrome executable, and use WSL if python3 is unavailable. The browser test mocks all Supabase requests. PGlite runs real PostgreSQL policies with simulated Supabase schemas. Neither proves hosted configuration. The two environment values are read from the process, not automatically from .env.example.

After explicit publication approval, create an empty GitHub Free public repository. Review the MIT license and third-party notices. Use a new directory containing only the allowlisted source archive, never the original Git history, working folder, data directory, credentials or backup. Check the file list against .release-files. Copy no secrets into it. From that directory before installing dependencies:

    git init -b main
    git add .
    git diff --cached --name-only
    git commit -m "Ascent free edition"
    git remote add origin https://github.com/ponnapallisaidinesh-commits/gate-cs-2028-ascent.git
    git push -u origin main

After separate deployment approval, import that repo on Netlify Free. Review the team plan and credit meter. Keep the root netlify.toml settings, build command npm run build and publish folder dist. Supply the two real public values in Netlify settings and the private function value only as described above. Do not expose credentials to untrusted preview builds. Keep the netlify.app hostname. Never use the old paid-server runbook for this edition.

## 5. One-time owner transfer

1. Keep the old system unchanged. Stop editing and take a consistent offline copy with study.db and every original file-* object together in a private directory outside the source. Retain another independent backup. Use the original v1 private backup if available, extracting into a new directory and naming the extracted snapshot.db copy study.db. The v2 personal JSON export cannot replace an operator database snapshot.
2. Sign into the intended new Supabase account, verify your email and **do not save any study changes yet**. A workspace is created only on first save. If cloud progress exists the import refuses to replace it. Sign out before running the transfer. Wait for email limits to reset if needed.
3. From a trusted local machine run the following, using the real hosted URL and public key.

    python cloud/migrate.py "/private/backup-folder" --project https://PROJECT_REF.supabase.co --key sb_publishable_REPLACE

4. The original password is checked offline against the SQLite hash. Enter the existing verified destination email, then the single-use code from Supabase, and confirm the destination again. The tool opens SQLite read-only. It verifies file bytes after upload, then inserts the full versioned document and verifies the returned data. No original password, hash, session or secret is transferred. The new account uses Supabase credentials. Network interruption can leave orphan uploads. A retry accepts only byte-identical existing paths and never overwrites a workspace. If a save succeeded but verification failed, inspect cloud data before any retry. The default is original owner ID 1. Other local password users require their own proof and --uid. Provider-only records without a local password require separate verified handling.
5. Sign back in on Windows and Android. Compare tasks, notes, attachments, reviews, map versions and mock results. Verify a different account cannot access them. Test Google cancellation, inbox links and password recovery on the actual site. Keep the old backup for rollback. Do not edit both copies concurrently. Settings → Private backup exports study.json and referenced files, including map history. It does not include credentials or a full Postgres restore. Protect downloaded ZIPs. An account password reset does not instantly invalidate already-issued access tokens. Keep short JWT lifetimes suitable for your session policy.
