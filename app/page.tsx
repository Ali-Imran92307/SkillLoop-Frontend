"use client";
import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Network as Graph,
  Compass,
  Layers,
  ArrowRight,
  ArrowLeftRight,
  ShieldCheck,
  MapPin,
  Menu,
  X,
  Sparkles,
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
import { Dialog } from "../components/Dialog";
import { Illustration } from "../components/Art";

export default function Page() {
  const [destination, navigate] = useState(0);
  const [data, setData] = useState<Data>(),
    [error, setError] = useState(""),
    [version, setVersion] = useState(0);
  function reload() {
    setData(undefined);
    setError("");
    setVersion((v) => v + 1);
  }
  useEffect(() => {
    const c = new AbortController();
    load(c.signal)
      .then((d) => {
        if (!c.signal.aborted) setData(d);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message);
      });
    window.addEventListener("session-expired", reload);
    return () => {
      c.abort();
      window.removeEventListener("session-expired", reload);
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
      initial={destination}
      navigate={navigate}
      data={data}
      reload={reload}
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
        <p role="status">Loading SkillLoop…</p>
      )}
    </main>
  );
}
import Listings from "../components/Listings";
const tabs = ["Dashboard", "Matches", "Trust network", "Listings"];
function Workspace({
  initial,
  navigate,
  data,
  reload,
  logout,
}: {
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
  const [modal, setModal] = useState<Match | "login" | null>(null),
    [notice, setNotice] = useState("");
  const [query, search] = useState(""),
    [filter, select] = useState("All"),
    [sort, order] = useState("Recommended");
  const [dirty, markDirty] = useState(false);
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
  }
  const list = ranked(data.matches, query, filter, sort, names).slice(
    0,
    tab ? undefined : 3,
  );
  return (
    <>
      <header className="bg-white border-bottom">
        <nav className="container navbar navbar-expand-lg">
          <button className="brand" onClick={() => go(0)}>
            <img width={38} height={38} alt="" src="/icon.svg" />
            SkillLoop
          </button>
          <button
            className="navbar-toggler"
            aria-label="Toggle navigation"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
          <div className={"navbar-collapse collapse " + (menu ? "show" : "")}>
            <div className="navbar-nav mx-auto">
              {[LayoutDashboard, Layers, Graph, Compass].map((Icon, i) => (
                <button
                  key={i}
                  aria-current={tab === i ? "page" : undefined}
                  onClick={() => go(i)}
                >
                  <Icon size={18} />
                  {tabs[i]}
                </button>
              ))}
            </div>
            <div className="d-flex align-items-center gap-3">
              {demo && <small>Demo</small>}
              <button
                className="btn btn-sm btn-outline-primary"
                onClick={() => (demo ? setModal("login") : logout())}
              >
                {demo ? "Sign in" : "Sign out"}
              </button>
              <span className="avatar">{initials(me.displayName)}</span>
            </div>
          </div>
        </nav>
      </header>
      <main className="container">
        {!tab && (
          <>
            <h1>
              Welcome back, {me.displayName.split(" ")[0]}{" "}
              <Sparkles color="#e7a01e" fill="#ffc85c" size={30} />
            </h1>
            <p className="subtitle">
              {demo
                ? "Explore a sample dashboard. Sign in to see your own matches."
                : "Here’s your skill exchange activity and your latest matches."}
            </p>
            <Stats trust={data.trust} open={() => go(2)} />
          </>
        )}
        {tab === 3 ? (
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
                <div className="d-flex gap-2 flex-wrap my-4">
                  <input
                    type="search"
                    placeholder="Search skills or members"
                    aria-label="Search matches"
                    className="form-control flex-fill w-auto"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                  <select
                    aria-label="Filter"
                    className="form-select w-auto"
                    value={filter}
                    onChange={(e) => select(e.target.value)}
                  >
                    {["All", "Reciprocal", "Proposal available"].map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Sort"
                    className="form-select w-auto"
                    value={sort}
                    onChange={(e) => order(e.target.value)}
                  >
                    {["Recommended", "Trust", "Nearest"].map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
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
              <p className="card p-4">
                {data.matches.length
                  ? "No matches found. Try another search or filter."
                  : "No matches yet. Publish an offer and a request to find more people."}
              </p>
            )}
            <div className="row g-4">
              {list.map((m) => {
                const name = label(names, m.partner);
                return (
                  <article key={m.partner} className="col-md-6 col-lg-4">
                    <div className="card overflow-hidden h-100">
                      <Illustration title={m.listingTitle} />
                      <div className="card-body d-flex flex-column">
                        <h3>{m.listingTitle}</h3>
                        <div className="exchange">
                          <ArrowLeftRight size={16} /> You offer{" "}
                          <b>{m.bestOfferTitle}</b>
                        </div>
                        <button
                          className="person"
                          onClick={() => go(2, m.partner)}
                        >
                          <span className="avatar">{initials(name)}</span>
                          {name}
                          <span className="score">
                            <ShieldCheck size={16} /> {m.trust}
                          </span>
                        </button>
                        <small className="mb-3">
                          <MapPin size={15} />{" "}
                          {m.distanceKm !== null ? "Approx. " : ""}
                          {distance(m.distanceKm)}
                        </small>
                        {m.proposal ? (
                          <button
                            className="btn btn-primary mt-auto"
                            onClick={() => setModal(m)}
                          >
                            Propose trade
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
