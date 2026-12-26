# Siddhivinay Study Point

A responsive React + Vite + Tailwind frontend backed by Supabase Auth, Postgres, Storage and an admin-only Edge Function.

## 1. Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Add your Supabase Project URL and **anon/public key** to `.env`. Never put the `service_role` key in frontend code or any `VITE_` variable.

## 2. Supabase setup

1. Create a Supabase project.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. In **Authentication → Providers**, enable Email. Keep public sign-ups disabled if available for your project; accounts are created through the admin Edge Function.
4. Create the first owner account in Supabase **Authentication → Users → Add user** (email confirmed).
5. Run this in SQL Editor, replacing the email:
   ```sql
   update public.profiles set role='owner' where email='owner@example.com';
   ```
   The auth trigger creates the matching profile. Sign in once as this owner.
6. Deploy the function from a Supabase CLI login:
   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy create-student
   ```
   Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions in the project environment. If needed, set them in **Project Settings → Edge Functions → Secrets**. Do not expose the service-role key to the browser.
7. In Supabase **Database → Replication**, enable Realtime for `fees`, `gallery`, `feedback`, and `events` if you want live updates without refresh.

## 3. Environment variables

Create `.env` from `.env.example`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Restart `npm run dev` after changing environment values.

## 4. Deploy to Netlify

- Push this folder to GitHub.
- In Netlify choose **Add new site → Import an existing project** and select the repository.
- Build command: `npm run build`
- Publish directory: `dist`
- Add the two `VITE_SUPABASE_*` values under **Site configuration → Environment variables**.
- Trigger a fresh deploy. `netlify.toml` includes the SPA fallback, so routes resolve to `index.html`.

For GitHub Pages, Vite needs a repository base path if deployed under `username.github.io/repository/`. Netlify is the simpler option for this app.

## 5. What is included

- Responsive landing page with study-space image slider, updates carousel, student feedback carousel and directions link.
- Reserved and Non-Reserved seat cards read their rates from `fees` in Supabase.
- Student portal: assigned seat and validity, own DP upload, feedback submission (moderated before public display).
- Owner/admin portal: create student accounts through a protected Edge Function, update seat/validity, manage fees, upload gallery photos and approve feedback.
- Supabase RLS policies and two Storage buckets are defined in `supabase/schema.sql`.

## 6. Important production notes

- Add your actual phone number and verified map pin before publishing. The call link is intentionally a placeholder (`tel:+91`) because no contact number was supplied.
- Demo photos and sample testimonials are visual fallbacks only. Replace them with genuine study-room images and approved student feedback. No demo testimonials are inserted into Supabase.
- Set strong passwords and share credentials privately. Consider requiring students to change their temporary password after first sign-in.
- Public Storage buckets mean anyone with an image URL can view that image. Do not upload sensitive documents or private student information.
- The SQL grants profile self-update for the student portal. For a stricter production setup, move sensitive profile edits (seat type, validity, role) into a staff-only database function and restrict student updates to `name`/`avatar_url`; never allow users to alter their own role. Staff role is protected by RLS, but column-level hardening is recommended before real student data is entered.
- The admin UI's student seat edit uses simple prompts for a compact starter workflow; replace with a polished edit dialog as the next UI iteration.
- Use HTTPS and keep Supabase Auth email/password policies enabled.
