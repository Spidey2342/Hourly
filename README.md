# Hourly

One photo an hour with your friends, turned into a video every week.

## Run it

    npm install
    npm run dev

Then open the address it prints. `npm run build` makes the version you would put online, in `dist/`.

## Where things are

- `src/landing/` landing page
- `src/app/` the app: day view, camera, photo viewer, weekly video, groups
- `src/auth/` sign-up and sign-in pages
- `privacy/` the privacy policy page
- `src/ui/` shared pieces: icons, stickers, video player
- `src/lib/music.js` the three beats
- `src/lib/video.js` the weekly video and export
- `src/lib/awards.js` how awards are decided
- `src/lib/stickers.js` the reaction stickers
- `src/lib/photos.js` the sample group's photos, loaded from Unsplash, with photographer credits
- `src/lib/store.js` groups, photos and reactions
- `src/lib/cloud.js` the connection to Supabase
- `supabase/setup.sql` the database and its privacy rules

To turn on accounts and shared groups, follow `SETUP.md`.
