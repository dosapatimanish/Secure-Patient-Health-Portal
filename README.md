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
If Keycloak was already running before an edit to `realm.json`, recreate it with `docker compose down` first.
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

## Real backend

Needs Java 25. Copy the new entries from `.env.example` into `.env`, then:

```sh
docker compose up -d
cd backend
./mvnw spring-boot:run      # API on http://127.0.0.1:8090
cd ../frontend
npm run dev:api             # portal on http://localhost:5173, mock turned off
```

On Windows PowerShell use `.\mvnw.cmd`. `./mvnw test` runs the API tests against a
throwaway PostgreSQL container.

The API checks token signature, expiry, issuer and audience, then role, account status and
ownership: patients read only their own records, doctors only their assigned patients. Names,
contact details and medical text are AES-GCM encrypted in the database; dates, roles and record
links are not. Per-user payload and cache keys are derived from a master key that stays on the
server. Each read and change is logged by user and record ID under `haven.audit`, without
names or medical content.

Demo data loads once into an empty database. `docker compose down -v` erases it.

## Production build

```sh
cd frontend
npm run build
npm run preview
```

Open http://localhost:4173. The build has no mock in the browser: the preview server answers
`/api` with the same handlers. A service worker caches static files only, so the app opens
offline (sign-in still needs a connection) and asks before switching to a new version.

## Performance

Lighthouse, performance category, default mobile throttling, median of 3 runs. Measured on the
signed-in dashboard, including the redirect through local Keycloak.

| | Score | First paint | Largest paint | Blocking time | Transferred |
|---|---|---|---|---|---|
| First load, before | 83 | 2.9 s | 3.6 s | 71 ms | 277 KB |
| First load, after | 90 | 2.2 s | 2.7 s | 76 ms | 147 KB |
| Repeat load, before | 97 | 1.6 s | 2.0 s | 69 ms | 3 KB |
| Repeat load, after | 95 | 0.7 s | 1.1 s | 71 ms | 22 KB |

Much of the gain comes from leaving the mock out of the bundle. Repeat loads transfer more than
before because API calls now cross the network instead of being answered inside the browser.
