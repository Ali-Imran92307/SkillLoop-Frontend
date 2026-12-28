import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { GET } from "../app/api/oauth/[provider]/[step]/route";

for (const provider of ["google", "github"]) {
  for (const docker of [false, true]) {
    test(
      provider +
        " preserves the loopback host across " +
        (docker ? "Docker" : "native") +
        " OAuth redirects",
      async (t) => {
        const host = docker ? "127.0.0.1:3200" : "127.0.0.1:3100";
        const origin = "http://" + host;
        const path = "/api/oauth/" + provider + "/";
        const base = (docker ? "http://0.0.0.0:3100" : origin) + path;
        const callback = origin + path + "callback";
        t.mock.method(global, "fetch", async (url: string) => {
          if (url.endsWith("/auth/options")) {
            return Response.json({
              providers: [{ provider, id: "mock", callback }],
            });
          }
          assert.ok(url.endsWith("/auth/oauth"));
          return Response.json({ accessToken: "mock", expiresIn: 60 });
        });
        const start = await GET(
          new NextRequest(base + "start", { headers: { host } }),
          {
            params: Promise.resolve({ provider, step: "start" }),
          },
        );
        const url = new URL(start.headers.get("location")!);
        assert.equal(
          url.hostname,
          provider === "google" ? "accounts.google.com" : "github.com",
        );
        assert.equal(url.searchParams.get("redirect_uri"), callback);
        const state = url.searchParams.get("state");
        const cookie = start.headers.get("set-cookie")!.split(";")[0];
        const result = await GET(
          new NextRequest(base + "callback?code=mock&state=" + state, {
            headers: { host, cookie },
          }),
          { params: Promise.resolve({ provider, step: "callback" }) },
        );
        assert.equal(result.headers.get("location"), origin + "/");
        assert.equal(result.cookies.get("skillloop_session")?.value, "mock");
      },
    );
  }
}

test("Docker OAuth rejects non-local or malformed redirect hosts", async () => {
  for (const host of [
    "example.org:3200",
    "127.0.0.1:99999",
    "127.0.0.1:3200@example.org",
  ]) {
    const response = await GET(
      new NextRequest("http://0.0.0.0:3100/api/oauth/google/callback", {
        headers: { host },
      }),
      { params: Promise.resolve({ provider: "google", step: "callback" }) },
    );
    assert.equal(response.status, 400);
    assert.equal(response.headers.has("location"), false);
  }
});

test("Public OAuth enforces the configured host and HTTPS cookies", async (t) => {
  const host = "skills.example.org";
  const origin = "https://" + host;
  const callback = origin + "/api/oauth/github/callback";
  const prior = process.env.SKILLLOOP_PUBLIC_ORIGIN;
  process.env.SKILLLOOP_PUBLIC_ORIGIN = origin;
  t.after(() => {
    if (prior === undefined) delete process.env.SKILLLOOP_PUBLIC_ORIGIN;
    else process.env.SKILLLOOP_PUBLIC_ORIGIN = prior;
  });
  t.mock.method(global, "fetch", async () =>
    Response.json({
      providers: [{ provider: "github", id: "mock", callback }],
    }),
  );
  const start = (host: string) =>
    GET(
      new NextRequest("http://0.0.0.0:8080/api/oauth/github/start", {
        headers: { host },
      }),
      { params: Promise.resolve({ provider: "github", step: "start" }) },
    );
  assert.equal((await start("wrong.example.org")).status, 400);
  const r = await start(host);
  assert.equal(
    new URL(r.headers.get("location")!).searchParams.get("redirect_uri"),
    callback,
  );
  assert.equal(r.cookies.get("skillloop_oauth_github")?.secure, true);
});
