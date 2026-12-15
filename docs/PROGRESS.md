# Development progress (14 December 2026)

## Completed
- Backend: authentication, profiles, administrators, roles, content workflow, uploads, enquiries, notifications, audit logs, dashboard, public content API.
- Admin panel: all pages in the brief, plus approvals, enquiries and roles.
- Public site connected to published content and the three forms now save to the database.
- Initial import of the website's content.

## Test results
- Server: 27 of 27 tests pass; type check and build pass.
- Client: build passes; lint has warnings only (mostly pre-existing effect and fast-refresh notes).
- Browser, by hand (development): 22 public pages rendered with no console errors or horizontal overflow; call-back, contact and service registration forms saved; Marathi switch; one page at phone width; admin sign-in page renders.

## Not verified
- **Admin panel screens after sign-in have not been exercised in a browser.** The API under them is tested; the screens are only build-checked.
- Publishing from the panel and seeing it on the public site has been tested through the API, not by clicking.
- Full responsive and visual comparison with the original site.
- Production mode (it cannot start without SMS).

## Fixed during testing
- Marathi vowel signs were stripped from uploaded file names.
- Head office registration and contact forms failed on submit.
- Content import failed on an empty database after website files were renamed.

## Changes after first review
- Sign-in page redesigned to the supplied layout, with show-password button.
- CAPTCHA is now 6 digits with smoother digits.
- Super Administrator may approve their own changes (bank representative's decision); Approve, Reject and Publish added to the approvals list.
- Sessions now last until sign-out or two minutes after the tab closes (bank representative decision; replaces the 20-minute idle and 8-hour limits).
- "Get in Touch" form has an optional message and opens from every page (the chatbot button did nothing away from the home page).
- Only the Super Administrator receives all notifications; others receive enquiry notifications only. Popups after sign-in.
- Added `reset:superadmin`, `db:studio` and `server/prisma/create-database.sql`.

## Latest changes (documents, OTP boxes, Marathi names)
- Documents tab on the four deposit pages and a Documents Required row on the five loan pages, English and Marathi (`translations.js`). Pages already imported before this change still show them (`client/src/utils/documentsText.js`); a fresh `npm run seed` also puts them in the admin panel.
- Branch, ATM and leadership names and addresses are now bilingual in the admin panel. Entries stored in English only show Marathi where the website already knows the wording (`client/src/data/knownMarathi.js`).
- Admin sign-in: one box per OTP digit; every password box has a show/hide eye.

## Known limitations
- No SMS OTP provider.
- Rate limits are per process.
- Site search uses its static index.
- No scheduled cleanup of expired sessions or unused uploads.
- Main client bundle is about 950 kB and banner images are about 2 MB each (images were already so).

## Decisions taken with the bank's representative
- Backend built from nothing (none existed).
- Customer and account numbers stored encrypted, shown masked, reveal logged.
- Branch and ATM pages show the same selection as before; full lists wait as drafts.

## Remaining
SMS provider; admin screen browser testing; bank review of content; deployment.
