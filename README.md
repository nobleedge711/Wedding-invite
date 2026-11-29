# Khadijah & Qutubuddin — wedding invitation

**Release candidate, not yet ready for distribution.** A dedicated live Mumbai Supabase project has been created and its migration applied. Existing applications are not involved.

## Required before Cloudflare deployment

1. Upload the supplied wedding-media.zip directly to the repository root (GitHub > Add file > Upload files). Do not unzip it. The build imports the seven approved asset paths, verifies sizes and checksums, and does not publish the ZIP itself. Alternatively commit the individual files under assets/. The binary archive has not been transferred to GitHub in this session.
2. Al Kanz and Kanz-al-Marjaan are distinct fonts. The supplied GitHub source is Kanz-al-Marjaan (OFL-1.1), not the requested Al Kanz. The developer lists Al Kanz separately at https://nujoomapps.com/product/al-kanz-fonts/. Obtain the genuine Al Kanz web font and verify permission to convert, redistribute in a public repository and self-host. Install the approved WOFF2 as assets/alkanz.woff2 and its applicable license as assets/FONT-LICENSE.txt. The production build deliberately fails without these files. Do not substitute or mislabel another font. Verify Arabic shaping, diacritics, and legacy Al Kanz encoding on the actual website.
3. Verify the religious image, transcription, family wording, calligraphy and map link with the hosts. The original religious paragraph is retained as an image, not a guessed transcription. Verify the function title discrepancy between the printed card and latest brief. Confirm venue footage is appropriate for use.
4. In Supabase dashboard, Authentication > Users > Add user, create the administrator with their own email and strong password. Confirm their email and disable public signups in Auth settings. In SQL editor run, replacing the email:
   `insert into wedding_private.admins(user_id) select id from auth.users where email = 'YOUR_ADMIN_EMAIL';`
   Do not put the admin password in GitHub or config.js.
5. Connect the GitHub repo to Cloudflare Pages. Production branch main; framework None; build command `node build.mjs`; output directory dist. The build refuses missing required assets.
6. In Supabase Authentication URL configuration set the Cloudflare production origin as Site URL. config.js already uses the project's public publishable key, not a service role key.
7. Visit /preview for the non-persistent sample invitation, /admin to sign in. Create a real invitation and copy its /invite#token=... link. The token stays in the URL fragment so it is not transmitted in hosting requests. Generate /family#token=... links from admin. Treat both kinds of link as private. Do not enable analytics or link logging.

## Database fallback

Only for a NEW dedicated project. Never apply this script to Flat Manager or Toys Inventory Manager.
Run supabase/setup.sql once in SQL Editor. It includes schema, security and RPCs in a single transaction. The new Mumbai project already has this migration; do not rerun it there. For a different dedicated project, replace URL and publishable key in config.js and the connect-src host in _headers. Use the public key only. Create and authorize admin as above.

## Security

Private schema, RLS with no permissive policies, token-hash lookup, HMAC-derived reusable links, explicit RPC grants, admin allowlist based on auth.uid(), atomic pending-only RSVP updates, revocation, audit history. RSVP closes at midnight starting January 14, India time. The public SECURITY DEFINER RPCs intentionally permit valid bearer-token guests/family and perform server-side checks. The Supabase advisor flags these intentionally exposed endpoints and deny-by-default private tables; review before release.

## Testing

Live SQL tests passed for guest lookup, partial accept, decline, excess allocation, repeated submission, invalid family token, revoked family link, and denial of direct anonymous access. Tests used rolled-back temporary records. Frontend syntax was checked. Still test actual admin authentication, simultaneous RSVP requests, cutoff boundary, admin correction, mobile Safari/Android/WhatsApp, Windows and Mac browsers, video autoplay, calendar behavior and media appearance. The calendar ICS uses start-only; Google Calendar's start and end timestamps are identical because no duration was specified. Both dashboards now export native XLSX. Run `node tests/regression.mjs` for the 16 source-level regression tests (mock DOM and RPC); `node build.mjs --check-media` checks the archive. The test run passed for ZIP checksums, Unicode/typed Excel cells, formula-injection protection, attendance mathematics, calendar UTC/IST conversion and guest RSVP state transitions. No browser or actual Excel application test is claimed. The earlier Google Maps short link could not be resolved in this environment; verify it on a phone before sharing. No changes to Supabase were made in this follow-up.

Optional music: place approved audio at assets/music.mp3 and set music: "/assets/music.mp3" in config.js. No music is currently configured.
