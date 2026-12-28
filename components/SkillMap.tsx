import { ChevronRight, MapPin } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, Data } from "../lib/model";
import type { Listing } from "../lib/listings";
import { Skeleton } from "./Extras";
import { useMapToken } from "../lib/mapbox";
import Mapbox from "./Mapbox";
import ListingDialog from "./ListingDialog";

function groupAreas(rows: Listing[]) {
  const groups = new Map<string, Listing[]>();
  for (const row of rows) {
    if (row.lat == null || row.lon == null) continue;
    const key = row.lat + "," + row.lon;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }
  return Array.from(groups, ([id, items], i) => ({
    id,
    items,
    title:
      "Area " +
      (i + 1) +
      " · " +
      items.length +
      (items.length === 1 ? " listing" : " listings"),
    position: { lat: items[0].lat!, lng: items[0].lon! },
  }));
}

export default function SkillMap({
  data,
  changed,
}: {
  data: Data;
  changed: () => void;
}) {
  const token = useMapToken();
  const [rows, setRows] = useState<Listing[]>();
  const [version, reload] = useState(0);
  const [error, setError] = useState("");
  const [selected, select] = useState("");
  const [item, open] = useState<Listing>();
  const [kind, filter] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const all = new Map<string, Listing>();
      for (let offset = 0; ; offset += 100) {
        const page = await api<Listing[]>(
          "listings?limit=100&offset=" + offset,
          undefined,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        for (const listing of page) all.set(listing.id, listing);
        if (page.length < 100) break;
      }
      setRows([...all.values()]);
    }
    setRows(undefined);
    setError("");
    load().catch((e) => {
      if (!controller.signal.aborted) setError(e.message);
    });
    return () => controller.abort();
  }, [version]);
  const areas = useMemo(
    () => groupAreas((rows ?? []).filter((r) => !kind || r.type === kind)),
    [rows, kind],
  );
  const total = areas.reduce((n, a) => n + a.items.length, 0);
  function focus(id: string) {
    select(id);
    const area = areas.find((a) => a.id === id);
    if (area?.items.length === 1) open(area.items[0]);
    else if (window.innerWidth < 992)
      document.getElementById("area-list")?.scrollIntoView({ block: "start" });
  }
  return (
    <>
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-3 mb-4">
        <div>
          <h1>Skill map</h1>
          <p className="text-secondary mb-0">
            Choose a pin or browse by area. Locations are approximate.
          </p>
        </div>
        <label>
          Listing type
          <select
            className="form-select"
            aria-label="Listing type"
            value={kind}
            onChange={(e) => {
              filter(e.target.value);
              select("");
            }}
          >
            <option value="">All listings</option>
            <option value="offer">Offers</option>
            <option value="want">Requests</option>
          </select>
        </label>
      </div>
      {error ? (
        <p role="alert">
          {error}{" "}
          <button
            className="btn btn-primary"
            onClick={() => reload(version + 1)}
          >
            Retry
          </button>
        </p>
      ) : !rows ? (
        <Skeleton title="Loading skill map…" />
      ) : !total ? (
        <p role="status">No listings with a location to show.</p>
      ) : (
        <div className="row g-3 map-layout">
          <div className="col-lg-8">
            {token ? (
              <Mapbox areas pins={areas} open={focus} />
            ) : (
              <p>Interactive map unavailable. Browse the listings by area.</p>
            )}
          </div>
          <div className="col-lg-4" id="area-list">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <strong aria-live="polite">
                {total} {total === 1 ? "listing" : "listings"} in {areas.length}{" "}
                {areas.length === 1 ? "area" : "areas"}
              </strong>
              {selected && (
                <button
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => select("")}
                >
                  All areas
                </button>
              )}
            </div>
            <div
              key={selected + kind}
              className="areas"
              role="region"
              aria-label="Listings by area"
              tabIndex={0}
            >
              {areas
                .filter((a) => !selected || a.id === selected)
                .map((a) => (
                  <section className="card p-3 mb-2" key={a.id}>
                    <h2 className="h6 mb-2">
                      <MapPin size={16} aria-hidden /> {a.title}
                    </h2>
                    {a.items.map((row) => (
                      <button
                        key={row.id}
                        className="text-start border-top py-2"
                        onClick={() => open(row)}
                      >
                        <small className="d-block text-secondary">
                          {row.type === "offer" ? "Offer" : "Request"} ·{" "}
                          {row.category}
                        </small>
                        <span className="fw-semibold">{row.title}</span>
                        <small>Trust {row.trust}/100</small>
                        <ChevronRight size={18} aria-hidden />
                      </button>
                    ))}
                  </section>
                ))}
            </div>
          </div>
        </div>
      )}
      {item && (
        <ListingDialog
          item={item}
          owner={!data.demo && item.owner === data.me.id}
          close={() => open(undefined)}
          saved={() => {
            open(undefined);
            select("");
            reload(version + 1);
            changed();
          }}
        />
      )}
    </>
  );
}
