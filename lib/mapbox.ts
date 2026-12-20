import type { Point } from "./listings";

export const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN?.trim();
export type Place = Point & { label: string };

export async function findPlaces(term: string): Promise<Place[]> {
  if (!token?.startsWith("pk.")) throw Error("Mapbox is not configured.");
  const url = new URL("https://api.mapbox.com/search/geocode/v6/forward");
  url.search = new URLSearchParams({
    q: term,
    limit: "5",
    autocomplete: "false",
    access_token: token,
  }).toString();
  const response = await fetch(url, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error("Search unavailable.");
  const data = await response.json();
  return data.features.flatMap(
    (feature: {
      geometry?: { coordinates: number[] };
      properties?: { full_address?: string; name?: string };
    }) => {
      const [lon, lat] = feature.geometry?.coordinates ?? [];
      const label =
        feature.properties?.full_address || feature.properties?.name;
      return typeof label === "string" &&
        label &&
        Number.isFinite(lat) &&
        Math.abs(lat) <= 90 &&
        Number.isFinite(lon) &&
        Math.abs(lon) <= 180
        ? [{ label, lat, lon }]
        : [];
    },
  );
}
