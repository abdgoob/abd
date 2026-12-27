"use client";

import Image from "next/image";
import { useState } from "react";
import type { StepShot } from "@/data/flagships";

type Props = {
  steps: readonly StepShot[];
  liveUrl: string | null;
};

const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

/**
 * A tap-through of the real planner: each captured screen, with its own primary button made
 * live. It stops on the contact form; sending a request only happens on the live site.
 */
export function StepPreview({ steps, liveUrl }: Props) {
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const next = steps[index + 1];
  return (
    <figure className="fs-device fs-device--mobile fs-stepper" data-preview>
      <div className="fs-device__bezel">
        <div className="fs-device__screen fs-stepper__screen" data-preview-step={index}>
          <Image src={step.src} alt={step.alt} width={step.width} height={step.height} sizes="(max-width: 767px) 70vw, 320px" />
          {next ? (
            <button
              type="button"
              className="fs-stepper__hot"
              data-preview-next
              style={{ left: pct(step.hotspot.x), top: pct(step.hotspot.y), width: pct(step.hotspot.w), height: pct(step.hotspot.h) }}
              onClick={() => setIndex(index + 1)}
            >
              <span className="sr-only">Next step: {next.step}</span>
            </button>
          ) : (
            <p className="fs-stepper__end">
              Here a visitor sends the request. The preview stops before anything is sent.
            </p>
          )}
        </div>
      </div>
      <figcaption className="fs-device__caption fs-stepper__caption">
        <span aria-live="polite">
          Step {index + 1} of {steps.length}: {step.step}
        </span>
        <span className="fs-stepper__controls">
          <button type="button" onClick={() => setIndex(Math.max(0, index - 1))} disabled={index === 0}>
            Back
          </button>
          <button type="button" onClick={() => setIndex(0)} disabled={index === 0}>
            Restart
          </button>
          {liveUrl ? (
            <a href={liveUrl} target="_blank" rel="noopener noreferrer" data-preview-live>
              Open live site <span aria-hidden="true">↗</span>
            </a>
          ) : null}
        </span>
      </figcaption>
    </figure>
  );
}
