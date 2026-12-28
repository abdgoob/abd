"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { flagships, type FlagshipSlug } from "@/data/flagships";
import { projects } from "@/data/projects";
import { ScrollPreview } from "./previews/ScrollPreview";
import { StepPreview } from "./previews/StepPreview";

export type DialogRequest = { slug: FlagshipSlug; shot?: number };

type Props = {
  request: DialogRequest | null;
  whatsappUrl: string | null;
  /** Asks the owner to close (it clears `request`). */
  onClose: () => void;
  /** Called once the dialog has actually closed, so focus can go back to the page. */
  onClosed: () => void;
};

/**
 * One project, opened over the stage: the interactive preview first, then the breakdown. A native
 * modal <dialog>, so focus stays inside, Esc closes it and the page behind never moves.
 */
export function ProjectDialog({ request, whatsappUrl, onClose, onClosed }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = Boolean(request);

  // `request` is the single source of truth: every way of closing goes through onClose, and the
  // dialog element follows. (Its native "close" event is asynchronous, so acting on it could
  // close a dialog a later link has already reopened.)
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.scrollTop = 0;
      window.dispatchEvent(new CustomEvent("portfolio:scroll-lock", { detail: { locked: true } }));
      document.documentElement.dataset.dialogOpen = "true";
    } else if (!open && dialog.open) {
      dialog.close();
      window.dispatchEvent(new CustomEvent("portfolio:scroll-lock", { detail: { locked: false } }));
      delete document.documentElement.dataset.dialogOpen;
      onClosed();
    }
  }, [open, onClosed]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    // Closed some other way while still requested (a browser that ignores the cancel above).
    const handleClose = () => {
      if (!dialog.open && document.documentElement.dataset.dialogOpen) onClose();
    };
    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("close", handleClose);
    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("close", handleClose);
    };
  }, [onClose]);

  const flagship = request ? flagships.find((f) => f.slug === request.slug) : undefined;
  const project = request ? projects.find((p) => p.slug === request.slug) : undefined;

  // A click on the backdrop lands on the <dialog> itself; clicks inside land on its content.
  const handleBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  const style = project
    ? ({
        "--d-bg": project.palette.background,
        "--d-fg": project.palette.foreground,
        "--d-accent": project.palette.accent,
      } as CSSProperties)
    : undefined;

  return (
    <dialog
      ref={ref}
      className="fs-dialog"
      data-project-dialog
      data-slug={request?.slug}
      data-scheme={flagship?.tone}
      aria-labelledby="fs-dialog-title"
      style={style}
      data-lenis-prevent
      onClick={handleBackdrop}
    >
      {flagship && project ? (
        <div className="fs-dialog__inner">
          <header className="fs-dialog__head">
            <div>
              <p className="fs-dialog__kicker">
                {project.category} · {project.role}
              </p>
              <h2 id="fs-dialog-title" className="fs-dialog__title">
                {project.compactTitle}
              </h2>
            </div>
            <button type="button" className="fs-dialog__close" onClick={onClose}>
              Close <span aria-hidden="true">✕</span>
            </button>
          </header>

          <section className="fs-dialog__preview" aria-label="Interactive preview">
            {flagship.preview.kind === "scroll" ? (
              <ScrollPreview device={flagship.preview.device} tall={flagship.preview.tall} liveUrl={project.liveUrl} />
            ) : (
              <StepPreview steps={flagship.preview.steps} liveUrl={project.liveUrl} />
            )}
          </section>

          <div className="fs-dialog__body">
            <section className="fs-dialog__block fs-dialog__block--wide">
              <h3>Overview</h3>
              <p className="fs-dialog__lead">{project.longDescription}</p>
            </section>
            <section className="fs-dialog__block">
              <h3>What it does</h3>
              <ul className="fs-dialog__list">
                {project.capabilities.slice(0, 4).map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </section>
            {flagship.technologies.length ? (
              <section className="fs-dialog__block" data-dialog-tech>
                <h3>Built with</h3>
                <ul className="fs-dialog__chips">
                  {flagship.technologies.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </section>
            ) : null}
            <Gallery key={`${flagship.slug}-${request?.shot ?? 0}`} flagship={flagship} start={request?.shot ?? 0} />
            <div className="fs-dialog__actions">
              {project.liveUrl ? (
                <a className="fs-btn fs-btn--solid" href={project.liveUrl} target="_blank" rel="noopener noreferrer" data-dialog-live>
                  View live site <span aria-hidden="true">↗</span>
                </a>
              ) : null}
              {whatsappUrl ? (
                <a className="fs-btn" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  Start something similar <span aria-hidden="true">↗</span>
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

function Gallery({ flagship, start }: { flagship: (typeof flagships)[number]; start: number }) {
  const shots = flagship.shots;
  const [index, setIndex] = useState(Math.min(Math.max(0, start), shots.length - 1));
  const shot = shots[index];
  const move = (by: number) => setIndex((i) => (i + by + shots.length) % shots.length);
  const handleKey = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowRight") move(1);
    else if (event.key === "ArrowLeft") move(-1);
    else return;
    event.preventDefault();
  };
  return (
    <section className="fs-dialog__block fs-dialog__block--wide fs-gallery" aria-label="Gallery" onKeyDown={handleKey}>
      <h3>
        Gallery <span className="fs-gallery__count">{`${index + 1} / ${shots.length}`}</span>
      </h3>
      <figure className={`fs-gallery__view fs-gallery__view--${shot.device}`}>
        <Image
          key={shot.src}
          src={shot.src}
          alt={shot.alt}
          width={shot.width}
          height={shot.height}
          sizes={shot.device === "mobile" ? "(max-width: 767px) 60vw, 300px" : "(max-width: 767px) 92vw, 900px"}
        />
        <figcaption>{shot.label}</figcaption>
      </figure>
      <div className="fs-gallery__thumbs" role="group" aria-label="Choose a screen (arrow keys move through them)">
        {shots.map((s, k) => (
          <button
            key={s.src}
            type="button"
            className="fs-gallery__thumb"
            aria-label={s.label}
            aria-pressed={k === index}
            onClick={() => setIndex(k)}
          >
            <Image src={s.src} alt="" width={s.width} height={s.height} sizes="96px" />
          </button>
        ))}
      </div>
    </section>
  );
}
