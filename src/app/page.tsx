import { Hero } from "@/components/hero/Hero";
import { GithubActivity } from "@/components/activity/GithubActivity";
import { WorkChapter } from "@/components/work/WorkChapter";
import { ServicesSection } from "@/components/sections/ServicesSection";
import { ProcessSection } from "@/components/sections/ProcessSection";
import { AboutSection } from "@/components/sections/AboutSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { projects } from "@/data/projects";
import { site } from "@/data/site";

export default function Home() {
  return (
    <main id="main-content">
      <Hero />
      <WorkChapter items={projects} whatsappUrl={site.whatsappUrl} />
      <GithubActivity />
      <ServicesSection />
      <ProcessSection />
      <AboutSection />
      <ContactSection />
      <SiteFooter />
    </main>
  );
}