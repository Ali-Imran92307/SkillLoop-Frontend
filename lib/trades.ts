import { api } from "./model";
export type Trade = {
  credit?: boolean;
  starts_at?: string;
  confirmed?: boolean;
  proposed_by?: string;
  id: string;
  sender: string;
  recipient: string;
  offer_id: string;
  want_id: string;
  offer_title: string;
  want_title: string;
  status:
    | "pending"
    | "accepted"
    | "completed"
    | "cancelled"
    | "withdrawn"
    | "declined";
  note: string;
  updated_at: string;
};
export type Message = {
  attachment?: { type: string; name: string; size: number } | null;
  id: string;
  trade_id: string;
  sender: string;
  body: string;
  created_at: string;
};
export type Notice = {
  id: string;
  trade_id: string;
  kind: string;
  read_at: string | null;
  created_at: string;
};
export type Box = "Incoming" | "Sent" | "Active" | "Past";
export function box(t: Trade, me: string): Box {
  return t.status === "pending"
    ? t.sender === me
      ? "Sent"
      : "Incoming"
    : t.status === "accepted"
      ? "Active"
      : "Past";
}
export function actions(t: Trade, me: string) {
  if (me !== t.sender && me !== t.recipient) return [];
  if (t.status === "pending")
    return me === t.sender ? ["Withdraw"] : ["Accept", "Decline"];
  return t.status === "accepted"
    ? t.credit && me !== t.sender
      ? ["Cancel"]
      : ["Complete", "Cancel"]
    : t.status === "completed"
      ? ["Vouch"]
      : [];
}
export function merge<T extends { id: string }>(current: T[], extra: T[]) {
  const byId = new Map(current.map((item) => [item.id, item]));
  for (const item of extra) {
    const old = byId.get(item.id);
    if (old && "read_at" in old && old.read_at) continue;
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort(
    (a, b) => a.id.length - b.id.length || a.id.localeCompare(b.id),
  );
}
export async function replay<T extends { id: string }>(
  path: string,
  signal: AbortSignal,
  after = "0",
) {
  const all: T[] = [];
  while (!signal.aborted) {
    const batch = await api<T[]>(path + "?after=" + after, undefined, signal);
    all.push(...batch);
    if (batch.length < 100) break;
    after = batch[batch.length - 1].id;
  }
  return all;
}
