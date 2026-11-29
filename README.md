# Khadijah & Qutubuddin — wedding invitation

**Release candidate, not yet ready for distribution.** A dedicated live Mumbai Supabase project has been created and its migration applied. Existing applications are not involved.

## Required before Cloudflare deployment

1. Extract the supplied wedding-media.zip into this repository root, preserving the assets/ folder. The repository does not currently contain the binary assets.
2. Verify whether Kanz-al-Marjaan is the intended Alkanz font: https://github.com/HatimMasvi/Kanz-al-Marjaan (OFL-1.1; UFO source). Build the approved font following upstream instructions and install as assets/alkanz.woff2 with the upstream OFL.txt. Do not substitute a different font. Preview deliberately warns and hides live Arabic text if the font does not load.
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

Live SQL tests passed for guest lookup, partial accept, decline, excess allocation, repeated submission, invalid family token, revoked family link, and denial of direct anonymous access. Tests used rolled-back temporary records. Frontend syntax was checked. Still test actual admin authentication, simultaneous RSVP requests, cutoff boundary, admin correction, mobile Safari/Android/WhatsApp, Windows and Mac browsers, video autoplay, calendar behavior and media appearance. The calendar ICS uses start-only; Google Calendar's start and end timestamps are identical because no duration was specified. Export currently uses Excel-compatible UTF-8 CSV, not native XLSX.

Optional music: place approved audio at assets/music.mp3 and set music: "/assets/music.mp3" in config.js. No music is currently configured.
