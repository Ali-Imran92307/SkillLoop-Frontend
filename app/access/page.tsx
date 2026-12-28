"use client";
import { KeyRound, MailCheck } from "lucide-react";
import { useState, useEffect } from "react";
import { api, authEvents } from "../../lib/model";
export default function Access() {
  const [params, set] = useState<URLSearchParams>(),
    [msg, say] = useState(""),
    [done, finish] = useState(false),
    [busy, lock] = useState(false);
  useEffect(() => {
    function readLink() {
      set(new URLSearchParams(location.hash.slice(1)));
      finish(false);
      say("");
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);
  const reset = params?.has("reset"),
    purpose = reset ? "reset" : "verify";
  const forgot = params?.has("forgot");
  return (
    <main className="container" style={{ maxWidth: 510 }}>
      <section className="card recovery p-3 p-md-4 mt-md-4">
        <span className="avatar mb-3">
          {forgot || reset ? <KeyRound /> : <MailCheck />}
        </span>
        <h1>
          {forgot
            ? "Forgot password?"
            : reset
              ? "Set a new password"
              : "Verify your email"}
        </h1>
        {forgot && !done && (
          <p className="text-secondary">
            {process.env.NEXT_PUBLIC_TEST_MAIL === "1"
              ? "Reset emails are currently limited to the test inbox. If you joined with GitHub or Google, use that sign-in option."
              : "Enter the email you used to join SkillLoop to request a password reset link."}
          </p>
        )}
        {!done && params && (
          <form
            className="d-grid gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              lock(true);
              const fields = new FormData(e.currentTarget);
              try {
                if (forgot) {
                  const result = await api<{ delivery: string }>(
                    "auth/forgot",
                    { email: fields.get("email") },
                  );
                  say(
                    result.delivery === "local"
                      ? "If this account exists, a link will appear in the local mail outbox."
                      : "If this account exists, check your inbox for a reset link.",
                  );
                } else {
                  await api("auth/finish", {
                    purpose,
                    token: params.get(purpose),
                    password: fields.get("password"),
                  });
                  if (reset) {
                    await api("logout", {});
                    authEvents?.postMessage("changed");
                  }
                  say(
                    reset
                      ? "Password updated. Sign in with your new password."
                      : "Your email has been verified.",
                  );
                  history.replaceState(null, "", "/access");
                }
                finish(true);
              } catch {
                say(
                  forgot
                    ? "Unable to request a link. Check the email and delivery settings."
                    : "Link invalid or expired. Request a new link and check your password length.",
                );
              } finally {
                lock(false);
              }
            }}
          >
            {forgot ? (
              <label>
                Email
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  name="email"
                  required
                  className="form-control"
                />
              </label>
            ) : reset ? (
              <label>
                New password
                <input
                  className="form-control"
                  required
                  type="password"
                  name="password"
                  minLength={10}
                  maxLength={72}
                  autoComplete="new-password"
                />
                <small>10 characters minimum, up to 72 UTF-8 bytes.</small>
              </label>
            ) : (
              <p>Confirm that this address belongs to you.</p>
            )}
            <button disabled={busy} className="btn btn-primary">
              {busy
                ? "Please wait…"
                : forgot
                  ? "Send reset link"
                  : reset
                    ? "Save password"
                    : "Verify email"}
            </button>
          </form>
        )}
        {msg && (
          <p
            className={
              done ? "alert alert-success mt-3" : "alert alert-danger mt-3"
            }
            role={done ? "status" : "alert"}
          >
            {msg}
          </p>
        )}
        <a className="mt-3" href="/account">
          Back to account
        </a>
      </section>
    </main>
  );
}
