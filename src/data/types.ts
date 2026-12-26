export type SiteConfig = {
  name: string;
  calendlyUrl: string;
  whatsappUrl: string | null;
  email: string | null;
  linkedinUrl: string | null;
  /** GitHub account whose public contribution calendar the activity section draws. */
  githubUser: string;
};

export type ProjectSlug =
  | "james-robbins"
  | "crav"
  | "vortex"
  | "zens-den"
  | "prodwb"
  | "liberty-landscapes"
  | "irish-house"
  | "mccann-window";

export type ProjectMedia = {
  src: string;
  alt: string;
  width: number;
  height: number;
  label: string;
  note?: string;
};

export type Project = {
  slug: ProjectSlug;
  title: readonly [string, string];
  compactTitle: string;
  category: string;
  role: string;
  shortDescription: string;
  longDescription: string;
  liveUrl: string | null;
  /** Public source repository, when one exists. */
  repoUrl?: string | null;
  contactLabel: string;
  cover: ProjectMedia;
  media: readonly ProjectMedia[];
  capabilities: readonly string[];
  palette: {
    background: string;
    foreground: string;
    accent: string;
  };
  /** Featured projects appear on the curved screens at the end of the work chapter. */
  featured?: {
    order: number;
    /** Screenshot used on the showcase screen. Defaults to the cover. */
    media?: ProjectMedia;
  };
};

export type ServiceItem = {
  index: string;
  title: string;
  description: string;
  ctaLabel: string;
};

export type ProcessStep = {
  index: string;
  title: string;
  body: string;
};
