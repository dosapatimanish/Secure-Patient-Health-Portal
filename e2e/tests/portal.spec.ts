import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

interface DemoUser {
  username: string;
  credentials: { value: string }[];
}
// The local demo users, read from the realm Keycloak imports.
const realm = JSON.parse(
  readFileSync(new URL("../../keycloak/realm.json", import.meta.url), "utf8"),
) as { users: DemoUser[] };

type Role = "patient" | "doctor" | "admin";
const home = { patient: "Dashboard", doctor: "Patient list", admin: "User admin" };
const menu = {
  patient: ["Dashboard", "Appointments", "Medical records", "Profile"],
  doctor: ["Patient list"],
  admin: ["User admin"],
};
const paths: Record<Role, string[]> = {
  patient: ["/appointments", "/records", "/profile"],
  doctor: ["/patients"],
  admin: ["/admin"],
};

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name });
const loginForm = (page: Page) => page.locator("#username");

async function signIn(page: Page, role: Role) {
  await page.goto("/");
  const user = realm.users.find((u) => u.username === role)!;
  await loginForm(page).fill(user.username);
  await page.locator("#password").fill(user.credentials[0].value);
  await page.locator("#kc-login").click();
  await expect(heading(page, home[role])).toBeVisible();
}

// Anything the Content Security Policy blocks is a failure.
let blocked: string[];
test.beforeEach(({ page }) => {
  blocked = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy"))
      blocked.push(message.text());
  });
});
test.afterEach(() => expect(blocked).toEqual([]));

for (const role of ["patient", "doctor", "admin"] as const) {
  test(`${role} sees only their own screens`, async ({ page }) => {
    await signIn(page, role);
    await expect(page.getByRole("navigation").getByRole("link")).toHaveText(
      menu[role],
    );
    const others = Object.entries(paths).filter(([r]) => r !== role);
    for (const path of others.flatMap(([, list]) => list)) {
      // A full page load: tokens are in memory, so this signs in again by SSO.
      await page.goto(path);
      await expect(heading(page, "Access denied")).toBeVisible();
    }
  });
}

test("patient reads records and saves contact details", async ({ page }) => {
  await signIn(page, "patient");
  await page.getByRole("link", { name: "Medical records" }).click();
  await page.getByText("Annual checkup").click();
  await expect(page.getByText(/Routine exam/)).toBeVisible();
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved")).toBeVisible();
});

test("doctor sees assigned patients only", async ({ page }) => {
  await signIn(page, "doctor");
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "Maya Patel",
    "Leo Brooks",
    "Amara Reed",
  ]);
});

test("admin disables and restores an account", async ({ page }) => {
  await signIn(page, "admin");
  const button = (name: string) => page.getByRole("button", { name });
  // Restore first, in case an earlier run stopped halfway.
  await expect(button("Disable Alex Green")).toBeVisible();
  if (await button("Enable Dr. Sarah Kim").isVisible())
    await button("Enable Dr. Sarah Kim").click();
  await button("Disable Dr. Sarah Kim").click();
  await expect(page.getByText("Doctor · Inactive")).toBeVisible();
  await button("Enable Dr. Sarah Kim").click();
  await expect(page.getByText("Doctor · Active")).toBeVisible();
});

test("tokens are not stored and logout ends the session", async ({ page }) => {
  await signIn(page, "patient");
  const stored = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
  );
  expect(stored).not.toContain("eyJ");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(loginForm(page)).toBeVisible();
  // The Keycloak session is gone too: no silent sign-in.
  await page.goto("/records");
  await expect(loginForm(page)).toBeVisible();
});

test("HTTPS responses carry security headers", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  // Deliberately not sent for localhost.
  expect(headers["strict-transport-security"]).toBeUndefined();
  const named = await request.get("/", { headers: { Host: "portal.example" } });
  expect(named.headers()["strict-transport-security"]).toContain("max-age=");

  expect((await request.get("/api/portal")).status()).toBe(401);
});
