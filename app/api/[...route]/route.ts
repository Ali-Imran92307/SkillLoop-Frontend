import { NextRequest, NextResponse } from "next/server";
const cookie = "skillloop_session";
const respond = (value: unknown, status = 200) =>
  NextResponse.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (message: string, status: number) => respond({ message }, status);
type Context = { params: Promise<{ route: string[] }> };
async function handle(req: NextRequest, ctx: Context) {
  const route = (await ctx.params).route.join("/");
  const read = req.method === "GET";
  const origin = req.headers.get("origin");
  if (
    !read &&
    (!origin ||
      (!!process.env.SKILLLOOP_PUBLIC_ORIGIN &&
        origin !== process.env.SKILLLOOP_PUBLIC_ORIGIN) ||
      !URL.canParse(origin) ||
      new URL(origin).host !== req.headers.get("host"))
  )
    return fail("Invalid origin", 403);
  const token = req.cookies.get(cookie)?.value;
  if (read && route === "session" && !token) return respond(null);
  if (req.method === "POST" && route === "logout") {
    const res = respond(null);
    res.cookies.delete(cookie);
    return res;
  }
  const publicAccess = read
    ? route === "auth/options"
    : req.method === "POST" && ["auth/forgot", "auth/finish"].includes(route);
  const extra =
    publicAccess ||
    (read && ["saved", "auth/status"].includes(route)) ||
    (req.method === "POST" && route === "auth/resend") ||
    (["POST", "DELETE"].includes(req.method) &&
      /^saved\/[a-f0-9-]{36}$/.test(route));
  const upload =
    req.method === "POST" && /^trades\/[a-f0-9-]{36}\/files$/.test(route);
  const download =
    read && /^trades\/[a-f0-9-]{36}\/files\/\d{1,19}$/.test(route);
  const login = req.method === "POST" && route === "login";
  const register = req.method === "POST" && route === "register";
  const profile = read && /^users\/[a-f0-9-]{36}$/i.test(route);
  const community = read
    ? /^community\/(home|graph|admin|suggestions|(profile|review)\/[a-f0-9-]{36})$/i.test(
        route,
      )
    : req.method === "POST" &&
      /^community\/(profile|(admin|review|schedule|book|report)\/[a-f0-9-]{36})$/i.test(
        route,
      );
  const browse = read && (route === "listings" || route === "listings/pins");
  const item = /^listings\/[a-f0-9-]{36}$/i.test(route);
  if (
    !publicAccess &&
    !login &&
    !register &&
    !profile &&
    !token &&
    !(read && community && route.startsWith("community/profile/")) &&
    !browse &&
    !(read && item)
  )
    return fail("Sign in again to continue.", 401);
  const base = (
    process.env.SKILLLOOP_API_URL || "http://127.0.0.1:3000/api"
  ).replace(/\/$/, "");
  const tradeRead =
    read &&
    /^(trades(\/[a-f0-9-]{36}(\/messages)?)?|notifications(\/unread)?|listings\/[a-f0-9-]{36}\/meetup\/[a-f0-9-]{36})$/.test(
      route,
    );
  const tradeWrite =
    (req.method === "PATCH" &&
      /^(trades\/[a-f0-9-]{36}\/(accept|decline|withdraw|cancel|complete)|notifications\/\d{1,19}\/read)$/.test(
        route,
      )) ||
    (req.method === "POST" &&
      /^trades\/[a-f0-9-]{36}\/(messages|vouch)$/.test(route));
  const allowed =
    req.method === "PATCH" || req.method === "DELETE"
      ? item || route === "users/me"
      : read
        ? browse ||
          route === "listings/mine" ||
          /^(matches|session|(trust|users|listings)\/[\da-f-]{36})$/i.test(
            route,
          )
        : login ||
          register ||
          ["trades", "listings", "listings/lookup"].includes(route);
  if (
    !extra &&
    !upload &&
    !download &&
    !community &&
    !allowed &&
    !tradeRead &&
    !tradeWrite
  )
    return fail("Unknown route", 404);
  try {
    let target = login || register ? "auth/" + route : route;
    let expiresAt: number | undefined;
    if (route === "session") {
      // Only the backend validates the token. Use the subject solely to locate the profile.
      let sub: unknown;
      try {
        const claims = JSON.parse(
          Buffer.from(token!.split(".")[1], "base64url").toString(),
        );
        sub = claims.sub;
        expiresAt = Number(claims.exp) * 1000;
      } catch {}
      if (
        typeof sub !== "string" ||
        !/^[-a-f0-9]{36}$/i.test(sub) ||
        !expiresAt ||
        expiresAt <= Date.now()
      ) {
        const res = fail("Session expired. Please sign in again.", 401);
        res.cookies.delete(cookie);
        return res;
      }
      target = "trust/" + sub;
    }
    if (
      upload &&
      (!req.headers.get("content-type")?.startsWith("multipart/form-data;") ||
        !req.headers.get("content-length") ||
        Number(req.headers.get("content-length")) > 5246976)
    )
      return fail("Use a file up to 5 MB.", 413);
    const upstream = await fetch(
      base + "/" + target + (browse || tradeRead ? req.nextUrl.search : ""),
      {
        method: req.method,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
        headers: {
          "content-type": upload
            ? req.headers.get("content-type")!
            : "application/json",
          "x-client-ip":
            req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ||
            "unknown",
          ...(!login && !register && token
            ? { Authorization: "Bearer " + token }
            : {}),
        },
        body:
          read ||
          req.method === "DELETE" ||
          (tradeWrite && req.method === "PATCH")
            ? undefined
            : upload
              ? await req.arrayBuffer()
              : await req.text(),
      },
    );
    if (download && upstream.ok) {
      return new NextResponse(upstream.body, {
        headers: {
          "Content-Type":
            upstream.headers.get("content-type") || "application/octet-stream",
          "Content-Disposition":
            upstream.headers.get("content-disposition") || "attachment",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "sandbox",
        },
      });
    }
    if (!upstream.ok) {
      const status = upstream.status;
      if (
        status === 403 &&
        req.method === "POST" &&
        (route === "trades" || route.startsWith("community/book/"))
      )
        return fail(
          "Verify your email in Account settings before starting a trade.",
          403,
        );
      if (community && status !== 401) {
        const msg = (await upstream.json().catch(() => null))?.message;
        return fail(
          status === 403
            ? "You do not have permission for this action."
            : status === 503
              ? "Graph unavailable. Check Neo4j and try again."
              : status === 409 && typeof msg === "string"
                ? msg
                : "Check the details and try again.",
          status,
        );
      }
      const res = fail(
        status === 404 && route.includes("/meetup/")
          ? "No meetup shared."
          : status === 403 && (tradeRead || tradeWrite)
            ? "You cannot perform this action."
            : status === 404 && (tradeRead || tradeWrite)
              ? "This trade or notification is unavailable."
              : status === 409 && tradeWrite
                ? route.endsWith("/vouch")
                  ? "Already vouched or partner unavailable."
                  : "The trade or listing has changed. Refresh to see its current status."
                : status === 401
                  ? login
                    ? "Check your email and password."
                    : "Session expired. Please sign in again."
                  : status === 403
                    ? "Only the owner can change this listing."
                    : status === 409
                      ? register
                        ? "This email is unavailable. Try signing in."
                        : "This trade is already open or the listings have changed."
                      : status === 404
                        ? "This member or listing is no longer available."
                        : status === 400
                          ? "Check the supplied details."
                          : "Could not load SkillLoop. Please try again.",
        status,
      );
      if (status === 401 && !login) res.cookies.delete(cookie);
      return res;
    }
    if (req.method === "DELETE" && route === "users/me") {
      const res = respond({ success: true });
      res.cookies.delete(cookie);
      return res;
    }
    const data = await upstream.json();
    if (profile) {
      const {
        id,
        displayName,
        bio,
        trust,
        totalTrades,
        completedTrades,
        listings,
      } = data;
      return respond({
        id,
        displayName,
        bio,
        trust,
        totalTrades,
        completedTrades,
        listings: listings.map(
          ({ id, title, type, tags, category }: Record<string, unknown>) => ({
            id,
            title,
            type,
            tags,
            category,
          }),
        ),
      });
    }
    if (login) {
      const res = respond({ success: true });
      res.cookies.set(cookie, data.accessToken, {
        httpOnly: true,
        sameSite: "lax",
        secure:
          !!process.env.SKILLLOOP_PUBLIC_ORIGIN ||
          req.nextUrl.protocol === "https:" ||
          req.headers.get("x-forwarded-proto") === "https",
        maxAge: data.expiresIn,
        path: "/",
      });
      return res;
    }
    return respond(
      route === "session"
        ? { id: target.slice(6), trust: data, expiresAt }
        : data,
      upstream.status,
    );
  } catch {
    return fail(
      "Unable to reach the SkillLoop API. Check the connection and try again.",
      503,
    );
  }
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
