"use client";
import { createContext, useContext } from "react";
import type { Point } from "./listings";

export const MapToken = createContext<string | undefined>(undefined);
export function useMapToken() {
  return useContext(MapToken) || process.env.NEXT_PUBLIC_MAPBOX_TOKEN?.trim();
}
export type Place = Point & { label: string };
