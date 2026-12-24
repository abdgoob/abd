"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function RevealText({
  text,
  className,
  children,
}: {
  text: string;
  className?: string;
  /** Optional visual rendering of `text` (e.g. with a custom glyph). `text` stays the accessible name. */
  children?: ReactNode;
}) {
  return (
    <span className={cn("reveal-text", className)} aria-label={text}>
      <span className="reveal-text__inner" aria-hidden="true">
        {children ?? text}
      </span>
    </span>
  );
}
