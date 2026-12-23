# Family Archives

## Supabase
1. Create a project at supabase.com.
2. SQL Editor: run `supabase/schema.sql`, then `supabase/upgrade.sql`.
3. Authentication > Sign In / Providers: turn off new user signups.
4. Authentication > Users > Add user (your email and password, auto-confirmed).
5. SQL Editor, with your email:
   `insert into public.admin_users select id from auth.users where email = 'you@example.com';`
6. Copy the project URL and publishable (anon) key into `js/config.js`.

## GitHub and Vercel
1. Create a new GitHub repository. Upload everything inside this folder (keep the folders).
2. In Vercel: Add New > Project > import the repository.
3. Framework preset: Other. No build command. Click Deploy.

The public site is at `/`, the administrator page at `/admin`.
New items are drafts until you click Publish.
