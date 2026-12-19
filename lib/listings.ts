export type Point = { lat: number; lon: number };
export type Listing = {
  id: string;
  owner: string;
  type: "offer" | "want";
  title: string;
  category: string;
  description: string;
  tags: string[];
  trust: number;
  lat: number | null;
  lon: number | null;
  distanceKm?: number | null;
  status: "draft" | "published";
};
export type Pin = {
  id: string;
  title: string;
  position: { lat: number; lng: number };
};
export const pageSize = 9;
export function tags(input: string) {
  if (!input.trim()) return [];
  const values = input.split(",").map((s) => s.trim().toLowerCase());
  if (
    values.length > 3 ||
    new Set(values).size !== values.length ||
    values.some((s) => !s || s.length > 40)
  )
    throw Error("Enter up to three different tags, each 1–40 characters long.");
  return values;
}
export function query(fields: FormData, point?: Point) {
  const params = new URLSearchParams();
  for (const key of [
    "type",
    "keyword",
    "category",
    "radiusKm",
    "sort",
    "tags",
  ]) {
    let value = String(fields.get(key) ?? "").trim();
    if (key === "tags") value = tags(value).join(",");
    if (value) params.set(key, value);
  }
  if (!point && (params.has("radiusKm") || params.get("sort") === "nearest"))
    throw Error("Choose a location for radius or nearest results.");
  if (point) {
    params.set("lat", point.lat.toFixed(3));
    params.set("lon", point.lon.toFixed(3));
  }
  return params.toString();
}
export function visiblePins(items: Listing[], pins: Pin[]) {
  return items.flatMap((item) => {
    const pin = pins.find((p) => p.id === item.id);
    return pin &&
      item.lat != null &&
      item.lon != null &&
      pin.position.lat === item.lat &&
      pin.position.lng === item.lon
      ? [{ ...pin, title: item.title }]
      : [];
  });
}
