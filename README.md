# SkillLoop Frontend

React, Next.js App Router, TypeScript and Bootstrap 5. The dashboard shows ranked skill exchanges and the member trust network.

## Local development

Use Node.js 22 or newer and npm. Install with `npm ci`, then run `npm run dev -- -p 3100`. Open http://localhost:3100. Visitors can search public listings and browse the map without signing in. Choose **Try demo** to explore sample matches and simulate a proposal. Personal dashboard statistics appear after sign-in.

For real data, run the SkillLoop API and choose Sign in to log in or create an account. The server uses http://127.0.0.1:3000/api by default. To override it, copy .env.example to .env.local and set SKILLLOOP_API_URL including the /api prefix. Restart Next.js. Use HTTPS in production and preserve the browser Host and protocol through the reverse proxy.

## Ask SkillLoop

Open the question bubble at the bottom right. The assistant answers questions about matching, credits, trust, trades and account settings using local rules in `lib/assistant.ts`. It does not use an external language model or read private conversations.

- Try “I want to learn React” to find public offers, or “I can teach Python” to find public requests. Follow up with “What about photography?” to keep the same search direction.
- A search sends its keyword, listing type and pagination to the existing public listings endpoint. Enter skill names only. Expand a result to read its description and visit the public profile.
- Help works without the backend. Live searches require the API. The panel keeps up to 30 exchanges in memory. Use **Start over** to clear the conversation. Refreshing the page also clears it.

## Shared frontend interfaces

- Use the typed api helper in lib/model.ts with relative paths. The Next.js handler in app/api proxies approved endpoints, keeps bearer tokens in an HTTP-only cookie and clears expired sessions. Use POST login with email and password, GET session for the member ID and trust profile, and POST logout with an empty object. The proxy maps POST register and login to the backend auth endpoints. PATCH and DELETE users/me use the authenticated member identity.
- The dashboard loads matches and resolves member names from public profiles. The server supplies the proposal pair. Only pass offerId and wantId from that pair to the trade dialog. The featured listing is not the partner's request. The current dialog submits to POST trades with an optional note. Manage proposals and conversations in Trades.
- Trust network arrows run from giver to recipient. Select a member or open their name on a match card. Text paths accompany the diagram.

## Checks

Run `npm test`, `npm run typecheck` and `npm run build`. Install Chromium with `npx playwright install chromium` or set BROWSER_CHANNEL to chrome for an installed copy of Chrome. Then run `npm run test:e2e`. Playwright starts the production build on port 3100 if needed.

Set LOCAL_INTEGRATION to 1 only with a disposable SkillLoop API and database on 127.0.0.1:3000 and the frontend targeting that API. This enables a browser test that creates two test users, publishes listings and submits a proposal. It leaves the records in that test database.

## Listings and Mapbox

Copy .env.example to .env.local and set NEXT_PUBLIC_MAPBOX_TOKEN to a public Mapbox token. Configure the same variable before building on your host. Restart Next.js or rebuild after changes. Public tokens are visible to browsers. Restrict the token to your allowed site URLs including local development origins. Never supply a secret token.

Listings → Show map loads Mapbox Streets on demand. Numbered markers use only approximate public areas from the current results page. The list and OpenStreetMap area links work without WebGL or a token. Signed-in members can search an area using Mapbox Geocoding v6 for radius or nearest results. In the listing editor, choose an area and click the map to set a meetup or use device location. Temporary geocoding results are never saved as meetup coordinates. The authenticated /api/listings/lookup endpoint requires MAPBOX_ACCESS_TOKEN on the NestJS backend. Only map rendering uses the browser token. If a map is unavailable, choose device location or continue without a meetup.

## Accounts and profiles

Choose Sign in → Create an account to register. Registration signs the member in automatically. Select the initials in the navigation bar to open /account. This page requests a validated session before loading account settings. The owner can change the display name and bio, sign out or confirm account deactivation. Deactivation removes access and hides the profile.

Share /members/{id} for a public profile. It includes the display name, bio, trust score, trade counts and published listing summaries. Listings and live matches link to these pages. The browser receives the session expiry time and keeps the token in an HTTP-only cookie. Expiry prompts the member to sign in again. Signing out or deactivating clears the cookie and notifies other open member tabs.

The LOCAL_INTEGRATION suite also registers disposable users, checks duplicate emails and incorrect passwords, creates a draft and a published listing, and deactivates a test account. Run it only against an isolated local database.

## Trades, chat and notifications

Sign in and open Trades in the header. Select New proposal, start from another member’s published request in Listings, or use the proposal on a compatible match. Accepting a request shares the saved meetup on the request with the other participant while the trade is active. Completed and cancelled conversations remain readable. Only completed trades allow a vouch. The API enforces one per participant.

The /api/live route needs a long-running Next.js Node server. It uses the HTTP-only session cookie to authenticate Socket.IO to the API origin and joins the selected active trade. It streams events to the browser using EventSource. Allow outbound WebSocket connections to /socket.io and disable buffering on /api/live in reverse proxies. Message writes use the authenticated REST endpoint so saved responses and socket events can be merged by decimal string ID. Reconnection refreshes trades, notifications, unread count and message history. The backend must use a single process or shared socket rooms for live delivery across instances.

The LOCAL_INTEGRATION suite uses isolated browser contexts and disposable database records for two participants and an outsider. It exercises role checks, meetup access, offline recovery, chat closure, read status and duplicate vouches.

To exercise live Mapbox search and tile loading, set MAPBOX_LIVE=1 alongside LOCAL_INTEGRATION=1 before running the browser tests with WebGL enabled. This test uses the configured public token and a disposable listing.

## Public deployment

The companion backend repository contains the combined Railway Docker build in deploy/railway. Its launcher sets SKILLLOOP_PUBLIC_ORIGIN to the exact public HTTPS origin for OAuth, secure cookies and write requests. Leave it unset for local development. Set NEXT_PUBLIC_TEST_MAIL=1 at build time when email delivery is restricted to the test inbox. New members should choose Google or GitHub before registering a password with the same email. OAuth accounts are separate and existing password accounts are not linked automatically.
