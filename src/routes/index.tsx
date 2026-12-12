import { createFileRoute, Link } from "@tanstack/react-router";

import { Prairie } from "@/components/prairie.tsx";
import {
  createGraph,
  createOrganizationSchema,
  createPersonSchema,
  createSeoHead,
  createWebPageSchema,
  createWebsiteSchema,
  pageTitle,
} from "@/lib/seo.ts";
import { siteConfig } from "@/lib/site-config.ts";

import prairieCss from "@/prairie/prairie.css?url";

export const Route = createFileRoute("/")({
  component: HomePage,
  head: () => {
    const head = createSeoHead({
      canonicalPath: "/",
      description: siteConfig.description,
      structuredData: createGraph([
        createPersonSchema(),
        createOrganizationSchema(),
        createWebsiteSchema(),
        createWebPageSchema({
          description: siteConfig.description,
          name: siteConfig.name,
          path: "/",
        }),
      ]),
      title: pageTitle(),
    });
    return {
      ...head,
      links: [...head.links, { href: prairieCss, rel: "stylesheet" }],
    };
  },
});

function HomePage() {
  return (
    <main className="prairie-home" id="main-content">
      <div className="intro">
        <h1>
          Hey, I’m <em>Nick.</em>
        </h1>
        <p>
          I’m a software engineer in Iowa. Lately I’ve been seeing how much I
          can turn over to coding agents and still understand the system we’re
          building.
        </p>
        <div className="prairie-links">
          <Link to="/writing">Read my writing</Link>
          <a href={siteConfig.links.contact}>Get in touch</a>
        </div>
      </div>
      <Prairie />
    </main>
  );
}
