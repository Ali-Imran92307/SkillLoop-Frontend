export type Proposal = { offerId: string; wantId: string };
export type Match = {
  listing: string;
  listingTitle: string;
  partner: string;
  bestOffer: string;
  bestOfferTitle: string;
  trust: number;
  rank: number;
  reciprocal: boolean;
  distanceKm: number | null;
  proposal: Proposal | null;
};
export type Trust = {
  score: number;
  computedAt: string | null;
  completedTrades: number;
  directVouchers: { giver: string; weight: number }[];
  path: string[] | null;
  explanation: { score: string; path: string; freshness: string };
};
export type Person = { id: string; displayName: string };
export type Data = {
  expiresAt?: number;
  me: Person;
  trust: Trust;
  matches: Match[];
  names: Record<string, string>;
  demo: boolean;
};
export function ranked(
  matches: Match[],
  query: string,
  filter: string,
  sort: string,
  names: Data["names"],
) {
  return matches
    .filter(
      (m) =>
        (filter === "All" ||
          (filter === "Reciprocal" ? m.reciprocal : !!m.proposal)) &&
        [m.listingTitle, m.bestOfferTitle, names[m.partner]]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
    )
    .sort((a, b) =>
      sort === "Nearest"
        ? (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)
        : sort === "Trust"
          ? b.trust - a.trust
          : Number(b.reciprocal) - Number(a.reciprocal) || b.rank - a.rank,
    );
}
export const distance = (km: number | null) =>
  km === null
    ? "Distance unavailable"
    : km === 0
      ? "Under 1 km"
      : km + " km away";
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();
export const label = (names: Data["names"], id: string) =>
  names[id] || "Member " + id.slice(0, 6);
export const pathText = (
  path: Trust["path"],
  names: Data["names"],
  me: string,
) =>
  !path
    ? "No directed trust path from you yet."
    : path.length === 1
      ? "This is your own trust profile."
      : path.map((id) => (id === me ? "You" : label(names, id))).join(" → ");
// Reuse a single channel per tab so a sign-out never reloads its own sender.
export const authEvents =
  typeof window !== "undefined" && typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("skillloop-auth")
    : null;
export async function api<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
  method = body === undefined ? "GET" : "POST",
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401 && path !== "login")
      window.dispatchEvent(new Event("session-expired"));
    throw Error(data.message);
  }
  if (
    typeof BroadcastChannel !== "undefined" &&
    (path === "login" ||
      path === "logout" ||
      (path === "users/me" && method === "DELETE"))
  ) {
    authEvents?.postMessage("changed");
  }
  return data;
}
