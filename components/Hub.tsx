import { useState, useEffect } from "react";
import { Coins, Award, Sparkles, Shield, CalendarDays } from "lucide-react";
import { api } from "../lib/model";
import { Trade } from "../lib/trades";
import { Listing } from "../lib/listings";
import { Badges, ProfileInfo } from "./Portfolio";
import ListingDialog from "./ListingDialog";
type Wallet = {
  balance: number;
  ledger: (Trade & { paying: boolean })[];
  admin: boolean;
};
export function Hub({ me, matches }: { me: string; matches: () => void }) {
  const [home, set] = useState<Wallet>(),
    [profile, show] = useState<ProfileInfo>(),
    [view, select] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    Promise.all([
      api<Wallet>("community/home"),
      api<ProfileInfo>("community/profile/" + me),
    ])
      .then(([h, p]) => {
        set(h);
        show(p);
      })
      .catch((e) => fail(e.message));
  }, [me]);
  if (!profile || !home) return error ? <p role="alert">{error}</p> : null;
  const toggle = (id: string) => select(view === id ? "" : id);
  return (
    <div className="card mt-3 px-3">
      <div className="tools">
        <button
          onClick={() => toggle("wallet")}
          aria-expanded={view === "wallet"}
        >
          <Coins />
          {home.balance} {home.balance === 1 ? "credit" : "credits"}
        </button>
        <button
          onClick={() => toggle("awards")}
          aria-expanded={view === "awards"}
        >
          <Award />
          Achievements ·{" "}
          {profile.badges.filter((b) => b.count >= b.target).length}/
          {profile.badges.length}
        </button>
        <button onClick={matches}>
          <Sparkles />
          AI matches
        </button>
        <a href="/trades?calendar=1">
          <CalendarDays />
          Calendar
        </a>
        {home.admin && (
          <button
            onClick={() => toggle("admin")}
            aria-expanded={view === "admin"}
          >
            <Shield />
            Admin
          </button>
        )}
      </div>
      {view === "wallet" && (
        <div className="border-top py-3">
          <h3>Skill credits</h3>
          <p>
            Start with one credit. Book a published offer to reserve it. When
            the learner confirms completion, the teacher earns that credit.
            Declined, cancelled and withdrawn bookings release it.
          </p>
          {!home.ledger.length && (
            <small>
              No credit bookings yet. Open an offer under Listings to get
              started.
            </small>
          )}
          {home.ledger.map((t) => (
            <div
              className="d-flex justify-content-between py-2 border-top"
              key={t.id}
            >
              <a href="/trades">{t.offer_title}</a>
              <span>
                {t.status} ·{" "}
                {t.status === "completed"
                  ? t.paying
                    ? "−1"
                    : "+1"
                  : ["pending", "accepted"].includes(t.status)
                    ? t.paying
                      ? "1 reserved"
                      : "1 expected"
                    : "0"}
              </span>
            </div>
          ))}
        </div>
      )}
      {view === "awards" && (
        <div className="pb-3">
          <Badges p={profile} />
        </div>
      )}
      {view === "admin" && home.admin && <Admin />}
    </div>
  );
}
type Details = {
  members: { id: string; name: string; admin: boolean; suspended: boolean }[];
  reports: {
    id: string;
    reason: string;
    subject: string;
    name: string;
    resolved: boolean;
  }[];
  listings: { id: string; title: string; name: string }[];
  completed: number;
  trades: number;
};
function Admin() {
  const [data, set] = useState<Details>(),
    [error, fail] = useState(""),
    [version, update] = useState(0),
    [tab, select] = useState("Members");
  useEffect(() => {
    api<Details>("community/admin")
      .then(set)
      .catch((e) => fail(e.message));
  }, [version]);
  function action(id: string, label: string, name: string) {
    return (
      <button
        className="btn btn-sm btn-outline-secondary text-capitalize"
        onClick={async () => {
          if (!confirm(label + " · " + name + "?")) return;
          try {
            await api("community/admin/" + id, { action: label });
            fail("");
            update((x) => x + 1);
          } catch (e) {
            fail((e as Error).message);
          }
        }}
      >
        {label}
      </button>
    );
  }
  return (
    <section className="border-top py-3">
      <h2>Admin dashboard</h2>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <p>
            {data.members.length} members · {data.listings.length} published
            listings · {data.completed} of {data.trades} trades completed ·{" "}
            {data.reports.filter((r) => !r.resolved).length} open reports
          </p>
          <div className="d-flex gap-1 flex-wrap">
            {["Members", "Listings", "Reports"].map((x) => (
              <button
                key={x}
                className={
                  "btn btn-sm " + (tab === x ? "btn-primary" : "btn-light")
                }
                onClick={() => select(x)}
              >
                {x}
              </button>
            ))}
          </div>
          <div className="moderation">
            {tab === "Members" ? (
              data.members.map((m) => (
                <div key={m.id}>
                  <span>{m.name}</span>
                  {m.admin
                    ? "Admin"
                    : action(m.id, m.suspended ? "restore" : "suspend", m.name)}
                </div>
              ))
            ) : tab === "Listings" ? (
              data.listings.map((l) => (
                <div key={l.id}>
                  <span>
                    {l.title} · {l.name}
                  </span>
                  {action(l.id, "unpublish", l.title)}
                </div>
              ))
            ) : data.reports.length ? (
              data.reports.map((r) => (
                <div key={r.id}>
                  <span>
                    <a href={"/members/" + r.subject}>{r.name}</a> · {r.reason}
                  </span>
                  {r.resolved ? "Resolved" : action(r.id, "resolve", r.name)}
                </div>
              ))
            ) : (
              <p>No reports yet.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
type Suggestion = {
  id: string;
  goal: string;
  reason: string;
  name: string;
  title: string;
};
export function Suggestions() {
  const [list, set] = useState<Suggestion[]>(),
    [item, open] = useState<Listing>(),
    [error, fail] = useState("");
  useEffect(() => {
    api<Suggestion[]>("community/suggestions")
      .then(set)
      .catch((e) => fail(e.message));
  }, []);
  return (
    <details open className="inset my-3">
      <summary>
        <Sparkles size={18} /> AI matches
      </summary>
      <p className="mt-2">
        Based on your requests and <a href="/account">learning interests</a>.
        The local model compares related topics and shared terms.
      </p>
      {error && <p role="alert">{error}</p>}
      {list && !list.length && (
        <small>
          Add an interest or publish a request to find related offers.
        </small>
      )}
      <div className="suggestions">
        {list?.map((x) => (
          <button
            key={x.id}
            className="card p-3 text-start"
            onClick={() =>
              api<Listing>("listings/" + x.id)
                .then(open)
                .catch((e) => fail(e.message))
            }
          >
            <small>
              {x.name} · {x.reason}
            </small>
            <b>{x.title}</b>
            <small>Matches “{x.goal}”</small>
          </button>
        ))}
      </div>
      {item && (
        <ListingDialog
          item={item}
          owner={false}
          saved={() => {}}
          close={() => open(undefined)}
        />
      )}
    </details>
  );
}
