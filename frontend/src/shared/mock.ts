import { http, HttpResponse } from "msw";
import { demo, type Portal } from "./data";
import { readClaims, rolesOf, type Role } from "../auth/session";
import { importKey } from "../cache/crypto";
import { seal, unseal, type Exchange } from "./envelope";

// Stands in for the server's checks. It cannot verify signatures, so it is not
// security: the real backend does that in Phase 6.
function authorize(request: Request, needed?: Role) {
  const token = request.headers.get("Authorization")?.replace(/^Bearer /, "");
  const exp = readClaims(token)?.exp;
  if (!exp || exp * 1000 <= Date.now())
    return new HttpResponse(null, { status: 401 });
  const granted = rolesOf(token);
  if (needed ? !granted.includes(needed) : !granted.length)
    return new HttpResponse(null, { status: 403 });
  return granted;
}

const kid = "demo-1";
const userOf = (request: Request) =>
  readClaims(request.headers.get("Authorization")?.slice(7))?.sub;

async function exchangeOf(request: Request, direction: Exchange["direction"]) {
  const user = userOf(request)!;
  return {
    key: { kid, key: await importKey(await demoKey("payload", user)) },
    context: {
      direction,
      method: request.method as Exchange["method"],
      path: new URL(request.url).pathname.replace(/^.*\/api\//, ""),
      user,
    },
  };
}
// Undefined if the body is plain, tampered with or meant for something else.
async function opened<T>(request: Request) {
  const { key, context } = await exchangeOf(request, "request");
  try {
    return await unseal<T>(key, await request.json(), context);
  } catch {
    return undefined;
  }
}
async function sealed(request: Request, value: unknown) {
  const { key, context } = await exchangeOf(request, "response");
  return HttpResponse.json(await seal(key, value, context));
}
const refused = () => new HttpResponse(null, { status: 400 });

function view(data: Portal, roles: Role[]): Portal {
  const patient = roles.includes("patient");
  return {
    patients: roles.includes("doctor")
      ? data.patients
      : patient
        ? data.patients.slice(0, 1)
        : [],
    appointments: patient ? data.appointments : [],
    records: patient ? data.records : [],
    users: roles.includes("admin") ? data.users : [],
  };
}

// Demo only: derived from the user ID so it survives reloads without being
// stored. Anyone can compute it. The Phase 6 server holds real random keys.
async function demoKey(purpose: "cache" | "payload", user: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`haven-demo-${purpose}-key:${user}`),
  );
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

export function handlers() {
  const data = demo();
  // One endpoint per key, each limited to signed-in users with a role.
  const issue = (purpose: "cache" | "payload") =>
    http.get(`*/api/${purpose}-key`, async ({ request }) => {
      const roles = authorize(request);
      if (roles instanceof Response) return roles;
      const user = userOf(request);
      if (!user) return new HttpResponse(null, { status: 401 });
      return HttpResponse.json({ kid, key: await demoKey(purpose, user) });
    });
  return [
    issue("cache"),
    issue("payload"),
    http.get("*/api/portal", async ({ request }) => {
      const roles = authorize(request);
      if (roles instanceof Response) return roles;
      return sealed(request, view(data, roles));
    }),
    http.patch("*/api/profile", async ({ request }) => {
      const roles = authorize(request, "patient");
      if (roles instanceof Response) return roles;
      const body = await opened<{ email: string; phone: string }>(request);
      if (!body) return refused();
      const { email, phone } = body;
      Object.assign(data.patients[0], { email, phone });
      return sealed(request, view(data, roles));
    }),
    http.patch("*/api/users/:index", async ({ params, request }) => {
      const roles = authorize(request, "admin");
      if (roles instanceof Response) return roles;
      const body = await opened<{ active: boolean }>(request);
      if (!body) return refused();
      data.users[Number(params.index)].active = body.active;
      return sealed(request, view(data, roles));
    }),
  ];
}
