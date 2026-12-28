import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string; step: string }> },
) {
  const { provider, step } = await params;
  const base = (
    process.env.SKILLLOOP_API_URL || "http://127.0.0.1:3000/api"
  ).replace(/\/$/, "");
  const cookie = "skillloop_oauth_" + provider;
  // NextURL normalizes loopback IPs to localhost. Keep the browser's
  // exact loopback host for OAuth callbacks and host-only session cookies.
  const publicOrigin = process.env.SKILLLOOP_PUBLIC_ORIGIN;
  const origin = new URL(publicOrigin || req.nextUrl.origin);
  if (
    publicOrigin &&
    (origin.origin !== publicOrigin ||
      origin.protocol !== "https:" ||
      origin.host !== req.headers.get("host"))
  )
    return new NextResponse(null, { status: 400 });
  // Standalone Next.js sees Docker's bind address and internal port.
  // Compose publishes this service only on the local IPv4 loopback.
  if (origin.hostname === "0.0.0.0") {
    const host = req.headers.get("host") ?? "";
    const local = /^(127\.0\.0\.1|localhost):([1-9]\d{0,4})$/.exec(host);
    if (!local || Number(local[2]) > 65535)
      return new NextResponse(null, { status: 400 });
    origin.hostname = local[1];
    origin.port = local[2];
  }
  if (
    origin.hostname === "localhost" &&
    req.headers.get("host") ===
      "127.0.0.1" + (origin.port ? ":" + origin.port : "")
  ) {
    origin.hostname = "127.0.0.1";
  }
  const options = {
    httpOnly: true,
    secure: origin.protocol === "https:",
    sameSite: "lax" as const,
    path: "/",
  };
  const redirect = (path: string) => {
    const r = NextResponse.redirect(new URL(path, origin));
    r.headers.set("Cache-Control", "no-store");
    r.headers.set("Referrer-Policy", "no-referrer");
    r.cookies.delete(cookie);
    return r;
  };
  if (!["github", "google"].includes(provider))
    return new NextResponse(null, { status: 404 });
  try {
    if (step === "start") {
      const data = await (
        await fetch(base + "/auth/options", { cache: "no-store" })
      ).json();
      const info = data.providers.find(
        (x: { provider: string }) => x.provider === provider,
      );
      if (!info || new URL(info.callback).origin !== origin.origin)
        return redirect("/account?oauth=setup");
      const google = provider === "google";
      const state = randomBytes(32).toString("hex"),
        verifier = randomBytes(48).toString("base64url");
      const query = new URLSearchParams({
        client_id: info.id,
        redirect_uri: info.callback,
        response_type: "code",
        scope: google ? "openid email profile" : "read:user user:email",
        state,
        code_challenge_method: "S256",
        code_challenge: createHash("sha256")
          .update(verifier)
          .digest("base64url"),
      });
      const res = NextResponse.redirect(
        (google
          ? "https://accounts.google.com/o/oauth2/v2/auth?"
          : "https://github.com/login/oauth/authorize?") + query,
      );
      res.headers.set("Cache-Control", "no-store");
      res.cookies.set(cookie, state + "." + verifier, {
        ...options,
        maxAge: 600,
      });
      return res;
    }
    const [state, verifier] = (req.cookies.get(cookie)?.value || "").split(".");
    const code = req.nextUrl.searchParams.get("code");
    if (
      step !== "callback" ||
      !code ||
      !state ||
      !verifier ||
      state !== req.nextUrl.searchParams.get("state")
    )
      return redirect("/account?oauth=failed");
    const result = await fetch(base + "/auth/oauth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, code, verifier }),
      redirect: "error",
      cache: "no-store",
    });
    if (!result.ok)
      return redirect(
        result.status === 409
          ? "/account?oauth=existing"
          : "/account?oauth=failed",
      );
    const data = await result.json();
    const res = redirect("/");
    res.cookies.set("skillloop_session", data.accessToken, {
      ...options,
      maxAge: data.expiresIn,
    });
    return res;
  } catch {
    return redirect("/account?oauth=failed");
  }
}
