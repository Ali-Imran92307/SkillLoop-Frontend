import { Person } from "./model";
import { Listing } from "./listings";
export type Profile = Person & {
  bio: string;
  trust: number;
  totalTrades: number;
  completedTrades: number;
  listings: Pick<Listing, "id" | "type" | "category" | "tags" | "title">[];
};
export function profileFields(fields: FormData) {
  const displayName = String(fields.get("displayName") ?? "").trim();
  const bio = String(fields.get("bio") ?? "").trim();
  if (!displayName || Array.from(displayName).length > 80)
    throw Error("Enter a display name of 1–80 characters.");
  if (Array.from(bio).length > 160)
    throw Error("Keep your bio within 160 characters.");
  return { displayName, bio };
}
export function credentials(fields: FormData) {
  const email = String(fields.get("email") ?? "").trim();
  const password = String(fields.get("password") ?? "");
  if (email.length > 254 || !/^\S+@[^@\s]+\.[^@\s]+$/.test(email))
    throw Error("Enter a valid email address.");
  if (
    Array.from(password).length < 10 ||
    new TextEncoder().encode(password).length > 72
  )
    throw Error(
      "Use at least 10 characters and no more than 72 UTF-8 bytes for your password.",
    );
  return { email, password };
}
