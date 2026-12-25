import TrustSpace from "./TrustSpace";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Handshake,
  Users,
  ArrowRight,
  ArrowDown,
} from "lucide-react";
import { api, Data, Trust, label, pathText, initials } from "../lib/model";
import { members, profiles, sampleTrust } from "../lib/data";

export function Stats({ trust: t, open }: { trust: Trust; open?: () => void }) {
  return (
    <section className="stats card">
      <div className="metric d-flex align-items-center gap-3">
        <div className="ring">
          <svg viewBox="0 0 110 110" aria-hidden>
            <circle cx="55" cy="55" r="49" stroke="var(--line)" />
            <circle
              cx="55"
              cy="55"
              r="49"
              stroke="var(--brand)"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray={t.score + " 100"}
              transform="rotate(-90 55 55)"
            />
          </svg>
          <b>{t.score}</b>
          <small>/ 100</small>
        </div>
        <div>
          <h2 className="mb-0">{open ? "Your trust score" : "Trust score"}</h2>
          {open ? (
            <button className="link-primary p-0 btn btn-sm" onClick={open}>
              Explore network <ArrowUpRight size={16} />
            </button>
          ) : (
            <small>Network reputation</small>
          )}
        </div>
      </div>
      <div className="metric">
        <Handshake />
        <strong>{t.completedTrades}</strong>
        <span>
          {t.completedTrades === 1 ? "Completed trade" : "Completed trades"}
        </span>
      </div>
      <div className="metric">
        <Users />
        <strong>{t.directVouchers.length}</strong>
        <span>
          {t.directVouchers.length === 1 ? "Direct voucher" : "Direct vouchers"}
        </span>
      </div>
    </section>
  );
}
export function Network({
  data,
  id,
  choose,
}: {
  data: Data;
  id: string;
  choose: (id: string) => void;
}) {
  const [names, setNames] = useState(data.names),
    [result, setResult] = useState<{ id: string; t: Trust } | null>(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  const own = id === data.me.id;
  useEffect(() => {
    if (own || data.demo) return;
    const c = new AbortController();
    api<Trust>("trust/" + id, undefined, c.signal)
      .then(async (t) => {
        const extra = await profiles(members(t), c.signal);
        if (!c.signal.aborted) {
          setNames((n) => ({ ...n, ...extra }));
          setResult({ id, t });
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message);
      });
    return () => c.abort();
  }, [id, own, data, retry]);
  const t = own
    ? data.trust
    : data.demo
      ? sampleTrust(id)
      : result?.id === id
        ? result.t
        : null;
  const change = (value: string) => {
    setError("");
    choose(value);
  };
  const person = (key: string) =>
    key === data.me.id ? "You" : label(names, key);
  return (
    <>
      <div className="d-flex justify-content-between flex-wrap gap-3 mb-4">
        <div>
          <h1>Trust network</h1>
          <p className="text-secondary mb-0">
            See who has vouched for a member and how you’re connected.
          </p>
        </div>
        <label className="member-picker">
          Member
          <select
            aria-label="Member"
            className="form-select"
            value={id}
            onChange={(e) => change(e.target.value)}
          >
            {[
              ...new Set([
                data.me.id,
                ...data.matches.map((m) => m.partner),
                ...Object.keys(names),
                id,
                ...(t ? members(t) : []),
              ]),
            ].map((key) => (
              <option key={key} value={key}>
                {person(key)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!t ? (
        error ? (
          <div role="alert">
            {error}{" "}
            <button
              className="btn btn-outline-primary"
              onClick={() => {
                setError("");
                setRetry(retry + 1);
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <p role="status">Loading trust network…</p>
        )
      ) : (
        <>
          <Stats trust={t} />
          {!data.demo && <TrustSpace me={data.me.id} choose={change} />}
          <div className="row g-3 g-lg-4 mt-0">
            <div className="col-lg-8">
              <section className="card p-3 p-md-4 trust-panel">
                <h2>{own ? "Incoming vouches" : "Trust path"}</h2>
                <div className="graph" aria-hidden>
                  {own
                    ? t.directVouchers.length > 0 && (
                        <>
                          <div className="d-flex justify-content-around flex-wrap">
                            {t.directVouchers.map((v) => (
                              <span key={v.giver}>
                                <b>{initials(person(v.giver))}</b>
                                <ArrowDown />
                              </span>
                            ))}
                          </div>
                          <strong>You</strong>
                        </>
                      )
                    : t.path?.map((key, i) => (
                        <span key={key}>
                          {i > 0 && <ArrowRight />}
                          <b>{person(key)}</b>
                        </span>
                      ))}
                </div>
                <p className="fw-semibold mt-3">
                  {pathText(t.path, names, data.me.id)}
                </p>
                {own && t.directVouchers.length > 0 && (
                  <p>
                    {t.directVouchers.map((v) => person(v.giver)).join(", ")} →
                    You
                  </p>
                )}
                <p className="text-secondary">{t.explanation.path}</p>
                <h2 className="border-top pt-3 mt-2 mb-2 fs-5">
                  How the score works
                </h2>
                <p>{t.explanation.score}</p>
                <small>
                  {t.explanation.freshness}{" "}
                  {t.computedAt && new Date(t.computedAt).toLocaleString()}
                </small>
              </section>
            </div>
            <div className="col-lg-4">
              <section className="card p-3 p-md-4 trust-panel">
                <h2>Direct vouchers</h2>
                {!t.directVouchers.length && (
                  <p role="status" className="mt-3 mb-0">
                    No one has vouched yet.
                  </p>
                )}
                {t.directVouchers.map((v) => (
                  <button
                    key={v.giver}
                    className="btn voucher"
                    onClick={() => change(v.giver)}
                  >
                    <span className="avatar">{initials(person(v.giver))}</span>
                    <span>{person(v.giver)}</span>{" "}
                    <small>Weight {v.weight}</small>
                    <ArrowRight size={16} />
                  </button>
                ))}
              </section>
            </div>
          </div>
        </>
      )}
    </>
  );
}
