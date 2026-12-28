import type { ProcessStep, ServiceItem, SiteConfig } from "./types";

export const site: SiteConfig = {
  name: "Abdullah",
  calendlyUrl: "https://calendly.com/availabdullah/30min",
  whatsappUrl: "https://wa.me/923342239574",
  // TODO: Add real values only when supplied by the owner.
  email: null,
  linkedinUrl: null,
  githubUser: "abdgoob",
};

export const positioning = {
  primary:
    "I build premium e-commerce and AI-powered websites, frontend to backend.",
  supporting:
    "Delivered in weeks, with fast communication and obsessive attention to detail.",
};

export const services: readonly ServiceItem[] = [
  {
    index: "01",
    title: "E-commerce",
    description:
      "Storefronts with strong branding and smooth buying.",
    ctaLabel: "Discuss your store",
  },
  {
    index: "02",
    title: "AI-powered websites",
    description:
      "Premium websites with AI that does something practical.",
    ctaLabel: "Discuss your AI project",
  },
  {
    index: "03",
    title: "Business websites",
    description:
      "Built for credibility, clarity and new leads.",
    ctaLabel: "Discuss your website",
  },
  {
    index: "04",
    title: "Landing pages",
    description:
      "One focused page for a campaign, launch or offer.",
    ctaLabel: "Build a landing page",
  },
  {
    index: "05",
    title: "Custom web experiences",
    description:
      "Interactive ideas, designed and built end to end.",
    ctaLabel: "Discuss your idea",
  },
];

export const processSteps: readonly ProcessStep[] = [
  {
    index: "01",
    title: "Understand",
    body: "What you're building, who it's for and what it must do.",
  },
  {
    index: "02",
    title: "Build & show",
    body: "Working previews early, and all the way through.",
  },
  {
    index: "03",
    title: "Refine",
    body: "We review the details together. No guessing.",
  },
  {
    index: "04",
    title: "Launch",
    body: "Finished on every screen and ready for production.",
  },
];

export const about = {
  kicker: "About",
  title: "Small-team speed. Studio-level care.",
  body:
    "I'm Abdullah, an independent creative developer working across frontend, backend and motion. I help agencies and small businesses turn sharp ideas into expressive, reliable web experiences — with direct communication from first conversation to launch.",
  ctaLabel: "Tell me what you're building",
};

/** The About section: the person, in the first person. (`about` above is quoted by the work chapter.) */
export const person = {
  kicker: "Abdullah",
  title: ["Independent", "Creative", "Developer"],
  body:
    "I design websites and write the code behind them, so the person you talk to is the person who makes it.",
  /** What one person does here, in the order it happens. */
  crafts: [
    { claim: "I direct it.", line: "Creative direction" },
    { claim: "I engineer it.", line: "Frontend engineering, on every screen" },
    { claim: "I make it move.", line: "Interactive motion" },
    { claim: "I make it work.", line: "Stores, AI features and the backend" },
  ],
  ctaLabel: "Tell me what you're building",
} as const;

export const contact = {
  kicker: "Have a project in mind?",
  title: "Let's make it impossible to ignore.",
  body:
    "Tell me what you're building and where you want it to go.",
  primaryCtaLabel: "Book a call",
  secondaryCtaLabel: "WhatsApp me",
};
