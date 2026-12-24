import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { GET } from "../app/api/oauth/[provider]/[step]/route";

for (const provider of ["google", "github"]) {
  test(provider + " preserves the loopback host across OAuth redirects", async (t) => {
    const host = "127.0.0.1:3100";
    const origin = "http://" + host;
    const base = origin + "/api/oauth/" + provider + "/";
    const callback = base + "callback";
    t.mock.method(global, "fetch", async (url: string) => {
      if (url.endsWith("/auth/options")) {
        return Response.json({ providers: [{ provider, id: "mock", callback }] });
      }
      assert.ok(url.endsWith("/auth/oauth"));
      return Response.json({ accessToken: "mock", expiresIn: 60 });
    });
    const start = await GET(new NextRequest(base + "start", { headers: { host } }), {
      params: Promise.resolve({ provider, step: "start" }),
    });
    const url = new URL(start.headers.get("location")!);
    assert.equal(url.hostname, provider === "google" ? "accounts.google.com" : "github.com");
    assert.equal(url.searchParams.get("redirect_uri"), callback);
    const state = url.searchParams.get("state");
    const cookie = start.headers.get("set-cookie")!.split(";")[0];
    const result = await GET(
      new NextRequest(callback + "?code=mock&state=" + state, { headers: { host, cookie } }),
      { params: Promise.resolve({ provider, step: "callback" }) },
    );
    assert.equal(result.headers.get("location"), origin + "/");
    assert.equal(result.cookies.get("skillloop_session")?.value, "mock");
  });
}
