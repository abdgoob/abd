import type { Ref } from "react";

/** A capability demo: `t` is the scroll through its own service, 0..1. Visitors can take over from it. */
export type DemoHandle = {
  render: (t: number) => void;
  /** On stage or not: anything that runs on its own stops when it is not. */
  active?: (on: boolean) => void;
};
export type DemoProps = { ref?: Ref<DemoHandle> };
