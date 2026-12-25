"use client";
import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  Network as Graph,
  Compass,
  Layers,
  ArrowRight,
  ArrowLeftRight,
  ShieldCheck,
  MapPin,
  Map as MapIcon,
  Menu,
  X,
  ArrowUpRight,
  Search,
} from "lucide-react";
import {
  api,
  Data,
  distance,
  initials,
  label,
  Match,
  ranked,
} from "../lib/model";
import { load } from "../lib/data";
import { Network, Stats } from "../components/Trust";
import { TradeLink } from "../components/TradeLink";
import { Hub, Suggestions } from "../components/Hub";
import { Portrait } from "../components/Portfolio";
import { Skeleton, Theme } from "../components/Extras";
import SkillMap from "../components/SkillMap";
import Listings from "../components/Listings";
import { useExpiry } from "../components/Auth";
import { Dialog } from "../components/Dialog";
import { Illustration, Waves } from "../components/Art";

export default function Page() {
  const [expired, setExpired] = useState(false);
  const [destination, navigate] = useState(0);
  const [data, setData] = useState<Data>(),
    [error, setError] = useState(""),
    [version, setVersion] = useState(0);
  function reload() {
    setData(undefined);
    setError("");
    setVersion((v) => v + 1);
  }
  useExpiry(data?.expiresAt);
  useEffect(() => {
    const c = new AbortController();
    load(c.signal)
      .then((d) => {
        if (!c.signal.aborted) setData(d);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message);
      });
    const expire = () => {
      c.abort();
      setExpired(true);
      reload();
    };
    window.addEventListener("session-expired", expire);
    return () => {
      c.abort();
      window.removeEventListener("session-expired", expire);
    };
  }, [version]);
  async function logout() {
    try {
      await api("logout", {});
      reload();
    } catch {
      setError("Sign out failed. Please try again.");
      setData(undefined);
    }
  }
  return data ? (
    <Workspace
      expired={expired && data.demo}
      initial={destination}
      navigate={navigate}
      data={data}
      reload={() => {
        setExpired(false);
        reload();
      }}
      logout={logout}
    />
  ) : (
    <main className="container text-center py-5">
      {error ? (
        <div role="alert">
          {error}{" "}
          <button className="btn btn-primary" onClick={reload}>
            Retry
          </button>{" "}
          <button className="btn" onClick={logout}>
            Sign out
          </button>
        </div>
      ) : (
        <Skeleton title="Loading SkillLoop…" />
      )}
    </main>
  );
}
const tabs = ["Dashboard", "Matches", "Trust network", "Listings", "Map"];
function Workspace({
  expired,
  initial,
  navigate,
  data,
  reload,
  logout,
}: {
  expired: boolean;
  initial: number;
  navigate: (index: number) => void;
  data: Data;
  reload: () => void;
  logout: () => void;
}) {
  useEffect(() => navigate(0), [navigate]);
  const { me, names, demo } = data;
  const [tab, setTab] = useState(initial),
    [member, setMember] = useState(me.id),
    [menu, setMenu] = useState(false);
  const [modal, setModal] = useState<Match | "login" | null>(
      expired ? "login" : null,
    ),
    [notice, setNotice] = useState("");
  const [query, search] = useState(""),
    [filter, select] = useState("All"),
    [sort, order] = useState("Recommended");
  const [dirty, markDirty] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLElement>(null);
  function go(index: number, id = me.id) {
    if (dirty && index !== 3) {
      navigate(index);
      reload();
      return;
    }
    setTab(index);
    setMember(id);
    setMenu(false);
    setNotice("");
    search("");
    select("All");
    order("Recommended");
    window.scrollTo(0, 0);
    content.current?.focus({ preventScroll: true });
  }
  const list = ranked(data.matches, query, filter, sort, names).slice(
    0,
    tab ? undefined : 3,
  );
  return (
    <>
      <header className="border-bottom">
        <nav
          className="container navbar navbar-expand-xl"
          aria-label="Main"
          onKeyDown={(event) => {
            if (menu && event.key === "Escape") {
              setMenu(false);
              menuButton.current?.focus();
            }
          }}
        >
          <button className="brand" onClick={() => go(0)}>
            <img width={38} height={38} alt="" src="/icon.svg" />
            SkillLoop
          </button>
          <Theme />
          <button
            ref={menuButton}
            className="navbar-toggler"
            aria-label="Toggle navigation"
            aria-expanded={menu}
            aria-controls="workspace-nav"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
          <div
            id="workspace-nav"
            className={"navbar-collapse collapse " + (menu ? "show" : "")}
          >
            <div className="navbar-nav mx-auto">
              {[LayoutDashboard, Layers, Graph, Compass, MapIcon].map(
                (Icon, i) => (
                  <button
                    key={i}
                    aria-current={tab === i ? "page" : undefined}
                    onClick={() => go(i)}
                  >
                    <Icon size={18} />
                    {tabs[i]}
                  </button>
                ),
              )}
            </div>
            <div className="d-flex align-items-center gap-3">
              {demo ? (
                <small className="demo-label">Demo</small>
              ) : (
                <TradeLink />
              )}
              <button
                className="btn btn-sm btn-outline-primary"
                onClick={() => (demo ? setModal("login") : logout())}
              >
                {demo ? "Sign in" : "Sign out"}
              </button>
              {demo ? (
                <span className="avatar">{initials(me.displayName)}</span>
              ) : (
                <a
                  aria-label="Account settings"
                  title="Account settings"
                  className="avatar text-decoration-none"
                  href="/account"
                >
                  <Portrait id={me.id} fallback={initials(me.displayName)} />
                </a>
              )}
            </div>
          </div>
        </nav>
      </header>
      <main
        className={
          demo ? "container workspace" : "container workspace personal"
        }
        ref={content}
        tabIndex={-1}
      >
        {!tab && (
          <>
            <section className="greeting">
              <Waves />
              <h1>Welcome back, {me.displayName.split(" ")[0]}</h1>
              <p>
                {demo
                  ? "Sample matches from the community. Sign in for your own."
                  : "Find someone who needs a skill you can share."}
              </p>
              <div className="hero-actions">
                <form
                  role="search"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const value = new FormData(event.currentTarget).get(
                      "skill",
                    );
                    go(1);
                    search(String(value ?? ""));
                  }}
                >
                  <Search size={20} aria-hidden />
                  <input
                    name="skill"
                    aria-label="Search your matches by skill or member"
                    type="search"
                    placeholder="Search skills or members"
                  />
                  <button
                    className="btn btn-primary"
                    type="submit"
                    aria-label="Search matches"
                  >
                    <span>Search</span>
                    <ArrowRight size={19} />
                  </button>
                </form>
                <button className="btn discover" onClick={() => go(3)}>
                  Explore skills <ArrowUpRight size={18} />
                </button>
              </div>
            </section>
            <Stats trust={data.trust} open={() => go(2)} />
            {!demo && <Hub me={me.id} matches={() => go(1)} />}
          </>
        )}
        {tab === 4 ? (
          <SkillMap data={data} changed={() => markDirty(true)} />
        ) : tab === 3 ? (
          <Listings
            data={data}
            signIn={() => setModal("login")}
            changed={() => markDirty(true)}
          />
        ) : tab === 2 ? (
          <Network data={data} id={member} choose={setMember} />
        ) : (
          <>
            {tab === 1 ? (
              <>
                <h1>Matches</h1>
                <p className="text-secondary">
                  Compare skills and check a member’s trust score before
                  proposing a trade.
                </p>
                {!demo && <Suggestions />}
                <div className="match-filters card mb-4">
                  <label>
                    Find a match
                    <input
                      type="search"
                      placeholder="Search skills or members"
                      aria-label="Search matches"
                      className="form-control"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  <label>
                    Show
                    <select
                      aria-label="Filter"
                      className="form-select"
                      value={filter}
                      onChange={(e) => select(e.target.value)}
                    >
                      {["All", "Reciprocal", "Proposal available"].map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Sort by
                    <select
                      aria-label="Sort"
                      className="form-select"
                      value={sort}
                      onChange={(e) => order(e.target.value)}
                    >
                      {["Recommended", "Trust", "Nearest"].map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            ) : (
              <div className="section-title d-flex align-items-center justify-content-between">
                <h2>Top matches</h2>
                <button className="btn link-primary" onClick={() => go(1)}>
                  View all <ArrowRight size={17} />
                </button>
              </div>
            )}
            {notice && (
              <p role="status" className="alert alert-success">
                {notice}
              </p>
            )}
            {!list.length && (
              <p className="card p-4" role="status">
                {data.matches.length
                  ? "No matches found. Try another skill or set the filter to All."
                  : "No matches yet. Publish an offer and a request to find more people."}
              </p>
            )}
            <div className="row g-3 g-xl-4">
              {list.map((m) => {
                const name = label(names, m.partner);
                return (
                  <article key={m.partner} className="col-md-6 col-lg-4">
                    <div className="card overflow-hidden h-100 match-card">
                      <Illustration title={m.listingTitle} />
                      <div className="card-body d-flex flex-column">
                        <div className="match-meta">
                          <small>
                            <MapPin size={14} />{" "}
                            {m.distanceKm !== null ? "Approx. " : ""}
                            {distance(m.distanceKm)}
                          </small>
                          {m.reciprocal && (
                            <span>
                              <ArrowLeftRight size={13} /> Reciprocal
                            </span>
                          )}
                        </div>
                        <h3>{m.listingTitle}</h3>
                        <div className="exchange">
                          <ArrowLeftRight size={16} aria-hidden /> You offer{" "}
                          <b>{m.bestOfferTitle}</b>
                        </div>
                        <button
                          className="person"
                          onClick={() => go(2, m.partner)}
                        >
                          <span className="avatar">{initials(name)}</span>
                          {name}
                          <span className="score">
                            <ShieldCheck size={16} /> Trust {m.trust}/100
                          </span>
                        </button>
                        {!demo && (
                          <a
                            className="link-primary mb-2"
                            href={"/members/" + m.partner}
                          >
                            View profile
                          </a>
                        )}
                        {m.proposal ? (
                          <button
                            className="btn btn-primary mt-auto proposal"
                            onClick={() => setModal(m)}
                          >
                            Propose trade <ArrowRight size={16} />
                          </button>
                        ) : (
                          <small>
                            No matching request available for a proposal.
                          </small>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </main>
      {modal && (
        <Dialog
          partner={modal === "login" ? undefined : label(names, modal.partner)}
          expired={expired}
          match={modal === "login" ? undefined : modal}
          demo={demo}
          close={() => setModal(null)}
          done={() => {
            setModal(null);
            if (modal === "login") reload();
            else
              setNotice(
                demo
                  ? "Demo complete. No proposal was sent."
                  : "Proposal sent.",
              );
          }}
        />
      )}
    </>
  );
}
