# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People come here to meet Nick, read something he wrote, or see how he works. Some arrive from a Post and want the next one. Others want his setup, a Project, his work history or a way to get in touch.

## Product Purpose

nickneely.dev is Nick Neely’s personal site. Introduce him first. Give readers a direct path to his writing and contact details. Leave a small world behind the front door for anyone curious enough to look.

## Positioning

Nick is a software engineer in Iowa exploring how far he can push the autonomy of coding agents while still understanding the systems he builds. He writes about the work in the first person. Readers can find documented outcomes on Work and Projects. Consulting engagements go through Neely Solutions (ADR-0004).

## Operating Context

- One person writes, builds, and ships everything here. Anything requiring a team's cadence will not survive.
- Writing is authored as MDX in this repository, so publishing is a deploy. That is deliberate.
- Neely Solutions remains a separate, maintained brand for local and small-business work. This site links to it and never co-headlines with it.
- The legacy interactive terminal résumé moves to `terminal.nickneely.dev` and keeps one small link from the footer.

## Capabilities and Constraints

- TanStack Start, React, Nitro on Vercel, Tailwind CSS 4, shadcn/ui on Base UI, TypeScript, Vitest, Ultracite.
- Cloudflare holds DNS; Cloudflare Email Routing forwards `contact@nickneely.dev` and must not be disturbed by sending configuration.
- Resend holds newsletter subscribers. This site stores nothing about them.
- No database, no analytics beyond Vercel Web Analytics, no third-party tracking or open-rate pixels.
- Every public route is inventoried for prerendering, sitemap generation, and rendered SEO verification.

## Brand Commitments

Write the way Nick would explain a decision to another engineer. Use concrete details and leave room for what he is still figuring out.

Numbers are real or absent. The quantified outcomes on this site are verbatim from documented work and are never rounded, embellished, or invented for effect. Client names appear only with written sign-off.

## Evidence on Hand

- Vermeer Bill of Materials upload workflow: a 10,000-part import reduced from about two hours to about two minutes.
- CI/CD changes that cut PR verification time by roughly two-thirds at Lean TECHniques.
- ClaimDoc secure multi-file uploads, built on Vue 3, .NET, and Azure.
- Shipped products: tendnote, diffbill, and pilog, each live and linkable.
- Frontline Fuel, a headless Shopify storefront delivered through Neely Solutions, with written client sign-off and a named testimonial from Jared Gringer, its owner.
- No adoption metrics, revenue figures, or audience numbers are established. Future work must not fabricate them.

## Product Principles

- One canonical identity, repeated consistently, beats three accurate ones competing.
- Show the work rather than describing the capability.
- Own the distribution surface: the feed and the list belong here, not to a platform.
- Motion confirms an action the reader took; nothing moves because it scrolled into view.
- Every row, link, and claim resolves to something real.

## Accessibility & Inclusion

The site targets WCAG 2.2 Level AA. Semantic structure, keyboard operation, visible focus, reduced-motion support, readable contrast in both themes, and responsive layout are requirements rather than polish. Both themes are first-class; neither is an afterthought.
