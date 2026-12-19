# SkillLoop Frontend

React, Next.js App Router, TypeScript and Bootstrap 5. The dashboard shows ranked skill exchanges and the member trust network.

## Local development

Use Node.js 22 or newer and npm. Install with `npm ci`, then run `npm run dev -- -p 3100`. Open http://localhost:3100. Signed-out visitors see sample data. Demo proposals never reach the backend.

For real data, run the SkillLoop API and sign in with an existing account. The server uses http://127.0.0.1:3000/api by default. To override it, copy .env.example to .env.local and set SKILLLOOP_API_URL including the /api prefix. Restart Next.js. Use HTTPS in production and preserve the browser Host and protocol through the reverse proxy.

## Shared frontend interfaces

- Use the typed api helper in lib/model.ts with relative paths. The Next.js handler in app/api proxies approved endpoints, keeps bearer tokens in an HTTP-only cookie and clears expired sessions. Use POST login with email and password, GET session for the member ID and trust profile, and POST logout with an empty object. Extend the handler when adding registration, profile editing and listing management.
- The dashboard loads matches and resolves member names from public profiles. The server supplies the proposal pair. Only pass offerId and wantId from that pair to the trade dialog. The featured listing is not the partner's request. The current dialog submits to POST trades with an optional note. Trade history and messaging can build on this flow.
- Trust network arrows run from giver to recipient. Select a member or open their name on a match card. Text paths accompany the diagram.

## Checks

Run `npm test`, `npm run typecheck` and `npm run build`. Install Chromium with `npx playwright install chromium` or set BROWSER_CHANNEL to chrome for an installed copy of Chrome. Then run `npm run test:e2e`. Playwright starts the production build on port 3100 if needed.

Set LOCAL_INTEGRATION to 1 only with a disposable SkillLoop API and database on 127.0.0.1:3000 and the frontend targeting that API. This enables a browser test that creates two test users, publishes listings and submits a proposal. It leaves the records in that test database.

## Listings and Google Maps

Open Listings to browse the public API, including when the dashboard is in demo mode. Sign in for My listings, address search and publishing. Choose a location before applying a radius or nearest sorting. The list works without a location or a map.

For the optional interactive map, configure NEXT_PUBLIC_GOOGLE_MAPS_API_KEY with a browser key restricted to your frontend origins and the Maps JavaScript API. Set NEXT_PUBLIC_GOOGLE_MAP_ID for production advanced markers and rebuild Next.js. Without a browser key the map panel offers Google Maps links to approximate areas. The list and map use the same filters and pagination. Positions come from public listing cells, never private trade coordinates.

Address search uses the backend's GOOGLE_MAPS_API_KEY for geocoding. Keep this separate server credential out of the frontend. For the disposable integration tests, leave geocoding disabled so the unavailable-service case can run. These tests also exercise owner authorization, publishing, editing and confirmed deletion.
