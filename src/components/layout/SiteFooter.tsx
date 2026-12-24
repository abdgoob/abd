import { site } from "@/data/site";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <p>{site.name}</p>
      <div className="site-footer__links">
        {site.email ? <a href={`mailto:${site.email}`}>Email</a> : null}
        {site.linkedinUrl ? (
          <a href={site.linkedinUrl} target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
        ) : null}
        {site.whatsappUrl ? (
          <a
            href={site.whatsappUrl}
            
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp ↗
          </a>
        ) : null}
      </div>
      <p className="site-footer__year">© {new Date().getFullYear()}</p>
    </footer>
  );
}
