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
import { Waves } from "./Art";
export function Stats({ trust: t, open }: { trust: Trust; open?: () => void }) {
  return (
    <section className="stats d-flex align-items-center position-relative overflow-hidden text-white">
      <Waves />
      <div className="metric d-flex align-items-center gap-4">
        <div className="ring">
          <svg viewBox="0 0 110 110" aria-hidden>
            <circle cx="55" cy="55" r="49" stroke="#ffffff30" />
            <circle
              cx="55"
              cy="55"
              r="49"
              stroke="#c2f899"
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
          <h2 className="fs-5 mb-2">
            {open ? "Your trust score" : "Trust score"}
          </h2>
          {open ? (
            <button className="link-light p-0 btn btn-sm" onClick={open}>
              Explore network <ArrowUpRight size={16} />
            </button>
          ) : (
            <small>Out of 100</small>
          )}
        </div>
      </div>
      <div className="metric">
        <Handshake />
        <strong>{t.completedTrades}</strong>Completed trades
      </div>
      <div className="metric">
        <Users />
        <strong>{t.directVouchers.length}</strong>Direct vouchers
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
        <h1>Trust network</h1>
        <select
          aria-label="Member"
          className="form-select w-auto"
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
          <div className="row g-4 mt-2">
            <div className="col-lg-8">
              <section className="card p-4">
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
                <p>{pathText(t.path, names, data.me.id)}</p>
                {own && t.directVouchers.length > 0 && (
                  <p>
                    {t.directVouchers.map((v) => person(v.giver)).join(", ")} →
                    You
                  </p>
                )}
                <p className="text-secondary">{t.explanation.path}</p>
                <h2 className="mt-3">How the score works</h2>
                <p>{t.explanation.score}</p>
                <small>
                  {t.explanation.freshness}{" "}
                  {t.computedAt && new Date(t.computedAt).toLocaleString()}
                </small>
              </section>
            </div>
            <div className="col-lg-4">
              <section className="card p-4">
                <h2>Direct vouchers</h2>
                {!t.directVouchers.length && <p>No one has vouched yet.</p>}
                {t.directVouchers.map((v) => (
                  <button
                    key={v.giver}
                    className="btn d-flex justify-content-between border-bottom py-3"
                    onClick={() => change(v.giver)}
                  >
                    {person(v.giver)} <small>Weight {v.weight}</small>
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
