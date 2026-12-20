import type { Point } from "./listings";

export const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN?.trim();
export type Place = Point & { label: string };
