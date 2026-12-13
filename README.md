# Secure-Patient-Health-Portal

Healthcare portal built with React, TypeScript and Spring Boot, with Keycloak OIDC login (PKCE),
role-based access control, PostgreSQL and Docker. **A demo: use fictional data only.**

## Architecture

```mermaid
flowchart LR
    B["Browser<br/>React app, encrypted IndexedDB cache"]
    subgraph compose["Docker Compose"]
        W["web: nginx<br/>HTTPS, security headers"]
        K["keycloak<br/>sign-in and roles"]
        A["backend: Spring Boot<br/>access control, audit log"]
        D[("db: PostgreSQL<br/>encrypted columns")]
        I["init<br/>secrets and certificate"]
    end
    B -- "https :8443 (app, /api)" --> W
    B -- "https :8444 (OIDC + PKCE)" --> W
    W -- "/api" --> A
    W --> K
    A -- "token signing keys" --> K
    A --> D
    I -. "volumes" .-> W
    I -. "volumes" .-> A
    I -. "volumes" .-> K
    I -. "volumes" .-> D
```

## Start everything

Needs Docker only. From a fresh clone:

```sh
docker compose up -d --build --wait
```

Open https://localhost:8443. The first start takes a few minutes. Secrets and a certificate are
generated on that start, so there is nothing to configure.

The certificate is self-signed, so the browser warns once for port 8443 and once for 8444. Offline
support needs a trusted certificate. To trust this one, copy it out and import it as a trusted root
in your operating system, and remove it again when you are done:

```sh
docker compose cp web:/tls/cert.pem haven-cert.pem
```

## Demo steps

Sign in as `patient`, `doctor` or `admin`. Their local demo passwords are in `keycloak/realm.json`.

1. **patient:** see the dashboard, open a medical record, save your contact details.
2. **doctor:** see the three assigned patients. A fourth patient exists but is not assigned.
3. **admin:** disable the doctor account, then enable it. A disabled account gets no data.
4. Open another role's URL, such as `/admin` as the patient: access is denied.
5. In developer tools, check that API bodies and IndexedDB hold only ciphertext.
6. See who accessed what: `docker compose logs backend | grep haven.audit`
7. Sign out: the cache is deleted and Keycloak asks for a password again.

Stop with `docker compose down`. Add `-v` to also erase the database, secrets and certificate.
After editing `keycloak/realm.json`, run `docker compose down` first so it is imported again.

## Security notes

- The API checks token signature, expiry, issuer and audience, then role, account status and
  ownership. Screen checks in the browser only control what is shown.
- Tokens stay in memory. You are signed out after 15 minutes without activity.
- Names, contact details and medical text are AES-GCM encrypted in the database and in the browser
  cache. Dates, roles and record links are not.
- API bodies are also sealed with AES-GCM. This is a second layer: HTTPS protects the key itself.
- Encryption does not stop malicious script running in the page. A Content Security Policy
  reduces that risk.
- HSTS is sent for real host names only, never for `localhost`, so it cannot break local dev servers.
- This is **not a production setup**: Keycloak runs in development mode with public demo passwords,
  the certificate is self-signed, and ports 8180 (Keycloak) and 5433 (PostgreSQL) are open to the
  local machine for development.

## Development

Needs Node 26, Docker and, for the backend, Java 25. Copy `.env.example` to `.env` and fill it in,
then start only the services the dev servers need:

```sh
docker compose up -d db keycloak
cd frontend
npm ci
npm run dev                 # http://localhost:5173 with an in-browser mock API
```

For the real backend instead of the mock:

```sh
cd backend
./mvnw spring-boot:run      # PowerShell: .\mvnw.cmd spring-boot:run
# in another terminal
cd frontend
npm run dev:api             # http://localhost:5173, mock turned off
```

The mock API derives its keys from the user ID, so its cache is not secret.

`npm run build` then `npm run preview` serves the production build with a mock API on
http://localhost:4173.

## Tests

| What | Command | Needs |
|---|---|---|
| Frontend | `cd frontend && npm test` | Node |
| API, including forbidden access | `cd backend && ./mvnw test` | Java, Docker |
| End to end | `cd e2e && npm ci && npx playwright install chromium && npx playwright test` | the running stack |

To use an installed browser instead of downloading one, set `PLAYWRIGHT_CHANNEL=msedge` or `chrome`.
GitHub Actions runs all three on pull requests and on `main`.

## Performance

Measured in Phase 5 on the production build, before the real backend and HTTPS. Lighthouse,
performance category, default mobile throttling, median of 3 runs, signed-in dashboard including
the redirect through local Keycloak.

| | Score | First paint | Largest paint | Blocking time | Transferred |
|---|---|---|---|---|---|
| First load, before | 83 | 2.9 s | 3.6 s | 71 ms | 277 KB |
| First load, after | 90 | 2.2 s | 2.7 s | 76 ms | 147 KB |
| Repeat load, before | 97 | 1.6 s | 2.0 s | 69 ms | 3 KB |
| Repeat load, after | 95 | 0.7 s | 1.1 s | 71 ms | 22 KB |

Much of the gain comes from leaving the mock out of the bundle. Repeat loads transfer more than
before because API calls now cross the network instead of being answered inside the browser.
