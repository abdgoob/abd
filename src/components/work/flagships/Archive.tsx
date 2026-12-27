"use client";

import Image from "next/image";
import { useState } from "react";
import { archiveSlugs } from "@/data/flagships";
import { projects } from "@/data/projects";
import type { Project } from "@/data/types";

const items = archiveSlugs
  .map((slug) => projects.find((p) => p.slug === slug))
  .filter((p): p is (typeof projects)[number] => Boolean(p)) as readonly Project[];

/**
 * The other four projects, back on paper in the site's own type: a typographic index. On wide
 * screens the row in focus (or under the pointer) shows its screenshot in a fixed slot.
 */
export function Archive() {
  const [current, setCurrent] = useState(0);
  return (
    <section id="work-archive" className="fs-archive" aria-labelledby="fs-archive-title">
      <header className="fs-archive__head">
        <h3 id="fs-archive-title">Archive</h3>
        <p>{String(items.length).padStart(2, "0")} projects</p>
      </header>
      <div className="fs-archive__body">
        <ol className="fs-archive__list">
          {items.map((project, k) => (
            <li
              key={project.slug}
              className="fs-archive__row"
              data-archive-item={project.slug}
              data-current={k === current ? "" : undefined}
              onPointerEnter={() => setCurrent(k)}
              onFocus={() => setCurrent(k)}
            >
              <span className="fs-archive__rule" data-archive-rule aria-hidden="true" />
              <span className="fs-archive__no">{String(k + 1).padStart(2, "0")}</span>
              <span className="fs-archive__thumb">
                <Image
                  src={project.cover.src}
                  alt={project.cover.alt}
                  width={project.cover.width}
                  height={project.cover.height}
                  sizes="(max-width: 767px) 28vw, 1px"
                />
              </span>
              <h4 className="fs-archive__name">{project.compactTitle}</h4>
              <p className="fs-archive__cat">{project.category}</p>
              {project.liveUrl ? (
                <a
                  className="fs-archive__link"
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-project-live={project.slug}
                >
                  View live site <span aria-hidden="true">↗</span>
                </a>
              ) : (
                <p className="fs-archive__link fs-archive__link--note">
                  Concept artwork<sup>1</sup>
                </p>
              )}
            </li>
          ))}
        </ol>
        <figure className="fs-archive__preview" aria-hidden="true">
          {items.map((project, k) => (
            <Image
              key={project.slug}
              src={project.cover.src}
              alt=""
              width={project.cover.width}
              height={project.cover.height}
              sizes="(max-width: 767px) 1px, 34vw"
              data-current={k === current ? "" : undefined}
            />
          ))}
        </figure>
      </div>
      <p className="fs-archive__foot">
        <sup>1</sup> Zen&apos;s Den has no live site; its images are original editorial artwork made for this portfolio.
      </p>
    </section>
  );
}
