# Jaapiva: project source (work in progress snapshot)

This is the project exactly as it stood when development was stopped. Nothing was finished or tidied after that point.

## Run it
1. Install Node 18 or newer.
2. `npm install`
3. Copy `.env.example` to `.env.local` and fill in your Supabase project URL and anon (publishable) key. Never put a service_role key in the frontend.
4. `npm run dev` to work on it, `npm run build` to produce the `dist` folder (the folder you upload to Netlify).

## Database (Supabase)
Run the files in `supabase/migrations/` in this order, each once, in the SQL Editor:
`step2`, `step7`, `step11-routes`, `step12-admin`, `step13-privacy`, `step14-profile`, `step15-lifecycle`, `step16-trust`, `step17-dost-identity`, `jaapiva-step18-admin-controls.sql`.
`supabase/tests/` holds test scripts that end in a deliberate error (that is the report; they roll back their own data).
`supabase/prelaunch-cleanup.sql` deletes all rides, requests and reports. Use it only before a real launch.
`supabase/sms-hook.ts` is the edge function that sends login codes (httpSMS, TextBee or Fast2SMS, chosen with the `SMS_PROVIDER` secret).

## State of the work
- The version live on Netlify was built before V2 (the "step 22" build): login, posting, booking, notifications, ride start and finish, status tabs, profile sheet, swipe pages, sticky search. It is NOT this source.
- This source adds the V2 Trust and Safety work on top of that:
  - Written: Verification Centre, vehicles with RC upload, admin review screens, ratings and reviews, trusted contacts, Safety Centre (112), private trip-share links and the public share page, verified-host gate on posting.
  - Database side: `step16-trust.sql` applied cleanly in a local test database. The earlier test scripts (9 and 15) were updated for the new rules and passed there. `step16-tests.sql` was written but has NOT been run.
  - Screens: they build, but the V2 screens have not been run against a real Supabase project or on a phone, and the earlier automated screen checks have not been re-run against them.
- The source folder was rebuilt after the working copy was lost, using the earlier shipped build as a reference. A text comparison found only the intended differences.

## Read this before deploying anything
- `step16-trust.sql` replaces `create_ride` with a new version that needs a verified vehicle. The currently live (pre-V2) app calls the old version, so running that SQL while the old app is live will stop ride posting until this V2 frontend is deployed. After it, hosts also need an approved identity and vehicle (approve them in the Admin tab) before they can post.
- The Supabase `verification-docs` storage bucket is created by that SQL and is private.
- The privacy text was updated for the new data but has not been reviewed by a lawyer.

## Dost and Host update

Apply Step 17 after Step 16 on the V2 database before deploying this build. It allows one-document identity submissions while retaining legacy selfie records. Identity approval is shared across roles. Dosts can submit a document for review, and booking is available while review is pending. Hosts need an approved identity and vehicle to post.

For Aadhaar submissions, ask for Masked Aadhaar and offer another ID. Admins must check the signed Secure QR code and match it to the document before approval. Use synthetic documents on test accounts.

## Jaapiva branding

The UI, PWA and source SMS fallback use Jaapiva. Existing Supabase migration filenames are retained. If the deployed SMS hook uses a custom `SMS_TEMPLATE`, update that setting to use Jaapiva and redeploy the hook as needed. The public hostname is managed separately by your hosting provider.

## Phone and password sign-in

Enable the Phone auth provider and phone confirmation in Supabase. Keep the existing SMS provider or Send SMS hook available for signup and recovery. Match the Supabase password policy to the app: at least 12 characters with letters, digits and symbols. Routine sign-ins use the password and do not request an SMS. Existing users with active sessions can set a password in Profile. Signed-out OTP-only users can use Forgot password with their existing number, then set a password after verifying their code.

On a test Supabase project, check signup (wrong code, resend, then valid code), sign out and sign back in with the password, verify that an unconfirmed account cannot sign in, then check recovery and repeat password sign-in. Use a separate existing OTP-only account to check that it keeps its existing profile and rides.

## Admin controls

Apply `supabase/migrations/jaapiva-step18-admin-controls.sql` after Step 17. Existing admin membership is reused. Users includes all Supabase Auth accounts, even those without a completed profile. Account contact information is loaded on demand. The Identity and Vehicles tabs still handle document access. Account passwords and OTPs are excluded.

On a test project, check the Users and Rides tabs as an admin and confirm that a regular account is denied by the new RPCs. Suspend and restore a test account, cancel a future ride with an accepted booking, and pause then resume posting and requests. Confirm that active trips still work during both pauses.
