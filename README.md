# Vikas & Sakshi · Morpankh

A mobile-first English wedding invitation. HTML, CSS, JavaScript, fonts, illustrations and an original instrumental track are bundled locally. No build, package installation or third-party runtime is required.

## Preview

Extract the ZIP and open `dist/index.html` in a recent browser. Tap anywhere on the cover. Audio starts only after a tap, subject to device settings. The music button toggles playback. Reduced-motion preferences are respected.

To collect replies on your own machine, use Node.js 22 or later. From the extracted folder run

~~~sh
npm start
~~~

Open [localhost:3000](http://127.0.0.1:3000/). Restart the server after changing the configuration. Run `npm test` to validate the supplied configuration and the RSVP handler.

To try the replies and the admin page together before deploying, run `npm run preview` and open [localhost:3000](http://localhost:3000/) and [localhost:3000/admin](http://localhost:3000/admin). The password is `preview-password`. It uses sample replies in memory and forgets changes when stopped.

## Personalize once

Edit **dist/config.js**. Keep the quotation marks and commas. This file is served to guests. Keep private information and API keys out of it.

| Setting | What to change |
| --- | --- |
| `groom`, `bride`, `join`, `city` | Names, joining word and city on the invitation |
| `date`, `time`, `timezoneOffset` | Wedding date in YYYY-MM-DD, optional 24-hour HH:MM, UTC offset. A blank time hides the time and counts down to midnight at the start of the wedding day. |
| `sections` | Set individual sections to false to hide them. Story and gallery are disabled and empty. To restore either, add content in its array and enable the corresponding section. |
| `cover`, `invitation`, `headings`, `families`, `story`, `footer` | Visible copy, family lines, blessings, couple’s story and optional credit |
| `venues` and `mainVenue` | Set the venue name and address. The venueCards list controls the reception and marriage headings, city and order. The dates follow the corresponding events. Paste a verified Google Maps URL in `map` to replace the default address search. Set `directions` to false to hide the button. |
| `events` | One entry per ceremony. Set `date` or `time` to the string `"wedding"` to inherit that value. A venue key connects to `venues`. Items also populate the RSVP choices. Optional attire examples appear in the config comments. |
| `gallery`, `artwork`, `music` | Point to files under `dist/assets`, using paths relative to `dist`. Use square portraits and a portrait or square gallery. The transparent hand images need the same proportions and fingertip positions as the originals. |
| `theme`, `motion` | Set text colors, fonts, background shades, column width, star and petal counts. A cover speed of 2 plays twice as fast. |
| `publicURL` | After publishing, enter the full HTTPS invitation URL for sharing. When blank, the share button uses the current HTTPS address and strips guest names and trackers. |

Optional link parameters work without rebuilding, for example `?lang=en&groom=Vikas&bride=Sakshi&guest=Sharma%20Family`. This version is English only. Names in the link override the display names. Family lines, story and ceremony text remain as written.

## Review before sharing

The schedule uses the earlier invitation and later timing corrections. The 31 January ring ceremony and dinner appear together from 5 PM in Kota. Nikasi and departure appear together at 6 AM on 11 February. The Panigrahan and Vidaai times are blank. Confirm the local ritual times and venues. The home pickup address and telephone numbers are intentionally omitted. The map buttons use search queries until you provide verified pins.

The family introduction is for the groom’s family. Edit the families list to update the relationships and names. The section heading and footer signature are in headings.families and familySignature. The framed couple portrait and the illustrated ceremonies can be replaced in the configuration. See **CREDITS.md** for artwork sources and reuse notes.

## Deploy with Vercel and Supabase

Vercel serves `dist/` and runs `api/rsvp.mjs`, which saves each reply to a Supabase table. There is nothing to build or install.

1. **Supabase.** Create a project at supabase.com. Open **SQL Editor**, paste all of `supabase/schema.sql` and run it.
2. **Keys.** Copy the project URL (`https://<ref>.supabase.co`) and, under **Project Settings > API Keys**, a **secret** key (`sb_secret_...`). Do not use the publishable or anon key.
3. **Vercel.** Push this folder to a private GitHub repository and import it in Vercel, or run `npx vercel` here. Keep the detected settings; `vercel.json` supplies them.
4. **Environment variables.** In the Vercel project add `SUPABASE_URL` and `SUPABASE_SECRET_KEY`, then **redeploy**. Variables do not reach deployments that already exist.
5. **Check.** Open `https://<your-site>/api/rsvp`. It should show `{"available":true}`. Send a test reply, then delete it in Supabase.

### Admin page

Add an `ADMIN_PASSWORD` environment variable of at least 10 characters and redeploy. Then open `https://<your-site>/admin` and enter it. There is no username. Anyone with the password can read, add, edit and permanently delete replies, so use a long phrase that is not easy to guess. Sign-in lasts 24 hours. Changing the password and redeploying signs everyone out.

If you ran `supabase/schema.sql` before the admin page existed, run it again. It keeps existing replies and adds the permissions for editing and deleting. The admin page works on Vercel, not with `npm start`. Use `npm run preview` to try it locally.

You can also read replies in Supabase under **Table Editor > rsvps**, where you can also export a CSV. `npm run export` covers only replies saved by the local Node server.

If `/api/rsvp` shows `{"available":false}`, the reason is in the Vercel project's logs. Until it is fixed, the form falls back to a WhatsApp draft, which is not stored. Supabase pauses free projects after a period of low activity, so check this page before sending invitations and from time to time until the wedding.

The secret key belongs only in Vercel's environment variables. Never put it in `dist/`.

## RSVP options

- **auto** is the default. With the bundled Node server, replies are saved on the server. On Vercel they are saved to Supabase. On static hosting or when opened directly, the form opens WhatsApp with an editable reply. The guest must choose a recipient if the number is empty, then send the message. Static hosting does not store replies.
- **whatsapp** always opens a draft. Set `rsvp.whatsapp` to an international number, digits only, including the country code. This makes the number visible in the site configuration.
- **server** posts only to the bundled server or the Vercel function. A success message appears after the write succeeds. Use this mode for a self-hosted invitation that should never fall back to WhatsApp.
- **endpoint** posts JSON to `rsvp.endpoint`. The endpoint must accept POST with a JSON body and allow the site origin if hosted elsewhere. A 2xx response indicates success. The fields are `name`, `attendance` (yes or no), `guests` (number), `events` (list of names), `phone` and `message`.

The Node server stores one JSON record per submission in `responses/rsvp.jsonl`. Run `npm run export` to create `responses/rsvp.csv`. Only the host can read these files. The HTTP endpoint never lists replies. Each submission is a new record. Keep this directory private and use persistent storage when hosting.

## Other hosting

For static hosting, upload **only the contents of dist/**. For a Node host, run `npm start` from the project root using a persistent volume and HTTPS reverse proxy. Set `HOST=0.0.0.0` if the host needs an external bind. `PORT` defaults to 3000. Set `RESPONSE_DIR` to the private volume path outside dist. The server has a basic per-connection-address request limit. Configure proxy-level limits appropriately for public traffic.

## Project files

- `dist/index.html` loads the invitation.
- `dist/config.js` contains guest-facing content and settings.
- `dist/invitation.js` renders sections and escapes link parameters.
- `dist/interactions.js` handles motion, scratch hearts, audio, countdown, gallery, sharing and form submission.
- `dist/style.css` holds the responsive layout, font definitions and keyframes.
- `api/rsvp.mjs`, `supabase/schema.sql` and `vercel.json` handle the Vercel and Supabase deployment.
- `dist/admin/` and `api/admin.mjs` are the password-protected admin page.
- `lib/supabase.mjs` connects both functions to Supabase.
- `lib/rsvp.mjs` validates replies for both the function and the local server.
- `server.mjs` and `export.mjs` handle optional reply storage and CSV export.
- `tests/invitation.test.mjs` checks assets, event references, input validation, persistence and export.

