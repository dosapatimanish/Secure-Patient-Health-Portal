# Secure Patient Health Portal: Phased Build Plan

Build the project in seven phases, each ending in a version you can run, demo and push to GitHub. Phases 1 to 5 build the frontend against a mock API. Phases 6 and 7 add the real backend and deployment. Finish a phase's checks, then tag a release.

| Phase | Version you can demo |
|---|---|
| 1. Portal screens | Patient, doctor and admin screens on mock data |
| 2. SSO and roles | OIDC login with PKCE, role-based access |
| 3. Encrypted browser cache | Fast repeat loads from encrypted IndexedDB |
| 4. Encrypted payloads | Sensitive API data encrypted with AES-GCM |
| 5. Performance and offline shell | Code splitting and a service worker |
| 6. Spring Boot backend | Real API, database and server-side access control |
| 7. Docker and end-to-end tests | The whole system starts with one command |

## Common setup

- Node 26, npm, Git, VS Code
- React, TypeScript and Vite
- Docker Desktop for Keycloak, PostgreSQL and tests
- Java and Maven (Phase 6 onward)
- Three roles: patient, doctor, admin
- Use made-up patient data only

## Phase 1: Portal screens

**Result:** a React app with every main screen, running on mock data. Level: basic.

**Dependencies**

- Needs: common setup only
- `react-router`, `@tanstack/react-query`, `msw`
- Tests: `vitest`, `@testing-library/react`

**Steps**

1. Create the app in `frontend/` with Vite's React and TypeScript template. Add Node entries to `.gitignore`.
2. Organise code by feature: `auth`, `patients`, `appointments`, `records`, `admin`, `shared`.
3. Define TypeScript types for patient, appointment, record and user.
4. Build the layout, navigation and screens: dashboard, appointments, medical records, profile, patient list, user admin.
5. Mock the API with MSW and fetch through TanStack Query.
6. Add loading, empty and error states, and keyboard-accessible forms.
7. Write component tests.

**Done when:** every screen works on mock data, and tests and `npm run build` pass.

## Phase 2: SSO and role-based access

**Result:** users sign in through Keycloak and see only what their role allows. Level: intermediate.

**Dependencies**

- Needs: Phase 1
- `oidc-client-ts`, `react-oidc-context`
- Keycloak in Docker Compose

**Steps**

1. Run Keycloak and export a realm file with a public client, the three roles and one test user for each.
2. Use the authorization code flow with PKCE (S256). The browser app holds no client secret.
3. Keep tokens in memory, not in `localStorage`.
4. Add protected routes and role-based menus.
5. Send the access token with API calls. Handle renewal, expiry and `401` responses.
6. Add logout and an idle timeout.
7. Test each role against each route.

**Done when:** each test user reaches only their role's screens, including by typing a URL directly.

Note: role checks in the browser only control what is shown. Phase 6 enforces them on the server.

## Phase 3: Encrypted browser cache

**Result:** screens load quickly from cache, and nothing readable is stored on disk. Level: intermediate.

**Dependencies**

- Needs: Phase 2
- `idb`; encryption uses the built-in Web Crypto API

**Steps**

1. Write an encryption module for AES-GCM with a new random 12-byte IV for every write.
2. After login, fetch a per-user key from the API (mocked for now). Import it as non-extractable and keep it in memory only.
3. Store cached responses in IndexedDB as ciphertext. Bind each entry to its user and record ID with additional authenticated data.
4. Show cached data first, then refresh it from the API.
5. Delete the cache on logout, idle timeout and user change. Expire old entries.
6. Test round trips, tampered ciphertext, a wrong key and logout cleanup.

**Done when:** browser developer tools show only ciphertext in IndexedDB, and logout leaves it empty.

Limit: this protects data at rest in the browser. It does not stop malicious script running in the page (XSS), which can use the key. Add a Content Security Policy and avoid `dangerouslySetInnerHTML`.

## Phase 4: Encrypted payloads

**Result:** sensitive request and response bodies are encrypted with AES-GCM. Level: intermediate to advanced.

**Dependencies**

- Needs: Phase 3
- No new libraries

**Steps**

1. Define one envelope format: key ID, IV, ciphertext.
2. Encrypt and decrypt in a single API client, so screens do not change.
3. Update the mock API to speak the same format.
4. Reject tampered or unreadable payloads with a clear error.
5. Test the client against the mock API.

**Done when:** the network tab shows ciphertext for medical data, and the screens work as before.

Note: HTTPS is what protects data in transit. This is a second layer on top of it, not a replacement. The key is delivered over HTTPS.

## Phase 5: Performance and offline shell

**Result:** faster first and repeat loads. Level: intermediate.

**Dependencies**

- Needs: Phase 4
- `vite-plugin-pwa`

**Steps**

1. Measure the production build with Lighthouse and record the numbers.
2. Lazy-load routes by feature and role.
3. Add a service worker that caches only static files. Never cache API responses there, because Cache Storage is not encrypted.
4. Add an offline notice and an update prompt.
5. Run MSW in development only, since it also uses a service worker. Test the production build against a small local mock server.
6. Measure again and put both results in the README.

**Done when:** the app shell opens offline, no patient data is in Cache Storage, and the measurements show the improvement.

## Phase 6: Spring Boot backend

**Result:** the portal runs on a real API. Level: advanced.

**Dependencies**

- Needs: Phase 5
- Spring Boot: web, security, OAuth2 resource server, validation, data JPA, Flyway, actuator
- PostgreSQL, Testcontainers

**Steps**

1. Create the app in `backend/` and write Flyway scripts for the tables.
2. Validate Keycloak tokens, including issuer and audience.
3. Enforce roles and record ownership: a patient reads only their own records, a doctor only their assigned patients.
4. Build the endpoints the mock API defined.
5. Implement key delivery, payload encryption and encrypted database columns. Keep master keys out of Git.
6. Log who accessed which record, with no medical data in logs.
7. Test forbidden access for every endpoint.

**Done when:** the frontend works with the mock turned off, and changing an ID in a request does not expose another patient's data.

## Phase 7: Docker and end-to-end tests

**Result:** the system starts with one command. Level: deployment.

**Dependencies**

- Needs: Phase 6
- Playwright, GitHub Actions

**Steps**

1. Write Dockerfiles for the frontend and backend.
2. Extend Docker Compose to start everything, with health checks.
3. Serve over HTTPS with security headers.
4. Add Playwright tests for login, each role and logout.
5. Run build and tests in GitHub Actions.
6. Write a README with an architecture diagram and demo steps.

**Done when:** a fresh clone runs with `docker compose up` and the end-to-end tests pass.
