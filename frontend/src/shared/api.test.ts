import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  test,
} from "vitest";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { forgetPayloadKey, portal, setAuth } from "./api";
import { handlers } from "./mock";
import { importKey } from "../cache/crypto";
import { PayloadError, seal, unseal, type Envelope } from "./envelope";

const claims = {
  sub: "user-1",
  exp: Math.floor(Date.now() / 1000) + 300,
  realm_access: { roles: ["patient", "doctor", "admin"] },
};
const token = `x.${btoa(JSON.stringify(claims))}.x`;
const authorization = { Authorization: "Bearer " + token };
const url = (path: string) => location.origin + "/api/" + path;

const server = setupServer();
let wire: string[] = [];
beforeAll(() => {
  server.listen();
  server.events.on("request:start", async ({ request }) => {
    wire.push(await request.clone().text());
  });
  server.events.on("response:mocked", async ({ request, response }) => {
    if (!request.url.endsWith("-key")) wire.push(await response.clone().text());
  });
});
beforeEach(() => {
  wire = [];
  forgetPayloadKey();
  setAuth({
    token: () => token,
    renew: async () => undefined,
    expire: () => {},
  });
  server.use(...handlers());
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

async function realResponse() {
  await portal();
  const response = await fetch(url("portal"), { headers: authorization });
  return (await response.json()) as Envelope;
}
const answerWith = (body: object | string) =>
  server.use(
    http.get("*/api/portal", () =>
      typeof body === "string"
        ? new HttpResponse(body)
        : HttpResponse.json(body),
    ),
  );

test("requests and responses carry only ciphertext", async () => {
  const saved = await portal("profile", {
    email: "private@example.com",
    phone: "202-555-0199",
  });
  expect(saved.patients[0].email).toBe("private@example.com");
  expect((await portal()).records[0].title).toBe("Complete blood count");
  await expect.poll(() => wire.filter(Boolean).length).toBeGreaterThan(2);
  expect(wire.join()).not.toMatch(/private@|Maya|blood|Dr\./);
  for (const body of wire.filter(Boolean))
    expect(Object.keys(JSON.parse(body))).toEqual(["kid", "iv", "data"]);
});
test.each([
  [
    "changed ciphertext",
    (e: Envelope) => ({
      ...e,
      data: (e.data[0] === "A" ? "B" : "A") + e.data.slice(1),
    }),
  ],
  ["an unknown key ID", (e: Envelope) => ({ ...e, kid: "other" })],
  ["plain JSON", () => ({ patients: [], records: [] })],
  ["something that is not JSON", () => "<html>"],
])("rejects %s with a clear error", async (_, change) => {
  answerWith(change(await realResponse()));
  await expect(portal()).rejects.toThrow(PayloadError);
});
test("a response cannot be replayed for another request", async () => {
  const envelope = await realResponse();
  server.use(http.patch("*/api/profile", () => HttpResponse.json(envelope)));
  await expect(portal("profile", {})).rejects.toThrow(PayloadError);
});
test("the server refuses a plain or misdirected request body", async () => {
  const issued = await (
    await fetch(url("payload-key"), { headers: authorization })
  ).json();
  const key = { kid: issued.kid, key: await importKey(issued.key) };
  const exchange = {
    direction: "request",
    method: "PATCH",
    path: "users/1",
    user: "user-1",
  } as const;
  const misdirected = await seal(key, { active: false }, exchange);
  expect(await unseal(key, misdirected, exchange)).toEqual({ active: false });
  for (const body of [{ active: false }, misdirected]) {
    const response = await fetch(url("users/0"), {
      method: "PATCH",
      headers: authorization,
      body: JSON.stringify(body),
    });
    expect(response.status).toBe(400);
  }
  expect((await portal()).users[0].active).toBe(true);
});
