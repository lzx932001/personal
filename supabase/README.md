# Posts on Supabase

The site stays on GitHub Pages. Posts live in a Supabase Postgres table. Anyone can read them with the public anon key. Only the owner can add, edit, or delete them, and only after Supabase emails a 6-digit code and the owner enters it.

The browser never creates or checks that code. `signInWithOtp` asks Supabase to send it. `verifyOtp` with `type: "email"` checks it. Row Level Security then allows the write only when `auth.jwt()->>'email'` matches the owner email stored in `private.site_owner`. `shouldCreateUser: false` is already set in `js/blog-store.js`, so a random address cannot open an account from the site.

Supabase is the whole backend: database, login, and the email. No separate worker or mail account is required to start. The built-in mailer is enough for occasional owner codes. It is rate-limited. If messages stop arriving, wait, check spam, or add your own SMTP later under Authentication → Emails. That is optional.

## Values you must fill in

Nothing below is committed with a real secret. Replace the placeholders yourself. Do not commit the service role key or the new secret key.

| Placeholder | File or screen | Replace with |
| --- | --- | --- |
| `YOUR_OWNER_EMAIL` | `supabase/migrations/20261207120000_create_posts.sql` | Your email address. The script errors on purpose until this is a real address. |
| `YOUR_OWNER_EMAIL` | `js/config.js` → `ownerEmail` | The same email. The page uses it only to show or hide the form. The database policy is what actually allows the write. |
| `YOUR_PROJECT_REF` | `js/config.js` → `supabaseUrl` | Project URL from Project Settings → API, for example `https://abcdefgh.supabase.co`. No trailing path. |
| `YOUR_SUPABASE_ANON_KEY` | `js/config.js` → `supabaseAnonKey` | The anon key, also called the publishable key. It is public by design. |
| `{{ .Token }}` | Authentication → Emails → Templates | Paste the HTML in `supabase/email-templates/`. The code is the token. Do not leave a magic link in the template. |

Leave the service role key, and any key labeled secret, in the Supabase dashboard only.

## Setup

1. Create a Supabase project at [supabase.com](https://supabase.com). The free plan is enough.

2. Create the owner before anyone can sign in.
   - Authentication → Users → Add user.
   - Email: the same address you will put in the SQL and in `js/config.js`.
   - Turn on **Auto Confirm User**.
   - You can leave the password empty. Sign-in uses the emailed code, not a password.

3. Turn off public sign-ups.
   - Authentication → Sign In / Providers.
   - Turn off **Allow new users to sign up**.
   - The site also sends `shouldCreateUser: false`, so a new email cannot be registered from the form even if that switch is missed. The switch is still worth turning off.

4. Put your email in the migration, then run it.
   - Open `supabase/migrations/20261207120000_create_posts.sql`.
   - Replace `YOUR_OWNER_EMAIL` with your address. It appears once, in the `insert into private.site_owner` statement.
   - In the dashboard, open SQL Editor → New query, paste the whole file, and run it.
   - If you see `site_owner_email_format`, the placeholder is still there.
   - If you need to change the address later without re-running the file:

     ```sql
     update private.site_owner set email = 'you@example.com' where id = true;
     ```

   - Do not add the `private` schema to API → Exposed schemas.

5. Send a 6-digit code instead of a magic link.
   - Authentication → Emails → Templates.
   - Open **Magic link** (also labeled Magic link or OTP). Replace the body with `supabase/email-templates/magic-link.html`.
   - Open **Confirm signup** and replace the body with `supabase/email-templates/confirm-signup.html`.
   - Both files contain `{{ .Token }}`. That variable is the 6-digit code.
   - Remove any `{{ .ConfirmationURL }}` link. If a link remains, the email can still be used as a magic link.

6. Keep the code short-lived.
   - Authentication → Sign In / Providers → Email → **Email OTP expiration**.
   - Set it to `600` (10 minutes). The default is 3600 (1 hour). This same number also applies to other auth email links.
   - The code length defaults to 6. Leave it at 6 if you see an OTP length setting.
   - Supabase allows a new code about once every 60 seconds, expires the code at that setting, and accepts a successful code only once. It also rate-limits verification requests. Those limits are enforced by Supabase Auth, not by JavaScript on the page.

7. Set the site URL.
   - Authentication → URL Configuration.
   - Site URL: `https://lzx932001.github.io/personal/`
   - Add this redirect URL: `https://lzx932001.github.io/personal/**`
   - For a local check, you can also add `http://127.0.0.1:5500/**`.

8. Put the public project settings in `js/config.js`.

   ```js
   window.SITE_CONFIG = {
       supabaseUrl: "https://YOUR_PROJECT_REF.supabase.co",
       supabaseAnonKey: "YOUR_SUPABASE_ANON_KEY",
       ownerEmail: "YOUR_OWNER_EMAIL",
   };
   ```

   Commit that file after you replace the placeholders. The anon key is not a secret. Do not put the service role key there. The script refuses to start if a JWT with role `service_role` is pasted in.

9. Deploy the site. GitHub Pages publishes the `main` branch of this repository. Merge the change, then open `https://lzx932001.github.io/personal/blog.html`.

## Publishing a post

1. Open the Posts page.
2. Choose **Owner sign in**, enter the owner email, and choose **Email me a code**.
3. Enter the 6-digit code from the email. The compose form appears only after that session matches `ownerEmail`.
4. Write the post and choose **Publish**. The publish time is set by the database.
5. Open the site in a private window. The post should be listed without signing in.

Delete stays on the post page and is shown only while that owner session exists. The database rejects the delete for every other caller.

Posts saved by the old page in this browser (`localStorage` key `lzx-blog-posts`) are not public. After you sign in, the Posts page offers to publish them, then clears that local copy.

## If a code does not arrive

- The address must already exist under Authentication → Users, and it must match `private.site_owner.email`.
- Wait a minute before asking again. The built-in mailer is also capped per hour.
- Check spam.
- Confirm the Magic link template shows `{{ .Token }}` and not only a confirmation link.
- Authentication → Emails → SMTP is the optional upgrade when the built-in mailer is too limited. You do not need it for the first post.
