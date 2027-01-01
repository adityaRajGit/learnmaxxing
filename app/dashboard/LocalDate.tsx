"use client";

import { useSyncExternalStore } from "react";

const format = (iso: string, timeZone?: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone });
const never = () => () => {};

/** A date in the viewer's time zone. The server doesn't know it, so it renders UTC first. */
export function LocalDate({ iso }: { iso: string }) {
  return <time dateTime={iso}>{useSyncExternalStore(never, () => format(iso), () => format(iso, "UTC"))}</time>;
}
