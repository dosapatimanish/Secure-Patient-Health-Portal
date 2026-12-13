import { afterAll, afterEach, beforeAll, test, expect, vi } from "vitest";
import {
  cleanup,
  render,
  renderHook,
  screen,
  fireEvent,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { handlers } from "./shared/mock";
import { portal, setAuth } from "./shared/api";
import { roles, rolesOf, type Role } from "./auth/session";
import { useIdleTimeout } from "./auth/useIdleTimeout";
import App from "./App";
const server = setupServer();
beforeAll(() => server.listen());
afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.useRealTimers();
});
afterAll(() => server.close());

// Unsigned token in Keycloak's shape, accepted by the mock API only.
function token(granted: readonly string[], lifetime = 300) {
  const claims = {
    sub: "user-1",
    exp: Math.floor(Date.now() / 1000) + lifetime,
    realm_access: { roles: granted },
  };
  return `x.${btoa(JSON.stringify(claims))}.x`;
}
function useToken(value?: string, fresh?: string) {
  const expire = vi.fn();
  setAuth({ token: () => value, renew: async () => fresh, expire });
  return expire;
}
function openPortal(granted: Role[] = [...roles], path = "/") {
  useToken(token(granted));
  server.use(...handlers());
  const signOut = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <App
          session={{
            userId: "user-1",
            name: "Test User",
            roles: granted,
            signOut,
          }}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return signOut;
}
const click = async (text: string) =>
  fireEvent.click(await screen.findByText(text));

test("dashboard, visits and record details", async () => {
  openPortal();
  screen.getByText("Loading portal…");
  await screen.findByText(/Welcome back/);
  await click("Appointments");
  await screen.findByText("West Clinic, Room 204");
  await click("Medical records");
  await click("Annual checkup");
  await screen.findByText(/Routine exam/);
});
test("saves profile changes across navigation", async () => {
  openPortal();
  await screen.findByText(/Welcome back/);
  await click("View profile");
  fireEvent.change(await screen.findByLabelText("Email"), {
    target: { value: "new@example.com" },
  });
  await click("Save changes");
  await screen.findByText("Changes saved");
  await click("Dashboard");
  await click("Profile");
  await screen.findByDisplayValue("new@example.com");
});
test("patient search and user management", async () => {
  openPortal();
  await screen.findByText(/Welcome back/);
  await click("Patient list");
  fireEvent.change(await screen.findByRole("searchbox"), {
    target: { value: "missing" },
  });
  await screen.findByText("No patients found.");
  await click("User admin");
  fireEvent.click(
    await screen.findByRole("button", { name: "Disable Maya Patel" }),
  );
  await screen.findByText("Patient · Inactive");
});
test("retries failed requests", async () => {
  openPortal();
  server.use(
    http.get("*/api/portal", () => HttpResponse.error(), { once: true }),
  );
  fireEvent.click(await screen.findByText("Retry"));
  expect(await screen.findByText(/Welcome back/)).toBeTruthy();
});

const routes: [string, Role, string][] = [
  ["/", "patient", "Dashboard"],
  ["/appointments", "patient", "Appointments"],
  ["/records", "patient", "Medical records"],
  ["/profile", "patient", "Profile"],
  ["/patients", "doctor", "Patient list"],
  ["/admin", "admin", "User admin"],
];
const homes = {
  patient: "Dashboard",
  doctor: "Patient list",
  admin: "User admin",
};
for (const role of roles) {
  test.each(routes)(`${role} opening %s`, async (path, owner, title) => {
    openPortal([role], path);
    const expected =
      role === owner ? title : path === "/" ? homes[role] : "Access denied";
    await screen.findByRole("heading", { level: 1, name: expected });
    const links = screen.getByRole("navigation").querySelectorAll("a");
    expect([...links].map((a) => a.textContent)).toEqual(
      routes.filter((r) => r[1] === role).map((r) => r[2]),
    );
  });
}
test("an account without a role sees no pages", async () => {
  openPortal([]);
  await screen.findByText("Your account has no portal role.");
  expect(screen.getByRole("navigation").querySelector("a")).toBeNull();
});
test("sign out button", async () => {
  const signOut = openPortal();
  await click("Sign out");
  expect(signOut).toHaveBeenCalledOnce();
});

test("API rejects missing, expired and wrong-role tokens", async () => {
  server.use(...handlers());
  for (const bad of [undefined, token(["patient"], -10)]) {
    const expire = useToken(bad);
    await expect(portal()).rejects.toThrow();
    expect(expire).toHaveBeenCalledOnce();
  }
  const expire = useToken(token(["patient"]));
  await expect(portal("users/0", { active: false })).rejects.toThrow();
  expect(expire).not.toHaveBeenCalled();
  expect((await portal()).users).toEqual([]);
});
test("renews once after a 401 and retries", async () => {
  server.use(...handlers());
  const expire = useToken(token(["doctor"], -10), token(["doctor"]));
  expect((await portal()).patients).toHaveLength(4);
  expect(expire).not.toHaveBeenCalled();
});
test("reads roles from a token", () => {
  expect(rolesOf(token(["offline_access", "doctor"]))).toEqual(["doctor"]);
  expect(rolesOf("rubbish")).toEqual([]);
});
test("idle timeout fires once, and activity postpones it", () => {
  vi.useFakeTimers();
  const onIdle = vi.fn();
  renderHook(() => useIdleTimeout(onIdle, 60_000));
  vi.advanceTimersByTime(50_000);
  fireEvent.keyDown(window);
  vi.advanceTimersByTime(50_000);
  expect(onIdle).not.toHaveBeenCalled();
  vi.advanceTimersByTime(60_000);
  expect(onIdle).toHaveBeenCalledOnce();
});
