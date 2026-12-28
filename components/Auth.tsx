"use client";
import { Waves } from "./Art";
import { FormEvent, useState, useEffect } from "react";
import { Providers } from "./Extras";
import { X } from "lucide-react";
import { api, authEvents } from "../lib/model";
import { credentials, profileFields, Profile } from "../lib/account";
export function useExpiry(expiresAt?: number) {
  useEffect(() => {
    if (!expiresAt) return;
    const refresh = () => window.location.reload();
    authEvents?.addEventListener("message", refresh);
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    const expire = () => window.dispatchEvent(new Event("session-expired"));
    const timer = window.setTimeout(
      expire,
      Math.max(0, expiresAt - Date.now()),
    );
    const check = () => {
      if (Date.now() >= expiresAt) expire();
    };
    window.addEventListener("focus", check);
    return () => {
      clearTimeout(timer);
      authEvents?.removeEventListener("message", refresh);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("focus", check);
    };
  }, [expiresAt]);
}
export function ProfileFields({ profile }: { profile?: Profile }) {
  const [bio, setBio] = useState(profile?.bio ?? "");
  return (
    <>
      <label>
        Display name
        <input
          className="form-control"
          name="displayName"
          defaultValue={profile?.displayName}
          autoComplete="nickname"
          required
          maxLength={80}
        />
      </label>
      <label>
        Bio <small>(optional)</small>
        <textarea
          name="bio"
          className="form-control"
          rows={3}
          value={bio}
          maxLength={160}
          onChange={(e) => setBio(e.target.value)}
        />
        <small className="d-block text-end">{bio.length}/160</small>
      </label>
    </>
  );
}
export function Auth({
  expired,
  close,
  done,
}: {
  expired: boolean;
  close?: () => void;
  done: () => void;
}) {
  const [register, toggle] = useState(false),
    [busy, setBusy] = useState(false),
    [error, fail] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    fail("");
    let created = false;
    try {
      const fields = new FormData(e.currentTarget);
      const login = credentials(fields);
      if (register) {
        await api("register", { ...login, ...profileFields(fields) });
        created = true;
      }
      await api("login", login);
      done();
    } catch (e) {
      if (created) toggle(false);
      fail(
        (created ? "Account created. Please sign in. " : "") +
          (e as Error).message,
      );
      setBusy(false);
    }
  }
  return (
    <form className="auth-form d-grid gap-3" onSubmit={submit}>
      <div className="d-flex align-items-center justify-content-between">
        {close ? (
          <h2 id="dialog-title">
            {register ? "Join SkillLoop" : "Sign in to SkillLoop"}
          </h2>
        ) : (
          <h1>{register ? "Join SkillLoop" : "Sign in to SkillLoop"}</h1>
        )}
        {close && (
          <button
            type="button"
            className="btn"
            aria-label="Close"
            onClick={close}
            disabled={busy}
          >
            <X />
          </button>
        )}
      </div>
      {expired && (
        <p role="status" className="mb-0">
          Your session expired. Sign in again to continue.
        </p>
      )}
      <fieldset disabled={busy} className="d-grid gap-3">
        <Providers />
        {process.env.NEXT_PUBLIC_TEST_MAIL === "1" && (
          <small className="text-secondary">
            New here? Use GitHub or Google to verify your email and start
            trades. Password sign-up supports browsing, but public verification
            and reset emails are unavailable.
          </small>
        )}
        <label>
          Email
          <input
            className="form-control"
            name="email"
            placeholder="you@example.com"
            type="email"
            required
            maxLength={254}
            autoComplete="username"
          />
        </label>
        <label>
          Password
          <input
            className="form-control"
            type="password"
            name="password"
            autoComplete={register ? "new-password" : "current-password"}
            required
          />
        </label>
        {register && (
          <>
            <small>Use at least 10 characters and up to 72 UTF-8 bytes.</small>
            <ProfileFields />
          </>
        )}
        {error && (
          <div role="alert" className="alert alert-danger mb-0">
            {error}
          </div>
        )}
        <button className="btn btn-primary">
          {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
        </button>
        <button
          type="button"
          className="link-primary fw-semibold"
          onClick={() => {
            fail("");
            toggle(!register);
          }}
        >
          {register ? "Already a member? Sign in" : "Create an account"}
        </button>
        {!register && (
          <a href="/access#forgot" className="text-center">
            Forgot password?
          </a>
        )}
      </fieldset>
    </form>
  );
}

export function SignInPanel({ expired }: { expired: boolean }) {
  return (
    <section className="card sign-in-panel">
      <div className="sign-in-scene">
        <Waves />
        <p>
          Share a skill.
          <br />
          Learn one in return.
        </p>
      </div>
      <Auth expired={expired} done={() => location.reload()} />
    </section>
  );
}
