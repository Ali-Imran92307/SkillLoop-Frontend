import { useState, useEffect, FormEvent } from "react";
import {
  MapPinned,
  SlidersHorizontal,
  Plus,
  Search,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { api, Data } from "../lib/model";
import {
  Listing,
  Point,
  Pin,
  pageSize,
  query,
  visiblePins,
} from "../lib/listings";
import { Skeleton } from "./Extras";
import ListingDialog from "./ListingDialog";
import ListingMap from "./ListingMap";
import Location from "./Location";
import { Illustration } from "./Art";

export default function Listings({
  initialKeyword = "",
  data,
  signIn,
  changed,
}: {
  initialKeyword?: string;
  data: Data;
  signIn: () => void;
  changed: () => void;
}) {
  const [expanded, expand] = useState(false);
  const [favorites, favorite] = useState(false);
  const [mine, setMine] = useState(false),
    [map, setMap] = useState(false),
    [page, setPage] = useState(0);
  const [keyword, setKeyword] = useState(initialKeyword);
  const [filters, setFilters] = useState(() => {
      if (!initialKeyword) return "";
      const fields = new FormData();
      fields.set("keyword", initialKeyword);
      return query(fields);
    }),
    [point, choose] = useState<(Point & { label: string }) | null>(null);
  const [validation, warn] = useState(""),
    [notice, notify] = useState(""),
    [error, fail] = useState(""),
    [retry, refresh] = useState(0);
  const [rows, show] = useState<Listing[]>(),
    [pins, mark] = useState<Pin[]>(),
    [mapError, mapFail] = useState(false);
  const [dialog, open] = useState<Listing | "new" | null>(null);
  const params = new URLSearchParams(filters);
  params.set("limit", String(pageSize + 1));
  params.set("offset", String(page * pageSize));
  const search = "?" + params.toString();
  useEffect(() => {
    const c = new AbortController();
    show(undefined);
    fail("");
    api<Listing[]>(
      favorites ? "saved" : mine ? "listings/mine" : "listings" + search,
      undefined,
      c.signal,
    )
      .then((list) => {
        if (!c.signal.aborted) show(list);
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(e.message);
      });
    return () => c.abort();
  }, [search, mine, retry, favorites]);
  useEffect(() => {
    mark(undefined);
    mapFail(false);
    if (!map || mine || !rows?.length) return;
    const c = new AbortController();
    api<Pin[]>("listings/pins" + search, undefined, c.signal)
      .then((p) => {
        if (!c.signal.aborted) mark(visiblePins(rows.slice(0, pageSize), p));
      })
      .catch(() => {
        if (!c.signal.aborted) mapFail(true);
      });
    return () => c.abort();
  }, [search, rows, map, mine]);
  function apply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      setFilters(query(new FormData(e.currentTarget), point ?? undefined));
      setPage(0);
      warn("");
      notify("");
      refresh((n) => n + 1);
    } catch (e) {
      warn((e as Error).message);
    }
  }
  function reset() {
    setPage(0);
    setKeyword("");
    setFilters("");
    choose(null);
    warn("");
    notify("");
  }
  function switchView(own: boolean) {
    reset();
    setMine(own);
    favorite(false);
    setMap(false);
  }
  function saved(msg: string) {
    open(null);
    switchView(true);
    notify(msg);
    refresh((n) => n + 1);
    changed();
  }
  const items = mine || favorites ? rows : rows?.slice(0, pageSize);
  return (
    <>
      <div className="listing-heading">
        <h1>Skill listings</h1>
        <p className="mb-0 text-secondary">
          {data.demo
            ? "Browse public listings. Sign in to manage your own."
            : "Find a skill to learn or share what you know."}
        </p>
        <button
          className="btn btn-primary"
          onClick={() => (data.demo ? signIn() : open("new"))}
        >
          <Plus size={18} /> New listing
        </button>
      </div>
      <div className="listing-tabs d-flex flex-wrap gap-2 mb-3">
        <button
          className={"btn " + (!mine && !favorites ? "btn-dark" : "btn-light")}
          aria-pressed={!mine && !favorites}
          onClick={() => switchView(false)}
        >
          Browse
        </button>
        {!data.demo && (
          <button
            className={"btn " + (mine ? "btn-dark" : "btn-light")}
            aria-pressed={mine}
            onClick={() => switchView(true)}
          >
            My listings
          </button>
        )}
        {!data.demo && (
          <button
            aria-pressed={favorites}
            className={"btn " + (favorites ? "btn-dark" : "btn-light")}
            onClick={() => {
              switchView(false);
              favorite(true);
            }}
          >
            Saved
          </button>
        )}
        {!mine && !favorites && (
          <button
            className="btn btn-outline-primary ms-auto"
            aria-pressed={map}
            onClick={() => setMap(!map)}
          >
            <MapPinned size={17} /> {map ? "Hide map" : "Show map"}
          </button>
        )}
      </div>
      {!mine && !favorites && (
        <form
          className="card listing-search"
          onSubmit={apply}
          onReset={reset}
          role="search"
        >
          <div className="quick-search">
            <label>
              Search listings
              <input
                className="form-control"
                name="keyword"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                maxLength={120}
                aria-label="Keyword"
                placeholder="Skill, description or tag"
              />
            </label>
            <label>
              Listing type
              <select
                className="form-select"
                name="type"
                aria-label="Listing type"
              >
                <option value="">All types</option>
                <option value="offer">Offers</option>
                <option value="want">Wants</option>
              </select>
            </label>
            <label>
              Sort by
              <select
                className="form-select"
                aria-label="Sort listings"
                name="sort"
              >
                <option value="recent">Newest first</option>
                <option value="nearest">Nearest first</option>
              </select>
            </label>
          </div>
          <div className="search-actions">
            <button
              type="button"
              className="btn btn-outline-primary"
              aria-expanded={expanded}
              aria-controls="extra-filters"
              onClick={() => expand(!expanded)}
            >
              <SlidersHorizontal size={16} /> Filters
            </button>
            <button type="reset" className="btn link-primary">
              Reset
            </button>
            <button className="btn btn-primary">
              <Search size={17} /> Search
            </button>
          </div>
          <div id="extra-filters" className={expanded ? "expanded" : ""}>
            <label>
              Category
              <input
                className="form-control"
                name="category"
                aria-label="Category"
                maxLength={64}
                placeholder="e.g. Design"
              />
            </label>
            <label>
              Tags
              <input
                className="form-control"
                name="tags"
                aria-label="Tags"
                placeholder="Comma separated"
              />
            </label>
            <label>
              Radius in km
              <input
                className="form-control"
                aria-label="Radius in km"
                type="number"
                name="radiusKm"
                min="0.01"
                step="0.01"
                max="20016"
                placeholder="Distance"
              />
            </label>
            <Location member={!data.demo} value={point} choose={choose} />
          </div>
          {validation && (
            <small role="alert" className="text-danger mt-2">
              {validation}
            </small>
          )}
        </form>
      )}
      {notice && (
        <p role="status" className="alert alert-success">
          {notice}
        </p>
      )}
      {error ? (
        <p role="alert">
          {error}{" "}
          <button
            className="btn btn-outline-primary"
            onClick={() => refresh((n) => n + 1)}
          >
            Retry
          </button>
        </p>
      ) : !items ? (
        <Skeleton title="Loading listings…" />
      ) : !items.length ? (
        <p role="status" className="card p-4">
          {favorites
            ? "No saved listings yet. Open a listing and select Save listing."
            : mine
              ? "You have no listings yet. Choose New listing to share a skill."
              : "No listings found. Try changing the filters."}
        </p>
      ) : (
        <>
          {map &&
            (mapError ? (
              <p role="alert">
                Map unavailable. Listings are still available below.
              </p>
            ) : pins ? (
              <ListingMap
                pins={pins}
                open={(id) => open(items.find((x) => x.id === id)!)}
              />
            ) : (
              <p role="status">Loading map…</p>
            ))}
          <div className="row g-4">
            {items.map((item) => (
              <article key={item.id} className="col-md-6 col-lg-4">
                <div className="card listing-card h-100 overflow-hidden">
                  <Illustration title={item.title} />
                  <div className="card-body d-flex flex-column gap-2">
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span className="tag text-capitalize">{item.type}</span>
                      <small>{item.category}</small>
                      {item.status === "draft" && <b>Draft</b>}
                      <span className="score">
                        <ShieldCheck size={16} />
                        Trust {item.trust}/100
                      </span>
                    </div>
                    <h3>{item.title}</h3>
                    <p className="text-secondary mb-1">
                      {item.description.length > 110
                        ? item.description.slice(0, 110) + "…"
                        : item.description}
                    </p>
                    <small>{item.tags.map((t) => "#" + t).join(" ")}</small>
                    <div className="d-flex align-items-center justify-content-between mt-auto border-top pt-1">
                      <small>
                        {item.distanceKm != null
                          ? "≈ " + item.distanceKm + " km"
                          : item.lat != null
                            ? "Meetup available"
                            : "No location"}
                      </small>
                      <button
                        className="btn link-primary px-0"
                        onClick={() => open(item)}
                      >
                        View details <ArrowRight size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      {!mine && !favorites && (
        <div className="d-flex gap-3 align-items-center justify-content-center mt-4">
          <button
            className="btn btn-outline-primary"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          Page {page + 1}
          <button
            className="btn btn-outline-primary"
            disabled={!rows || rows.length <= pageSize}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
      {dialog && (
        <ListingDialog
          item={dialog === "new" ? undefined : dialog}
          owner={
            !data.demo && (dialog === "new" || dialog.owner === data.me.id)
          }
          close={() => open(null)}
          saved={saved}
          onFavorite={() => {
            if (favorites) refresh((n) => n + 1);
          }}
        />
      )}
    </>
  );
}
