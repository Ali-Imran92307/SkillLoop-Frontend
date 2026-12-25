"use client";
import { Portfolio, Portrait } from "../../../components/Portfolio";
import { use, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { api, initials } from "../../../lib/model";
import { Profile } from "../../../lib/account";
import { Illustration } from "../../../components/Art";
export default function Member({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [profile, show] = useState<Profile>(),
    [error, fail] = useState("");
  useEffect(() => {
    const c = new AbortController();
    if (!/^[a-f\d-]{36}$/i.test(id)) {
      fail("Member unavailable.");
      return;
    }
    api<Profile>("users/" + id, undefined, c.signal)
      .then((p) => {
        if (!c.signal.aborted) show(p);
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(e.message);
      });
    return () => c.abort();
  }, [id]);
  return (
    <main className="container" style={{ maxWidth: 970 }}>
      {error ? (
        <p role="alert" className="alert alert-light mt-4">
          {error}{" "}
          <button
            className="btn btn-outline-primary"
            onClick={() => location.reload()}
          >
            Retry
          </button>
        </p>
      ) : !profile ? (
        <p role="status">Loading profile…</p>
      ) : (
        <>
          <section className="card member-summary p-3 p-md-4 mb-4">
            <div className="d-flex align-items-center gap-3 flex-wrap">
              <span className="avatar fs-4" style={{ width: 68, height: 68 }}>
                <Portrait id={id} fallback={initials(profile.displayName)} />
              </span>
              <h1 className="mb-0">{profile.displayName}</h1>
              <span className="score fs-6">
                <ShieldCheck size={19} /> Trust {profile.trust}/100
              </span>
            </div>
            {profile.bio && (
              <p className="mt-4 mb-0" style={{ whiteSpace: "pre-wrap" }}>
                {profile.bio}
              </p>
            )}
            <div className="member-trades border-top pt-3 mt-3 d-flex gap-3 flex-wrap">
              <span>
                <b>{profile.totalTrades}</b> total trades
              </span>
              <span>
                <b>{profile.completedTrades}</b> completed trades
              </span>
            </div>
          </section>
          <Portfolio id={id} />
          <h2 className="mb-3">Published listings</h2>
          {!profile.listings.length && (
            <p role="status">No published listings yet.</p>
          )}
          <div className="row g-4">
            {profile.listings.map((item) => (
              <article className="col-md-6 col-lg-4" key={item.id}>
                <div className="card overflow-hidden h-100">
                  <Illustration title={item.title} />
                  <div className="card-body d-flex flex-column">
                    <small className="text-capitalize">
                      {item.type} · {item.category}
                    </small>
                    <h3 className="my-2">{item.title}</h3>
                    <small className="mb-2">
                      {item.tags.map((t) => "#" + t).join(" ")}
                    </small>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
