<div align="center">
  <img src="./public/kit/hero-letter.webp" width="390" alt="An illustrated purple envelope holding a letter, a vinyl record, and a quill" />
  <h1>Untold Diaries</h1>
  <p><em>A place for the words you haven’t said.</em></p>
  <p><a href="https://untold-diaries.vercel.app/">Visit the site</a> · <a href="#run-locally">Run locally</a> · <a href="./STORY_SHARING.md">Story sharing guide</a></p>
</div>

## What it’s for

Untold Diaries is a public collection of anonymous notes. Write to someone, leave a thought for whoever finds it, or add a Spotify track that captures how it felt. You can post and read without an account. Leave out personal details you don’t want published.

## What you can do

- **Write a note.** Choose a Spotify song and add optional `to:` and `from:` fields or hashtags.
- **Discover stories.** Browse recent notes or search by recipient and tag. Click a hashtag on a story to start a new note with that tag filled in.
- **Listen while you read.** Stories with an attached track include a Spotify player.
- **Share a story.** Copy a short link or create a 1080 × 1920 share image. Supported devices can open the system share sheet. See the [story sharing guide](./STORY_SHARING.md) for platform details.
- **Read on any screen.** The site supports light and dark themes, responsive cards, and reduced motion.

## Screenshots

The screenshots use sample stories.

### Landing

| Desktop | Mobile |
| --- | --- |
| <img src="./docs/screenshots/landing-desktop.png" width="640" alt="Untold Diaries homepage with the illustrated hero and story carousel on desktop" /> | <img src="./docs/screenshots/landing-mobile.png" width="195" alt="Untold Diaries homepage with the illustrated hero and story carousel on mobile" /> |

### Browse

| Desktop | Mobile |
| --- | --- |
| <img src="./docs/screenshots/browse-desktop.png" width="640" alt="Browse stories with search and a grid of story cards on desktop" /> | <img src="./docs/screenshots/browse-mobile.png" width="195" alt="Browse stories with search and a grid of story cards on mobile" /> |

### Submit

| Desktop | Mobile |
| --- | --- |
| <img src="./docs/screenshots/submit-desktop.png" width="640" alt="Submit form with a message field and song picker on desktop" /> | <img src="./docs/screenshots/submit-mobile.png" width="195" alt="Submit form with a message field and song picker on mobile" /> |


## Tech stack

| Technology | Role |
| --- | --- |
| Next.js 15, React 19, TypeScript | App Router pages, interactive UI, and API routes |
| Tailwind CSS 4, Lucide, Inter, Newsreader | Styling, icons, and typography |
| Turso and libSQL | Story storage, tags, and short links. Local development can use a SQLite file. |
| Spotify Web API and embeds | Track search, song metadata, and playback |
| Cloudflare Turnstile | Verification when someone submits a story |
| Canvas and Web Share APIs | Share image rendering and native sharing where supported |
| Vercel | Hosting for the live site |

## Run locally

1. Install dependencies.

   ```bash
   npm ci
   ```

2. Create `.env.local` in the repository root. Keep credentials out of Git.

   ```dotenv
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=
   SPOTIFY_CLIENT_ID=
   SPOTIFY_CLIENT_SECRET=
   NEXT_PUBLIC_TURNSTILE_SITE_KEY=
   TURNSTILE_SECRET_KEY=
   ```

   Keep the Supabase service role key server-only. Supply Spotify credentials for song search and a Turnstile site key and secret to submit stories.

3. Review and apply `migrations/004_supabase_postgres.sql` in the Supabase SQL Editor. It creates the PostgreSQL schema but does not migrate data. See `SUPABASE_MIGRATION.md` for the schema map and CSV import instructions.

4. Run `npm run dev` and open [localhost:3000](http://localhost:3000). To run a production build locally, use `npm run build` followed by `npm start`.

## Project layout

| Path | What’s inside |
| --- | --- |
| [src/app](./src/app) | Landing, Browse, Submit, story and support pages, plus API routes |
| [src/components](./src/components) | Story cards, search, carousel, and sharing UI |
| [src/lib](./src/lib) | Database, Spotify, tags, and sharing logic |
| [migrations](./migrations) | SQL migrations for tags and story links |
| [public/kit](./public/kit) | Illustrations and other web assets |

Untold Diaries is an independent project. Find the team and contact details on the [Support page](https://untold-diaries.vercel.app/support).
