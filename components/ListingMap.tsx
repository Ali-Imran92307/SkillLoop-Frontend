import { Pin } from "../lib/listings";
import { useMapToken } from "../lib/mapbox";
import Mapbox from "./Mapbox";
export default function ListingMap({
  pins,
  open,
}: {
  pins: Pin[];
  open: (id: string) => void;
}) {
  const token = useMapToken();
  if (!pins.length) return <p>No approximate locations on this page.</p>;
  return (
    <section className="card p-3 mb-4">
      <small className="mb-2">
        Approximate areas only · Select a numbered pin to view a listing.
      </small>
      {token ? (
        <Mapbox pins={pins} open={open} />
      ) : (
        <small>Interactive map unavailable. Use the area links below.</small>
      )}
      <div className="d-flex gap-2 flex-wrap mt-2">
        {pins.map((pin, i) => (
          <a
            key={pin.id}
            className="btn btn-light btn-sm"
            rel="noreferrer"
            target="_blank"
            href={
              "https://www.openstreetmap.org/?mlat=" +
              pin.position.lat +
              "&mlon=" +
              pin.position.lng +
              "#map=13/" +
              pin.position.lat +
              "/" +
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
