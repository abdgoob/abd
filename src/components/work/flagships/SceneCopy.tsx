import type { ReactNode } from "react";
import type { Project } from "@/data/types";

export type ExploreHandler = (shot: number | undefined, opener: HTMLElement) => void;

type SceneCopyProps = {
  project: Project;
  number: number;
  /** The scene's own title treatment. */
  title: ReactNode;
  onExplore: ExploreHandler;
  className?: string;
  /** Shown on wide screens only: the breakdown carries it everywhere. */
  description?: boolean;
};

/**
 * The same two actions in every scene, so they are never hunted for: the breakdown and the live
 * site. Each scene styles the block in its own brand.
 */
export function SceneCopy({ project, number, title, onExplore, className = "", description = true }: SceneCopyProps) {
  return (
    <div className={`fs-copy ${className}`} data-flagship-copy>
      <p className="fs-copy__kicker">
        <span className="fs-copy__count">{String(number).padStart(2, "0")} / 04</span>
        <span>{project.category}</span>
      </p>
      {title}
      {description ? <p className="fs-copy__desc">{project.shortDescription}</p> : null}
      <div className="fs-copy__actions">
        <button
          type="button"
          className="fs-btn fs-btn--solid"
          data-flagship-explore
          onClick={(event) => onExplore(undefined, event.currentTarget)}
        >
          Explore project
        </button>
        {project.liveUrl ? (
          <a
            className="fs-btn"
            href={project.liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-project-live={project.slug}
          >
            View live site <span aria-hidden="true">↗</span>
          </a>
        ) : null}
      </div>
    </div>
  );
}
