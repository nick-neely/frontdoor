import { Link } from "@tanstack/react-router";

import { SiteMark } from "@/components/site-mark.tsx";
import { siteConfig } from "@/lib/site-config.ts";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link aria-label={`${siteConfig.name} home`} className="site-name" to="/">
        <SiteMark />
        {siteConfig.name}
      </Link>
      <nav aria-label="Primary navigation">
        {siteConfig.navigation.map((item) => (
          <Link className="link-underline" key={item.href} to={item.href}>
            {item.label}
          </Link>
        ))}
        <a className="site-hello" href={siteConfig.links.contact}>
          Say hello
          <svg
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            viewBox="0 0 22 22"
            width="19"
          >
            <path d="M4 18 18 4M5 4h13v13" />
          </svg>
        </a>
      </nav>
    </header>
  );
}
