import type { PrismFeature, PrismProject } from "@/components/ui/prism-hero-scroll-showcase";
import type { Project } from "./types";

/**
 * Serve WebGL textures through the Next image optimizer: resized and re-encoded
 * (AVIF/WebP) from the same origin, so no CORS setup is needed.
 */
function textureUrl(src: string, width = 1080) {
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;
}

export function toPrismProjects(items: readonly Project[]): PrismProject[] {
  return items.map((project) => ({
    id: project.slug,
    title: project.compactTitle,
    category: project.category,
    description: project.shortDescription,
    tags: project.capabilities.slice(0, 3),
    image: textureUrl(project.cover.src),
    color: project.palette.accent,
    liveUrl: project.liveUrl,
    repoUrl: project.repoUrl ?? null,
  }));
}

export function toPrismFeatures(items: readonly Project[]): PrismFeature[] {
  return items
    .flatMap((project) => (project.featured ? [{ project, featured: project.featured }] : []))
    .sort((a, b) => a.featured.order - b.featured.order)
    .map(({ project, featured }) => ({
      id: project.slug,
      title: project.compactTitle,
      category: project.category,
      body: project.longDescription,
      image: textureUrl((featured.media ?? project.cover).src),
      color: project.palette.accent,
      liveUrl: project.liveUrl,
    }));
}
