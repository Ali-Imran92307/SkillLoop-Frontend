import { useEffect, useRef, useState } from "react";
import type { Map as MapInstance } from "mapbox-gl";
import { useMapToken } from "../lib/mapbox";
import type { Pin, Point } from "../lib/listings";

type Props =
  | { pins: Pin[]; areas?: boolean; open: (id: string) => void }
  | { center: Point; pick: (point: Point) => void };

export default function Mapbox(props: Props) {
  const token = useMapToken();
  const root = useRef<HTMLDivElement>(null);
  const [failed, fail] = useState(false);
  const actions = useRef(props);
  const pins = "pins" in props ? props.pins : undefined;
  const areas = "areas" in props && props.areas;
  const center = "center" in props ? props.center : undefined;
  useEffect(() => {
    actions.current = props;
  }, [props]);
  useEffect(() => {
    let map: MapInstance | undefined,
      disposed = false;
    fail(false);
    async function mount() {
      if (!root.current || !token?.startsWith("pk.")) throw Error();
      const { default: gl } = await import("mapbox-gl");
      if (disposed || !root.current) return;
      if (!gl.supported()) throw Error();
      const first = pins?.[0]?.position;
      const view = new gl.Map({
        container: root.current,
        accessToken: token,
        style: "mapbox://styles/mapbox/streets-v12",
        center: center ? [center.lon, center.lat] : [first!.lng, first!.lat],
        zoom: center ? 13 : 11,
        maxZoom: center ? 19 : 14,
        scrollZoom: false,
      });
      map = view;
      view.on("error", () => {
        if (!disposed && !view.isStyleLoaded()) fail(true);
      });
      view.addControl(
        new gl.NavigationControl({ showCompass: false }),
        "top-right",
      );
      if (pins) {
        const bounds = new gl.LngLatBounds();
        pins.forEach(({ id, title, position }, i) => {
          const el = document.createElement("button");
          el.type = "button";
          el.className = "avatar map-pin border border-2 border-white shadow";
          el.textContent = String(i + 1);
          el.title = title;
          el.setAttribute(
            "aria-label",
            areas ? title : "Open listing " + title,
          );
          el.onclick = () => {
            const current = actions.current;
            if ("open" in current) current.open(id);
          };
          new gl.Marker({ element: el }).setLngLat(position).addTo(view);
          bounds.extend(position);
        });
        view.fitBounds(bounds, { padding: 55, maxZoom: 13, duration: 0 });
      } else {
        view.getCanvas().style.cursor = "crosshair";
        view.on("click", (e) => {
          const current = actions.current;
          if ("pick" in current)
            current.pick({ lat: e.lngLat.lat, lon: e.lngLat.wrap().lng });
        });
      }
    }
    if (!pins || pins.length)
      mount().catch(() => {
        if (!disposed) fail(true);
      });
    return () => {
      disposed = true;
      map?.remove();
    };
  }, [pins, center, areas, token]);
  return (
    <div className="w-100">
      <div
        ref={root}
        className="map-frame overflow-hidden"
        hidden={failed}
        style={{
          height: center ? 240 : areas ? "var(--map-height)" : 340,
        }}
      />
      {failed && (
        <small role="status">
          Interactive map unavailable.{" "}
          {center
            ? "Use your current location or try again."
            : "Use the listings below."}
        </small>
      )}
    </div>
  );
}
