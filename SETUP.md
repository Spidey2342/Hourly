# Connect Hourly to Supabase

## 1. Create the project
Sign up at https://supabase.com and create a project. Keep the database password somewhere safe. The app never needs it.

## 2. Create the database
In the project, open **SQL Editor**, paste in everything from `supabase/setup.sql`, and press **Run**. Do this once.

Then do the same with `supabase/safety.sql`, which adds report and block. After you've signed up in the app, make yourself the person who sees reports by running this with your own email:

```sql
insert into private.admins select id from auth.users where email = 'you@example.com';
```

## 3. Turn on Google sign-in
1. In Supabase, open **Authentication > Sign In / Providers > Google** and copy the **callback URL** shown there.
2. In https://console.cloud.google.com, make a project and open **Google Auth Platform**. Fill in **Branding**. Under **Data Access**, add the `openid` scope.
3. Under **Clients**, create an OAuth client of type **Web application**:
   - Authorized JavaScript origins: `http://localhost:5173` and `http://127.0.0.1:5173`
   - Authorized redirect URIs: the callback URL from Supabase
4. Paste the **Client ID** and **Client Secret** into the Google page in Supabase and save. The secret goes there and nowhere else.
5. While the Google app is in testing, add your friends' Gmail addresses under **Audience**, or publish it.

## 4. Allow the app's address
In **Authentication > URL Configuration**, set the Site URL to `http://localhost:5173` and add these redirect URLs:
`http://localhost:5173/**` and `http://127.0.0.1:5173/**`. Add your real address here, and in Google, when the site goes online.

## 5. Add the keys
Copy `.env.example` to `.env.local`. Fill in the **Project URL** and **publishable key** from the project's API settings, then restart the app.
Never use the secret key here.

## Email codes (optional, later)
Supabase's built-in email only reaches your own Supabase team, 2 an hour. To offer codes to everyone:
1. Connect an email service under custom SMTP.
2. Put `{{ .Token }}` in both the **Magic link or OTP** and **Confirm sign up** templates, and remove the link.
3. Set `VITE_EMAIL_LOGIN=on` in `.env.local`.

## Free plan limits (checked December 2026)
500 MB database, 1 GB of photos, 5 GB of downloads a month. A free project pauses after a week without use.
