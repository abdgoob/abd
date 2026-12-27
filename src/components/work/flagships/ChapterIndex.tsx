import type { FlagshipSlug } from "@/data/flagships";

export type IndexTarget = FlagshipSlug | "archive";

const ITEMS: readonly { target: IndexTarget; name: string }[] = [
  { target: "james-robbins", name: "James" },
  { target: "crav", name: "CRAV" },
  { target: "prodwb", name: "PRODWB" },
  { target: "mccann-window", name: "McCann" },
  { target: "archive", name: "Archive" },
];

/**
 * The flagship index along the bottom of the stage: where you are, and one tap to anywhere.
 * The stage's scroll loop writes the current item and the progress bar directly.
 */
export function ChapterIndex({ onJump }: { onJump: (target: IndexTarget) => void }) {
  return (
    <nav className="fs-index" data-chapter-index aria-label="Selected work chapters">
      <p className="fs-index__count" aria-hidden="true">
        <span data-index-count>01</span> / 04
      </p>
      <ol className="fs-index__list">
        {ITEMS.map(({ target, name }, k) => (
          <li key={target}>
            <button type="button" className="fs-index__item" data-index-item={target} onClick={() => onJump(target)}>
              {target === "archive" ? (
                <span className="fs-index__no" aria-hidden="true">
                  ↓
                </span>
              ) : (
                <span className="fs-index__no">{String(k + 1).padStart(2, "0")}</span>
              )}
              <span className="fs-index__name">{name}</span>
            </button>
          </li>
        ))}
      </ol>
      <span className="fs-index__track" aria-hidden="true">
        <span className="fs-index__bar" data-index-progress />
      </span>
    </nav>
  );
}
