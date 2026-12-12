import { createFileRoute, Link } from "@tanstack/react-router";

import {
  createGraph,
  createSeoHead,
  createWebPageSchema,
  pageTitle,
} from "@/lib/seo.ts";
import { siteConfig } from "@/lib/site-config.ts";

const contactAddress = siteConfig.contactEmail;
const description =
  "Get in touch with Nick Neely by email to talk about a Post, coding agents, or something you’re building.";

export const Route = createFileRoute("/contact")({
  component: ContactPage,
  head: () =>
    createSeoHead({
      canonicalPath: "/contact",
      description,
      structuredData: createGraph([
        createWebPageSchema({
          description,
          name: "Contact Nick Neely",
          path: "/contact",
          type: "ContactPage",
        }),
      ]),
      title: pageTitle("Contact"),
    }),
});

function ContactPage() {
  return (
    <main className="flex-1" id="main-content">
      <div className="site-page">
        <h1 className="site-title">Say hello</h1>
        <p className="site-lead">
          I’d love to hear what you’re building. You can reach me directly at{" "}
          <a
            className="link-underline-resting text-foreground"
            href={siteConfig.links.contact}
          >
            {contactAddress}
          </a>
          .
        </p>
        <div className="mt-8 space-y-5 leading-8 text-muted-foreground">
          <p>
            If you’re writing about a{" "}
            <Link
              className="link-underline-resting text-foreground"
              to="/writing"
            >
              Post
            </Link>
            , send me the bit that got you thinking. I’m especially interested
            in where you’ve found coding agents useful and where you still
            prefer to do the work yourself.
          </p>
          <p>
            A few lines are plenty. Please leave out passwords, private customer
            data, and anything else sensitive. If we need to look at something
            together, we can figure out how to share it safely.
          </p>
        </div>
        <section aria-labelledby="elsewhere" className="mt-14">
          <h2
            className="font-display text-3xl font-medium tracking-tight"
            id="elsewhere"
          >
            Elsewhere
          </h2>
          <p className="mt-5 leading-8 text-muted-foreground">
            I’m also on{" "}
            <a
              className="link-underline-resting text-foreground"
              href={siteConfig.links.github}
              rel="noreferrer"
            >
              GitHub
            </a>
            ,{" "}
            <a
              className="link-underline-resting text-foreground"
              href={siteConfig.links.linkedin}
              rel="noreferrer"
            >
              LinkedIn
            </a>
            , and{" "}
            <a
              className="link-underline-resting text-foreground"
              href={siteConfig.links.x}
              rel="noreferrer"
            >
              X
            </a>
            . If you’d like to chat about work, you can{" "}
            <Link
              className="link-underline-resting text-foreground"
              to="/work"
              hash="talk-to-me"
            >
              book a conversation
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
