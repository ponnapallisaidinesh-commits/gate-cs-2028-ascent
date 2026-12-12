# Ascent · GATE CS 2028

A responsive study planner for GATE Computer Science. Ascent turns a prerequisite-based syllabus into daily tasks and reschedules unfinished work. The examination date is provisional and editable. Ascent is independent of the GATE organizers.

![Desktop dashboard with synthetic progress](screenshots/dashboard.png)

<details><summary>Mobile dashboard</summary>

<img src="screenshots/mobile.png" alt="Mobile daily mission with synthetic progress" width="310">

</details>

## Features

- A default 420-day plan across 14 subjects, 152 objectives and lessons, and 75 linked resources.
- Markdown notes, private attachments, editable concept maps, past-paper links, error tracking and mock logs.
- Spaced reviews, progress charts, workbook and CSV exports, and personal ZIP backups.
- Optional scheduled checks of official documents and notices. Changes require manual review.

## Architecture

Python prepares the catalog at build time. JavaScript computes schedules in the browser. Netlify serves the static build and runs the optional daily function. Supabase provides Auth, PostgreSQL and private object storage. No persistent data depends on the lifetime of a function. Row Level Security enforces ownership. See [authentication](AUTH.md) and [security](SECURITY.md).

## Local build and tests

Use Node 22+ and Python 3.11+. From the clean source directory run:

    npm ci
    npm test
    npm audit

Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in your shell. Then run:

    npm run build
    python -m http.server 8000 --bind 127.0.0.1 --directory dist

The simple server previews the sign-in page. For local routing, mocked callbacks and synthetic workspace tests use the browser test in [FREE_SETUP.md](FREE_SETUP.md). Never point tests at student accounts.

## Deployment

Follow the [free setup and migration guide](FREE_SETUP.md) for the SQL migration, email restrictions, Google OAuth redirects, optional monitor secret, GitHub publication and Netlify build. Use the clean source archive. Never import a live database into Git. Free plans impose hard usage limits and can pause. Public email delivery requires separate verification.

## License

[MIT](LICENSE) covers original code. Dependencies retain their licenses. Linked course material, examination papers and official documents remain with their respective owners. The source release includes reference links and dated notice summaries, not copies of third-party lectures or papers.

[Contributing](CONTRIBUTING.md) · [Report a security concern](SECURITY.md)
