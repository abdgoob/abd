"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** The page is built once and served for months: the visitor's own clock has the last word on the year. */
export function Year({ built }: { built: number }) {
  return useSyncExternalStore(never, () => new Date().getFullYear(), () => built);
}
