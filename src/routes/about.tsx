import { createFileRoute, Link } from "@tanstack/react-router";

import { SiteHeading } from "@/components/site-heading.tsx";
import {
  createGraph,
  createPersonSchema,
  createSeoHead,
  createWebPageSchema,
  pageTitle,
} from "@/lib/seo.ts";

const description =
  "Nick Neely is a software engineer in Iowa. He writes about coding agents, the tools he uses, and the software he builds.";

export const Route = createFileRoute("/about")({
  component: AboutPage,
  head: () =>
    createSeoHead({
      canonicalPath: "/about",
      description,
      structuredData: createGraph([
        createPersonSchema(),
        createWebPageSchema({
          description,
          name: "About Nick Neely",
          path: "/about",
          type: "AboutPage",
        }),
      ]),
      title: pageTitle("About"),
    }),
});

function AboutPage() {
  return (
    <main className="flex-1" id="main-content">
      <div className="site-page">
        <SiteHeading title="About" />
        <p className="site-lead">
          I’m Nick, a software engineer in Iowa. My first job was at a hearing
          clinic in Ottumwa. I handled insurance claims and helped out at the
          front desk.
        </p>
        <div className="mt-8 space-y-5 leading-8 text-muted-foreground">
          <p>
            I also wrote software for the clinic, including a tool that handled
            the insurance calculations I’d been doing at the front desk. The
            people who used what I built were right there in the office, myself
            included.
          </p>
          <p>
            Since then I’ve worked on everything from bills of materials to file
            uploads. You can see some of my{" "}
            <Link
              className="link-underline-resting text-foreground"
              to="/projects"
            >
              Projects
            </Link>{" "}
            here.
          </p>
        </div>

        <section aria-labelledby="lately" className="mt-14">
          <h2
            className="font-display text-3xl font-medium tracking-tight"
            id="lately"
          >
            Lately
          </h2>
          <div className="mt-5 space-y-5 leading-8 text-muted-foreground">
            <p>
              I keep wondering what would happen if we let coding agents “boil
              the ocean.” How far could they get on their own? And{" "}
              <Link
                className="link-underline-resting text-foreground"
                params={{ slug: "agentic-software-gold-rush" }}
                to="/writing/$slug"
              >
                what would I need back from them
              </Link>{" "}
              to understand what changed and why?
            </p>
            <p>
              One thing I finally got around to with agents was{" "}
              <Link
                className="link-underline-resting text-foreground"
                params={{ slug: "taking-my-setup-with-me" }}
                to="/writing/$slug"
              >
                getting my machines to agree
              </Link>
              . I’d been putting it off for ages. Now I can pick up a session on
              my laptop out on the balcony and leave the desktop behind.
            </p>
            <p>
              I keep a list of{" "}
              <Link
                className="link-underline-resting text-foreground"
                to="/uses"
              >
                what I use
              </Link>{" "}
              and{" "}
              <Link
                className="link-underline-resting text-foreground"
                to="/writing"
              >
                write about it
              </Link>{" "}
              as I go. If you’re working through similar questions,{" "}
              <Link
                className="link-underline-resting text-foreground"
                to="/contact"
              >
                say hello
              </Link>
              .
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
