/**
 * The leading edge of a section arriving over the one before it: white light with its colours just
 * behind it. The path is drawn in a 100 x 100 box; the scene sets the box's height.
 */
export function LitEdge({ d }: { d: string }) {
  return (
    <svg className="fa__edge" data-edge viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} />
      <path d={d} />
      <path d={d} />
    </svg>
  );
}
