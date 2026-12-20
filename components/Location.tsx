import { useRef, useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import { Place, findPlaces, token } from "../lib/mapbox";
import Mapbox from "./Mapbox";
import { api } from "../lib/model";

export default function Location({
  value,
  choose,
  member,
  meetup = false,
}: {
  value?: Place | null;
  choose: (p: Place | null) => void;
  member: boolean;
  meetup?: boolean;
}) {
  const [error, message] = useState(""),
    [places, results] = useState<Place[]>([]),
    [busy, working] = useState(false);
  const [center, show] = useState<Place>();
  const address = useRef<HTMLInputElement>(null);
  async function locate(gps: boolean) {
    show(undefined);
    message("");
    results([]);
    working(true);
    try {
      if (gps) {
        const { coords } = await new Promise<GeolocationPosition>(
          (resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              timeout: 8000,
            }),
        );
        results([]);
        choose({
          lat: coords.latitude,
          lon: coords.longitude,
          label: "Current location",
        });
      } else {
        const term = address.current?.value.trim();
        if (!term) {
          message("Enter an area to look up.");
          return;
        }
        const list = token
          ? await findPlaces(term)
          : await api<Place[]>("listings/lookup", { address: term });
        results(list);
        if (!list.length) message("No places found. Try another area.");
      }
    } catch {
      message(
        gps
          ? "Location unavailable. You can continue without it."
          : "Address lookup unavailable. Try your current location or continue without one.",
      );
    } finally {
      working(false);
    }
  }
  return (
    <div className="d-flex gap-2 flex-wrap align-items-center">
      {value ? (
        <>
          <span>
            <MapPin size={16} /> {value.label}
          </span>
          <button
            type="button"
            className="btn btn-sm link-primary"
            onClick={() => {
              choose(null);
              message("");
            }}
          >
            Clear location
          </button>
        </>
      ) : (
        <>
          {member && (
            <>
              <input
                ref={address}
                aria-label="Area"
                className="form-control w-auto flex-grow-1"
                placeholder="City or area"
                maxLength={250}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (!busy) locate(false);
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-outline-primary"
                disabled={busy}
                onClick={() => locate(false)}
              >
                Find area
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-outline-primary"
            disabled={busy}
            onClick={() => locate(true)}
          >
            <LocateFixed size={17} /> Use my location
          </button>
        </>
      )}
      {center && !value && (
        <div className="w-100">
          <small>
            Tap the map to choose your meetup near {center.label}. The search
            result itself is not saved.
          </small>
          <Mapbox
            center={center}
            pick={(point) => {
              choose({ ...point, label: "Selected meetup" });
              show(undefined);
            }}
          />
        </div>
      )}
      {busy && <small role="status">Finding location…</small>}
      {error && <small role="alert">{error}</small>}
      {places.map((p) => (
        <button
          key={p.label + p.lat}
          className="btn btn-light w-100 text-start"
          type="button"
          onClick={() => {
            if (token && meetup) show(p);
            else choose(p);
            results([]);
          }}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
