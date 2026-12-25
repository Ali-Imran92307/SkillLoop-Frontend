"use client";
import { useState, useEffect, FormEvent } from "react";
import { api, initials } from "../../lib/model";
import { Verification, Skeleton } from "../../components/Extras";
import { Portfolio } from "../../components/Portfolio";
import { Profile, profileFields } from "../../lib/account";
import { SignInPanel, ProfileFields, useExpiry } from "../../components/Auth";
import { ArrowUpRight } from "lucide-react";
export default function Account() {
  const [profile, setProfile] = useState<Profile | null>(),
    [expiry, setExpiry] = useState<number>(),
    [expired, expire] = useState(false);
  const [error, fail] = useState(""),
    [notice, notify] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, ask] = useState(false);
  useExpiry(expiry);
  useEffect(() => {
    const controller = new AbortController();
    const end = () => {
      controller.abort();
      setExpiry(undefined);
      setProfile(null);
      expire(true);
      fail("");
      notify("");
      ask(false);
    };
    window.addEventListener("session-expired", end);
    async function load() {
      const session = await api<{ id: string; expiresAt: number } | null>(
        "session",
        undefined,
        controller.signal,
      );
      if (!session) {
        setProfile(null);
        return;
      }
      setExpiry(session.expiresAt);
      const p = await api<Profile>(
        "users/" + session.id,
        undefined,
        controller.signal,
      );
      if (!controller.signal.aborted) setProfile(p);
    }
    load().catch((e) => {
      if (!controller.signal.aborted) fail(e.message);
    });
    return () => {
      controller.abort();
      window.removeEventListener("session-expired", end);
    };
  }, []);
  async function update(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!profile || busy) return;
    setBusy(true);
    fail("");
    notify("");
    try {
      const fields = profileFields(new FormData(e.currentTarget));
      const updated = await api<Pick<Profile, "bio" | "displayName">>(
        "users/me",
        fields,
        undefined,
        "PATCH",
      );
      setProfile((p) => p && { ...p, ...updated });
      notify("Profile saved.");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function leave(remove: boolean) {
    if (busy) return;
    setBusy(true);
    fail("");
    notify("");
    try {
      if (remove) await api("users/me", undefined, undefined, "DELETE");
      else await api("logout", {});
      window.location.replace("/");
    } catch (e) {
      fail((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <main className={profile === null ? "container" : "container settings"}>
      {profile !== null && (
        <>
          <h1>Account settings</h1>
          <p className="text-secondary mb-4">
            Check your email verification status and what other members see.
          </p>
        </>
      )}
      {profile === undefined ? (
        !error ? (
          <Skeleton title="Loading account…" />
        ) : (
          <button
            className="btn btn-outline-primary"
            onClick={() => location.reload()}
          >
            Retry
          </button>
        )
      ) : profile === null ? (
        <SignInPanel expired={expired} />
      ) : (
        <>
          <Verification />
          <section className="card p-3 p-md-4 gap-4">
            <div className="d-flex gap-3 align-items-center flex-wrap">
              <span className="avatar">{initials(profile.displayName)}</span>
              <h2>{profile.displayName}</h2>
              <a
                className="link-primary ms-auto"
                href={"/members/" + profile.id}
              >
                Public profile <ArrowUpRight size={16} />
              </a>
            </div>
            <form onSubmit={update}>
              <fieldset disabled={busy || confirm} className="d-grid gap-3">
                <ProfileFields
                  key={profile.displayName + profile.bio}
                  profile={profile}
                />
                <button className="btn btn-primary">Save changes</button>
              </fieldset>
            </form>
            {notice && (
              <p role="status" className="alert alert-success mb-0">
                {notice}
              </p>
            )}
          </section>
          <Portfolio id={profile.id} edit />
          <section className="card p-3 p-md-4 mt-4">
            {confirm ? (
              <>
                <h2>Deactivate account?</h2>
                <p className="mt-2">
                  You’ll be signed out. Your profile will disappear and you
                  won’t be able to sign in again.
                </p>
                <div className="d-flex flex-wrap gap-2">
                  <button
                    autoFocus
                    disabled={busy}
                    className="btn btn-light"
                    onClick={() => ask(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="btn btn-danger"
                    disabled={busy}
                    onClick={() => leave(true)}
                  >
                    Confirm deactivation
                  </button>
                </div>
              </>
            ) : (
              <div className="d-flex justify-content-between flex-wrap gap-2">
                <button
                  disabled={busy}
                  className="btn btn-outline-primary"
                  onClick={() => leave(false)}
                >
                  Sign out
                </button>
                <button
                  className="btn text-danger"
                  disabled={busy}
                  onClick={() => {
                    ask(true);
                    notify("");
                    fail("");
                  }}
                >
                  Deactivate account
                </button>
              </div>
            )}
          </section>
        </>
      )}
      {error && (
        <p role="alert" className="alert alert-danger mt-3">
          {error}
        </p>
      )}
    </main>
  );
}
