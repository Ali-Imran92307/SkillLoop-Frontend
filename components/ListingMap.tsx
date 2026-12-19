import {
  APIProvider,
  Map,
  AdvancedMarker,
  useMap,
} from "@vis.gl/react-google-maps";
import { useEffect, useState } from "react";
import { Pin } from "../lib/listings";
function Fit({ pins }: { pins: Pin[] }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    const bounds = new google.maps.LatLngBounds();
    pins.forEach((p) => bounds.extend(p.position));
    map.fitBounds(bounds, 55);
  }, [map, pins]);
  return null;
}
export default function ListingMap({
  pins,
  open,
}: {
  pins: Pin[];
  open: (id: string) => void;
}) {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const [failed, fail] = useState(false);
  if (!pins.length) return <p>No approximate locations on this page.</p>;
  return (
    <section className="card p-3 mb-4">
      {key && !failed ? (
        <APIProvider apiKey={key} onError={() => fail(true)}>
          <Map
            style={{ height: 340 }}
            mapId={process.env.NEXT_PUBLIC_GOOGLE_MAP_ID || "DEMO_MAP_ID"}
            defaultCenter={pins[0].position}
            defaultZoom={11}
            maxZoom={14}
            streetViewControl={false}
          >
            <Fit pins={pins} />
            {pins.map((pin, i) => (
              <AdvancedMarker
                key={pin.id}
                position={pin.position}
                title={pin.title}
                onClick={() => open(pin.id)}
              >
                <span className="avatar bg-primary text-white">{i + 1}</span>
              </AdvancedMarker>
            ))}
          </Map>
        </APIProvider>
      ) : (
        <small>
          Interactive map unavailable. Browse the list or open an approximate
          area in Google Maps.
        </small>
      )}
      <div className="d-flex gap-2 flex-wrap mt-2">
        {pins.map((pin, i) => (
          <a
            key={pin.id}
            className="btn btn-light btn-sm"
            rel="noreferrer"
            target="_blank"
            href={
              "https://www.google.com/maps/search/?api=1&query=" +
              pin.position.lat +
              "," +
              pin.position.lng
            }
          >
            {i + 1}. {pin.title} ↗
          </a>
        ))}
      </div>
    </section>
  );
}
