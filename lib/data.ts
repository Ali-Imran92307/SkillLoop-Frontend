import { api, Data, Match, Person, Trust } from "./model";
const names: Data["names"] = {
  ali: "Ali Imran",
  sara: "Sara Ahmed",
  hamza: "Hamza Khan",
  zoya: "Zoya Malik",
  omar: "Omar Shah",
  noor: "Noor Fatima",
  amna: "Amna Ali",
};
const examples: [string, string, string, number, number | null][] = [
  ["sara", "Digital Photography", "Web Development", 94, 3],
  ["hamza", "Python Programming", "UI/UX Design", 91, 5],
  ["zoya", "Acoustic Guitar", "Web Development", 88, 8],
  ["omar", "Spoken English", "UI/UX Design", 77, 2],
  ["noor", "Portrait Sketching", "Web Development", 80, null],
  ["amna", "Music Theory", "UI/UX Design", 0, 12],
];
const matches: Match[] = examples.map(
  ([partner, listingTitle, bestOfferTitle, trust, distanceKm], i) => ({
    partner,
    listingTitle,
    bestOfferTitle,
    trust,
    distanceKm,
    rank: 1 - i / 10,
    listing: partner,
    bestOffer: "offer" + i,
    reciprocal: i < 4,
    proposal: i < 5 ? { offerId: "offer" + i, wantId: "want" + i } : null,
  }),
);
const paths: Record<string, string[]> = {
  ali: ["ali"],
  sara: ["ali", "sara"],
  hamza: ["ali", "sara", "hamza"],
  zoya: ["ali", "sara", "hamza", "zoya"],
  omar: ["ali", "omar"],
  noor: ["ali", "omar", "noor"],
};
export function sampleTrust(id: string): Trust {
  const path = paths[id] ?? null;
  return {
    score:
      id === "ali" ? 86 : (matches.find((m) => m.partner === id)?.trust ?? 0),
    completedTrades: id === "ali" ? 24 : path ? 16 : 0,
    computedAt: null,
    path,
    directVouchers: (id === "ali"
      ? ["sara", "zoya", "omar", "noor", "hamza"]
      : path
        ? path.slice(-2, -1)
        : []
    ).map((giver, i) => ({ giver, weight: i + 1 })),
    explanation: {
      score:
        "Completed trades let members vouch for each other. Vouches from trusted members carry more influence. Scores range from 0 to 100.",
      path: "Arrows point from the person giving a vouch to the person receiving it.",
      freshness: "These sample scores illustrate the trust network.",
    },
  };
}
export const demo: Data = {
  me: { id: "ali", displayName: names.ali },
  trust: sampleTrust("ali"),
  names,
  matches,
  demo: true,
};
export const members = (t: Trust) => [
  ...t.directVouchers.map((v) => v.giver),
  ...(t.path ?? []),
];
export async function profiles(ids: string[], signal: AbortSignal) {
  const queue = [...new Set(ids)];
  const result: Data["names"] = {};
  await Promise.all(
    Array.from({ length: Math.min(queue.length, 5) }, async () => {
      while (queue.length && !signal.aborted) {
        const id = queue.pop()!;
        const profile = await api<Person>(
          "users/" + id,
          undefined,
          signal,
        ).catch(() => null);
        if (profile) result[id] = profile.displayName;
      }
    }),
  );
  return result;
}
export async function load(signal: AbortSignal): Promise<Data> {
  const session = await api<{
    id: string;
    trust: Trust;
    expiresAt: number;
  } | null>("session", undefined, signal);
  if (!session) return demo;
  const matches = await api<Match[]>("matches", undefined, signal);
  const names = await profiles(
    [session.id, ...members(session.trust), ...matches.map((m) => m.partner)],
    signal,
  );
  return {
    me: { id: session.id, displayName: names[session.id] || "Member" },
    trust: session.trust,
    matches,
    names,
    demo: false,
    expiresAt: session.expiresAt,
  };
}
