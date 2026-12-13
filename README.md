# Secure-Patient-Health-Portal
Healthcare portal built with React, TypeScript and Spring Boot, with Keycloak OIDC login (PKCE), role-based access control, PostgreSQL and Docker.

## Run the demo

Use Node 26, npm and Docker. From the repository root:

1. Copy `.env.example` to `.env` and set `KEYCLOAK_ADMIN_PASSWORD`.
2. Start Keycloak (first start takes about a minute):

   ```sh
   docker compose up -d
   ```

3. Start the portal:

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

Open http://localhost:5173 in a browser with service workers enabled.
Sign in as `patient`, `doctor` or `admin`. Their local demo passwords are in `keycloak/realm.json`.
Keycloak runs at http://localhost:8180 in development mode. Do not expose it to a network.

Each role sees only its own screens. You are signed out after 15 minutes without activity.
Role checks in the browser and in the mock API only demonstrate behaviour: the mock cannot
verify token signatures. Server-side enforcement comes with the Phase 6 backend.

API responses are cached in IndexedDB, encrypted with AES-GCM, so repeat loads show data at once.
The cache is deleted on sign-out, idle timeout and user change, and entries expire after 8 hours.
This protects data at rest, not against malicious script running in the page. The mock API
derives the cache key from the user ID, so the demo cache is not secret.

Portal data and saved changes also travel as AES-GCM envelopes (`kid`, `iv`, `data`), bound to
the user, method and path. This is a second layer on top of HTTPS, not a replacement: the key
itself is delivered over HTTPS.

Use fictional data only. MSW keeps changes in memory until reload.
Keycloak imports `realm.json` only when the realm does not exist. After editing it, run
`docker compose down` and start again.

Run `npm test` and `npm run build` in frontend to verify the demo.
