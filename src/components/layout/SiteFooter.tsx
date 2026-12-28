import { site } from "@/data/site";
import { BackToTop } from "./BackToTop";
import { FooterWordmark } from "./FooterWordmark";
import { Year } from "./Year";

export function SiteFooter() {
  return (
    <footer className="fa-footer">
      <span className="fa-footer__spectrum" aria-hidden="true" />
      <div className="fa-footer__row">
        <nav className="fa-footer__links" aria-label="Elsewhere">
          <a href={site.calendlyUrl} target="_blank" rel="noopener noreferrer">Book a call</a>
          {site.whatsappUrl ? (
            <a href={site.whatsappUrl} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          ) : null}
          <a href={`https://github.com/${site.githubUser}`} target="_blank" rel="noopener noreferrer">GitHub</a>
          {site.email ? <a href={`mailto:${site.email}`}>Email</a> : null}
          {site.linkedinUrl ? (
            <a href={site.linkedinUrl} target="_blank" rel="noopener noreferrer">LinkedIn</a>
          ) : null}
        </nav>
        <p className="fa-footer__year">© <Year built={new Date().getFullYear()} /> {site.name}</p>
        <BackToTop />
      </div>
      <FooterWordmark name={site.name} />
    </footer>
  );
}
