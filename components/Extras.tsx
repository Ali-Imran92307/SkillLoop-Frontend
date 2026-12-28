"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Sun, Moon, Heart, ShieldCheck } from "lucide-react";
import { api } from "../lib/model";
import { Listing } from "../lib/listings";
import Assistant from "./Assistant";
export function SecondaryHeader() {
  const path = usePathname();
  if (path === "/") return null;
  return (
    <>
      <header className="border-bottom">
        <nav className="container navbar secondary-nav" aria-label="Main">
          <a href="/" className="brand me-auto">
            <img width={36} height={36} alt="" src="/icon.svg" />
            SkillLoop
          </a>
          <a href="/" className="home-link">
            Dashboard
          </a>
          <a
            href="/trades"
            aria-current={path === "/trades" ? "page" : undefined}
          >
            Trades
          </a>
          <a
            href="/account"
            aria-current={path === "/account" ? "page" : undefined}
          >
            Account
          </a>
          <Theme />
        </nav>
      </header>
      <Assistant key={path} />
    </>
  );
}
export function Theme() {
  const [dark, set] = useState(false);
  useEffect(() => {
    set(document.documentElement.dataset.bsTheme === "dark");
  }, []);

  return (
    <button
      className="theme-switch"
      aria-label={dark ? "Light mode" : "Dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      onClick={() => {
        const value = dark ? "light" : "dark";
        document.documentElement.dataset.bsTheme = value;
        set(!dark);
        try {
          localStorage.setItem("skillloop-theme", value);
        } catch {}
      }}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
export function Skeleton({ title }: { title: string }) {
  return (
    <section role="status">
      <small>{title}</small>
      <div className="skeleton" aria-hidden>
        <div />
        <div />
        <div />
        <div />
      </div>
    </section>
  );
}
export function Providers() {
  const [available, set] = useState<string[]>([]),
    [msg, say] = useState("");
  useEffect(() => {
    const result = new URLSearchParams(location.search).get("oauth");
    if (result)
      say(
        result === "existing"
          ? "That email already has an account. Use your original sign-in method."
          : result === "setup"
            ? "Check the configured callback address."
            : "Sign-in cancelled or expired. Try again.",
      );
    api<{ providers: { provider: string }[] }>("auth/options")
      .then((x) => set(x.providers.map((p) => p.provider)))
      .catch(() => {});
  }, []);
  return (
    <div>
      <div className="d-flex flex-wrap gap-2">
        {["Google", "GitHub"].map((label) => {
          const name = label.toLowerCase();
          return available.includes(name) ? (
            <a
              key={name}
              className="btn btn-outline-secondary flex-fill"
              href={"/api/oauth/" + name + "/start"}
            >
              Continue with {label}
            </a>
          ) : (
            <button
              type="button"
              key={name}
              className="btn btn-outline-secondary flex-fill"
              onClick={() =>
                say(
                  label +
                    " sign-in needs an OAuth client ID and secret in the backend settings.",
                )
              }
            >
              {label} · Setup needed
            </button>
          );
        })}
      </div>
      {msg && (
        <small role="status" className="d-block mt-2">
          {msg}
        </small>
      )}
    </div>
  );
}
export function Verification() {
  const [user, set] = useState<{ email: string; verified: boolean }>(),
    [msg, say] = useState("");
  useEffect(() => {
    api<{ email: string; verified: boolean }>("auth/status")
      .then(set)
      .catch(() => {});
  }, []);
  if (!user) return null;
  return (
    <section className="inset verification mb-3">
      <b>
        <ShieldCheck size={18} />{" "}
        {user.verified ? "Email verified" : "Verify your email"}
      </b>
      <div>{user.email}</div>
      {!user.verified && (
        <>
          <button
            className="btn btn-sm btn-outline-primary mt-2"
            onClick={async () => {
              try {
                const r = await api<{ delivery: string }>("auth/resend", {});
                say(
                  r.delivery === "local"
                    ? "Check the local mail outbox. One link per minute."
                    : "Check your inbox. One link per minute.",
                );
              } catch {
                say("Unable to send. Check mail delivery settings.");
              }
            }}
          >
            Send verification link
          </button>
          <small className="d-block" role="status">
            {msg}
          </small>
        </>
      )}
    </section>
  );
}
export function Favorite({
  id,
  changed,
}: {
  id: string;
  changed?: () => void;
}) {
  const [saved, set] = useState(false),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    let active = true;
    api<{ id: string } | null>("session")
      .then((s) => (s ? api<Listing[]>("saved") : []))
      .then((rows) => {
        if (active) set(rows.some((r) => r.id === id));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [id]);
  return (
    <div className="mb-3">
      <button
        className="btn btn-outline-primary btn-sm"
        disabled={busy}
        aria-pressed={saved}
        onClick={async () => {
          lock(true);
          try {
            if (!(await api("session"))) {
              fail("Sign in to save listings.");
              return;
            }
            await api(
              "saved/" + id,
              undefined,
              undefined,
              saved ? "DELETE" : "POST",
            );
            set(!saved);
            changed?.();
          } catch {
            fail("Could not update favorites.");
          } finally {
            lock(false);
          }
        }}
      >
        <Heart size={16} fill={saved ? "currentColor" : "none"} />{" "}
        {busy ? "Updating…" : saved ? "Remove from saved" : "Save listing"}
      </button>{" "}
      {error && (
        <small role="alert" className="text-danger">
          {error}
        </small>
      )}
    </div>
  );
}
