# Khadijah & Qutubuddin — wedding invitation

**Release candidate, not yet ready for distribution.** A dedicated live Mumbai Supabase project has been created and its migration applied. Existing applications are not involved.

## Required before Cloudflare deployment

1. The supplied wedding-media.zip is already committed in the repository root. Its Git blob SHA matches the verified local archive. The build imports seven media files with checksum verification.
2. The hosts approved the exact supplied Kanz-al-Marjaan font repository. The upstream compiled TrueType font is committed under assets/kanz-al-marjaan.ttf (529008 bytes), with its SIL Open Font License in assets/FONT-LICENSE.txt. Source: https://github.com/HatimMasvi/Kanz-al-Marjaan/blob/gh-pages/proof/Kanz-al-Marjaan-Regular.ttf ; upstream font Git blob 8c9136a7be74f5beb177965c488805a043f10ae9. The font's internal name, glyph coverage for all 34 distinct Arabic-script characters currently in the invitation, and GSUB init/medi/fina and GPOS mark features were checked. A WOFF2 conversion and actual shaping/appearance review on devices remain optional optimization and mandatory release QA respectively. No substitute font is used.
3. Verify the religious image, transcription, family wording, calligraphy and map link with the hosts. The original religious paragraph is retained as an image, not a guessed transcription. Verify the function title discrepancy between the printed card and latest brief. Confirm venue footage is appropriate for use.
4. In Supabase dashboard, Authentication > Users > Add user, create the administrator with their own email and strong password. Confirm their email and disable public signups in Auth settings. In SQL editor run, replacing the email:
   `insert into wedding_private.admins(user_id) select id from auth.users where email = 'YOUR_ADMIN_EMAIL';`
   Do not put the admin password in GitHub or config.js.
5. Connect the GitHub repo to Cloudflare Pages. Production branch main; framework None; build command `node build.mjs`; output directory dist. The build refuses missing required assets.
6. In Supabase Authentication URL configuration set the Cloudflare production origin as Site URL. config.js already uses the project's public publishable key, not a service role key.
7. Visit / or /preview for the public wedding invitation with zero allocated guests and disabled RSVP. Visit /admin to sign in. Create a real invitation and copy its /invite#token=... link. The token stays in the URL fragment so it is not transmitted in hosting requests. Generate /family#token=... links from admin. Treat both kinds of link as private. Do not enable analytics or link logging.

## Database fallback

Only for a NEW dedicated project. Never apply this script to Flat Manager or Toys Inventory Manager.
Run supabase/setup.sql once in SQL Editor. It includes schema, security and RPCs in a single transaction. The new Mumbai project already has this migration; do not rerun it there. For a different dedicated project, replace URL and publishable key in config.js and the connect-src host in _headers. Use the public key only. Create and authorize admin as above.

## Security

Private schema, RLS with no permissive policies, token-hash lookup, HMAC-derived reusable links, explicit RPC grants, admin allowlist based on auth.uid(), atomic pending-only RSVP updates, revocation, audit history. RSVP closes at midnight starting January 14, India time. The public SECURITY DEFINER RPCs intentionally permit valid bearer-token guests/family and perform server-side checks. The Supabase advisor flags these intentionally exposed endpoints and deny-by-default private tables; review before release.

## Testing

Live SQL tests passed for guest lookup, partial accept, decline, excess allocation, repeated submission, invalid family token, revoked family link, and denial of direct anonymous access. Tests used rolled-back temporary records. Frontend syntax was checked. Still test actual admin authentication, simultaneous RSVP requests, cutoff boundary, admin correction, mobile Safari/Android/WhatsApp, Windows and Mac browsers, video autoplay, calendar behavior and media appearance. The calendar ICS uses start-only; Google Calendar's start and end timestamps are identical because no duration was specified. Both dashboards now export native XLSX. Run `node tests/regression.mjs` for the 23 source-level regression tests (mock DOM and RPC); `node build.mjs --check-media` checks the archive. The test run passed for ZIP checksums, Unicode/typed Excel cells, formula-injection protection, attendance mathematics, calendar UTC/IST conversion and guest RSVP state transitions. No browser or actual Excel application test is claimed. The earlier Google Maps short link could not be resolved in this environment; verify it on a phone before sharing. No changes to Supabase were made in this follow-up.

Music is configured at /assets/music.mp3. Upload wedding-final-media.zip to the repository root; it includes the exact wallpaper and MP3.

## Atelier guest redesign
The guest-facing site uses a new layered stationery envelope, stamped monogram, a rising invitation insert, separate scroll reveals, editorial wedding cover, custom original botanical SVG, and a refined invitation response sheet. The approved Kanz-al-Marjaan calligraphy font and original artwork remain unchanged. English typography uses self-hosted Cormorant Garamond regular and italic from https://github.com/CatharsisFonts/Cormorant under the SIL OFL. Existing RSVP and administration logic, existing project and database records are preserved. Verify the actual browser animation and artwork with the hosts after Cloudflare deploys.

## Final guest redesign
The nine approved guest changes are implemented. Upload the supplied wedding-artwork.zip to the repository root **without extracting it** (in addition to the existing wedding-media.zip). The build validates both archives and refuses to deploy if the exact approved wallpaper or either SVG is missing. The new opening uses the uncropped original floral texture and full-viewport folds. Each section snaps to a viewport; long content can scroll within its section. Public visitors see Dear Guest and zero RSVP allocation; personalized valid links retain their allocation. The existing database, dashboard and accounting logic have not changed. Real-device visual QA is still required before sending invitations.

## Romantic garden refinement
Both names share one page. Continuous petal rain is confined to the first two pages and runs independently of scrolling; reduced-motion settings are honored. Original blush/dusty rose/sage SVG florals enrich the stationery. Venue time uses system numerals. Calendar selection is automatic: Android and other devices open Google Calendar; Apple devices receive a static ICS file that may preview or download depending on browser. Verify iOS Safari/WhatsApp and Samsung Chrome before distribution. Existing RSVP, family and admin code remain unchanged.

## Garden entrance edition
Upload wedding-garden-art.zip to the root of the repository without extracting it. The build checks required archive members and CRCs; a missing archive blocks publication of the incomplete edition rather than publishing broken images. The archive adds the user's exact supplied logo/swan artwork (white backgrounds removed), original religious artwork split into three trimmed readable sections, and a custom garden illustration. No database changes. Preview on both Samsung Chrome and iPhone Safari before distributing links. The original religious lettering and full Lisan introduction remain unmodified. Full address is preserved in calendar events; only the video overlay is shortened. The new opening uses the same personalized invitation and RSVP RPCs.

## Classical floral refinement
Upload wedding-classical-art.zip to the repository root. The archive contains the exact supplied garden JPEG, used only as the main opening-page backdrop and restrained lower floral accents on the names and closing pages. The old garden illustration is no longer loaded or required. The pillar was intentionally omitted to avoid clutter. New calligraphy seal uses its transparent alpha as an embossed gold mask; closing logo stays navy and gold. Swans glide over 2.5 seconds with more space. RSVP, admin, calendar and database code unchanged.

## Final floral texture revision
Upload wedding-pink-texture.zip in the repository root, keeping all previous media ZIPs. Opening page gates have a wider background crop and higher religious content. The event, RSVP and closing pages use the exact supplied pink floral texture. Closing Arabic salutation and host names are enlarged and logo reduced; existing lower flowers and all animations, calendar and RSVP behavior are unchanged. Confirm actual rendering on mobile before distributing personalized links.

## Bright floral revision
Upload wedding-bright-floral.zip in the repository root alongside all previous ZIPs. Opening page uses supplied bright hanging and lower floral artwork over the pink texture; brighter gold wax emblem and rose petals; updated closing message. Original closing lower floral composition, guest and RSVP logic remain intact. Verify actual rendering on a phone before distributing guest links.

## November 30 wallpaper and music revision
All five stationery pages use the exact supplied 864×1536 embossed floral JPEG with antique gold live text; original floral borders, calligraphy images and envelope artwork stay intact. The venue uses lighter gold for contrast. RSVP, calendar, admin and database are unchanged. Music starts on the envelope tap before guest lookup, loops, has a best-effort volume ramp (mobile browsers may limit volume control), play/mute button and page-visibility pause. Venue video remains muted. Upload wedding-final-media.zip unextracted to the repository root; production build refuses publication if either asset is missing. Test playback and visuals on iOS and Android before distributing.

## December ivory and maroon edition
Upload wedding-maroon-background.zip unextracted to the repository root. Exact supplied 735×1003 ivory texture; editable approved opening text in Kanz-al-Marjaan (all Arabic letters supported; ❋ uses fallback). Original gold name generator unchanged. Compact venue typography with ivory backing, three hosts, bigger closing date, arrow-only cues, petals behind reading content. No database, RSVP, admin or audio changes. Actual mobile visual and Arabic shaping QA remains necessary.
