# Security policy

Report security problems through GitHub private vulnerability reporting on the project repository. The maintainer must enable this before public launch. If unavailable, request a private contact channel without publishing technical details. Include affected release, expected behavior and impact using synthetic examples only. Never post credentials, recovery links, raw account records or attachments.

## Trust boundaries

- Supabase verifies identity. PostgreSQL RLS compares each workspace and profile with auth.uid(). The private bucket restricts reads, inserts and deletes by UUID folder. Use a clean project without overlapping policies. Do not disable RLS or make the bucket public.
- The frontend contains the publishable key. The monitor capability authorizes the shared report only. Keep it out of Git and rotate it if exposed by replacing its SQL digest and Netlify function value. Invalidate affected sessions and review provider logs after suspected credential exposure.
- Browser sessions are sensitive. Use HTTPS and trusted devices. Existing inline dashboard controls require inline script permission. Treat uploaded files as untrusted, even after format checks. No malware scanning is provided.
- Keep local SQLite files and ZIP backups outside the repository on encrypted storage. Only release the explicit .release-files list. Never push the development repository's history or a directory containing private data.
- Before public signup, review abuse limits, provider quotas and applicable privacy and deletion requirements. See [AUTH.md](AUTH.md) and [FREE_SETUP.md](FREE_SETUP.md).
