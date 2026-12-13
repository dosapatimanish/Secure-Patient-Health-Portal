import { http, HttpResponse } from "msw";
import { demo, type Portal } from "./data";
import { readClaims, rolesOf, type Role } from "../auth/session";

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
async function demoKey(user: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("haven-demo-cache-key:" + user),
  );
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

export function handlers() {
  const data = demo();
  return [
    http.get("*/api/cache-key", async ({ request }) => {
      const roles = authorize(request);
      if (roles instanceof Response) return roles;
      const token = request.headers.get("Authorization")!.slice(7);
      const user = readClaims(token)?.sub;
      if (!user) return new HttpResponse(null, { status: 401 });
      return HttpResponse.json({ key: await demoKey(user) });
    }),
    http.get("*/api/portal", ({ request }) => {
      const roles = authorize(request);
      if (roles instanceof Response) return roles;
      return HttpResponse.json(view(data, roles));
    }),
    http.patch("*/api/profile", async ({ request }) => {
      const roles = authorize(request, "patient");
      if (roles instanceof Response) return roles;
      const { email, phone } = (await request.json()) as {
        email: string;
        phone: string;
      };
      Object.assign(data.patients[0], { email, phone });
      return HttpResponse.json(view(data, roles));
    }),
    http.patch("*/api/users/:index", async ({ params, request }) => {
      const roles = authorize(request, "admin");
      if (roles instanceof Response) return roles;
      const { active } = (await request.json()) as { active: boolean };
      data.users[Number(params.index)].active = active;
      return HttpResponse.json(view(data, roles));
    }),
  ];
}
