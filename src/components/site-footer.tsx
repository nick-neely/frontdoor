import { Link } from "@tanstack/react-router";

import { ThemeToggle } from "@/components/theme-toggle.tsx";
import { siteConfig } from "@/lib/site-config.ts";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-row">
        <a href={siteConfig.links.github} rel="noreferrer">
          GitHub <span aria-hidden="true">↗</span>
        </a>
        <ThemeToggle />
        <Link className="ml-auto" to="/projects">
          Projects
        </Link>
        <Link to="/work">Work</Link>
        <a href={siteConfig.links.rss}>RSS</a>
      </div>
      <div className="site-footer-row site-footer-more">
        <a href={siteConfig.links.linkedin} rel="noreferrer">
          LinkedIn
        </a>
        <a href={siteConfig.links.x} rel="noreferrer">
          X
        </a>
        <a
          className="mr-auto"
          href={siteConfig.links.terminal}
          rel="noreferrer"
        >
          The old front door
        </a>
        <Link to="/contact">Contact</Link>
        <Link to="/subscribe">Newsletter</Link>
        <Link to="/privacy">Privacy</Link>
      </div>
    </footer>
  );
}
