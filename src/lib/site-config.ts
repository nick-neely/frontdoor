/**
 * Browser UI colour per theme. Each value is the hex equivalent of that
 * theme's `--background` token in `src/styles.css` and has to move with it.
 */
const themeColors = { dark: "#0e0b08", light: "#f8f7f3" } as const;
const contactEmail = "contact@nickneely.dev";

export const siteConfig = {
  contactEmail,
  description:
    "Nick Neely is a software engineer in Iowa exploring how much work he can hand to coding agents while still understanding the systems he builds.",
  icon: {
    manifest: [
      { path: "/brand/frontdoor-app-icon-192.png", sizes: "192x192" },
      { path: "/brand/frontdoor-app-icon-512.png", sizes: "512x512" },
    ],
    paths: {
      dark: "/favicon-dark.png",
      light: "/favicon-light.png",
    },
    type: "image/png",
  },
  language: "en-US",
  /** Canonical off-site destinations used throughout the site. */
  links: {
    contact: `mailto:${contactEmail}`,
    github: "https://github.com/nick-neely",
    linkedin: "https://www.linkedin.com/in/nick-neely/",
    neelySolutions: "https://neelysolutions.com",
    rss: "/rss.xml",
    source: "https://github.com/nick-neely/frontdoor",
    terminal: "https://terminal.nickneely.dev",
    x: "https://x.com/nickneely00",
  },
  locale: "en_US",
  name: "Nick Neely",
  navigation: [
    { href: "/writing", label: "Writing" },
    { href: "/about", label: "About" },
    { href: "/uses", label: "Uses" },
  ],
  origin: "https://nickneely.dev",
  professionalIdentity: {
    addressCountry: "US",
    addressRegion: "Iowa",
  },
  /** Installed-application name. Keep it short enough to sit under an icon. */
  shortName: "Nick Neely",
  socialImage: {
    alt: "Hey, I’m Nick. An Iowa software engineer explores working with coding agents. A cat watches a glowing doorway in a field at dusk.",
    height: 630,
    path: "/social-card.png",
    type: "image/png",
    width: 1200,
  },
  /** Browser UI colour before a reader picks a theme. Dark is the default. */
  themeColor: themeColors.dark,
  themeColors,
} as const;
