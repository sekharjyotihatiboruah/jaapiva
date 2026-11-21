# Jaapiva

Community carpooling for Lengeri and nearby towns in Upper Assam.

## Run locally
1. Install Node 18 or newer.
2. `npm install`
3. `cp .env.example .env.local` and fill in your Supabase URL and anon key.
4. `npm run dev` and open the printed address (use your phone on the same Wi-Fi to test mobile).

## Structure
- `src/lib/supabase.js`  Supabase client
- `src/App.jsx`          app shell (grows in later steps)
- `supabase/migrations/` SQL migrations (Step 2)

## Rules
- Only the anon key goes in the frontend. The service_role key never does.
- All data access is protected by Row Level Security (Step 2).

### Ride location update

On a Supabase project already running Jaapiva V2 through Step 18, apply
`supabase/migrations/jaapiva-step19-ride-location-labels.sql` before deploying
this frontend. Try it on a staging project first. The migration adds optional
labels and a new posting RPC; existing clients can still call `create_ride`.

Copy `.env.example` to `.env.local` and configure your existing Supabase URL and
public key. Run `npm ci` and `npm run build` to produce `dist` for Netlify.
For Android, run `npx cap sync android` after building, then rebuild in Android Studio.

Use a verified Host to post Lengeri → Dibrugarh with a typed destination such as
AMCH Main Gate. Sign in as a Dost, search by the two preset towns, and confirm
the landmark appears in the feed and search. Open Google Maps and verify the
result. Request a seat with an optional alternate landmark and confirm the Host
can see the suggestion. Verify the selected route stops still control the
booking. Also try a preset-only ride and an existing ride.

Typed landmarks appear on ride listings. Use public meeting points. Google Maps
links pass the chosen place names to Maps when tapped. This build does not
request device location.

### Dost verification and ride contact

Apply `supabase/migrations/jaapiva-step20-dost-verification-contact.sql` after
Steps 17–19, then deploy the web build and sync Android. The migration also
enforces the new rules for clients that use the existing booking and contact RPCs.
Users on older builds should update to get the in-app ID submission prompt.

Before release, use separate Host and Dost accounts on staging:

1. Confirm that a Host needs an approved ID and registration certificate before posting.
2. As a new Dost, tap **Request a seat**. Submit one ID document and confirm the
   Host receives no booking while the ID is pending.
3. Approve the Dost's ID in Admin. Tap **Check status**, then request the seat.
   Confirm a second ride request uses the same approval.
4. Accept the booking as Host. Open **Contact** from My rides, My trips and
   Ride details. Finish the ride with Ride details still open on the Dost device
   and confirm that the contact action and any displayed phone number disappear.
